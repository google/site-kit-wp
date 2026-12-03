<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Benchmarking\Content_Markers
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Benchmarking
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Benchmarking;

use DateTimeImmutable;
use DateTimeZone;
use WP_Post;
use WP_Query;

/**
 * Picks the posts the Traffic overview chart marks: every post published in the
 * selected period, in groups of days, with the posts of each group that brought
 * it the most visits named first.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
final class Content_Markers {

	/**
	 * The most posts one marker names. The marker counts every post of its
	 * group, so the tooltip of a busy group names the posts with the most
	 * visits and says how many more there are.
	 *
	 * @since n.e.x.t
	 */
	const MAX_POSTS_PER_MARKER = 3;

	/**
	 * The most groups a period's days are split into, so the chart marks at
	 * most this many dots. A group of a 7-day period is 1 day long, of a 14-day
	 * period 2 days, of a 28-day period 3 days, and of a 90-day period 9 days.
	 *
	 * @since n.e.x.t
	 */
	const MAX_GROUPS = 10;

	/**
	 * The most posts the class reads from the site, the latest first. Each post
	 * is loaded, and its path is sent in the report of the posts' visits, so a
	 * site that publishes more in the period has its earliest posts left out.
	 *
	 * @since n.e.x.t
	 */
	const MAX_POSTS = 5000;

	/**
	 * How many posts the class loads at a time.
	 *
	 * A post loads with its content, so the posts load in batches, and the
	 * content of a batch is let go before the next batch loads. For 5,000
	 * posts of 10 KB, this takes about 24 MB of memory at most, against about
	 * 150 MB for one query.
	 *
	 * @since n.e.x.t
	 */
	const BATCH_SIZE = 500;

	/**
	 * Gets the posts published in the selected period.
	 *
	 * A post's day is the day WordPress shows it was published on, in the
	 * site's time zone.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $start_date The first day of the selected period, as `YYYY-MM-DD`.
	 * @param string $end_date   The last day of the selected period, as `YYYY-MM-DD`.
	 * @return array List of posts, earliest first, at most `MAX_POSTS` of them. Each post has the `date` it was published on, as `YYYY-MM-DD`, its `title` as plain text, its `url`, the permalink without the scheme and the host, and its `pagePath`, the path Analytics reports the post's visits under, or null when the permalink has a query string, since Analytics reports a page path without it.
	 */
	public function get_published_posts( $start_date, $end_date ) {
		$post_ids = ( new WP_Query(
			array(
				'post_type'           => 'post',
				'post_status'         => 'publish',
				'date_query'          => array(
					array(
						'after'     => "{$start_date} 00:00:00",
						'before'    => "{$end_date} 23:59:59",
						'inclusive' => true,
					),
				),
				'orderby'             => array(
					'date' => 'DESC',
					'ID'   => 'DESC',
				),
				'fields'              => 'ids',
				// phpcs:ignore WordPress.WP.PostsPerPage.posts_per_page_posts_per_page -- Each day counts every post published on it.
				'posts_per_page'      => self::MAX_POSTS,
				'ignore_sticky_posts' => true,
				'no_found_rows'       => true,
			)
		) )->posts;

		// `get_permalink()` loads a post again by its ID for a permalink with
		// the post's category, so the posts are cached then, which saves a query
		// for each of them. Otherwise they aren't, so the content of a batch is
		// let go once the batch is read.
		$cache_results = false !== strpos( (string) get_option( 'permalink_structure' ), '%category%' );
		$posts         = array();

		foreach ( array_chunk( array_reverse( $post_ids ), self::BATCH_SIZE ) as $batch_ids ) {
			$batch = new WP_Query(
				array(
					'post_type'              => 'post',
					'post_status'            => 'publish',
					'post__in'               => $batch_ids,
					'orderby'                => 'post__in',
					'posts_per_page'         => count( $batch_ids ),
					'ignore_sticky_posts'    => true,
					'no_found_rows'          => true,
					'cache_results'          => $cache_results,
					'update_post_meta_cache' => false,
				)
			);

			foreach ( $batch->posts as $post ) {
				$posts[] = $this->get_published_post( $post );
			}
		}

		return $posts;
	}

	/**
	 * Gets a post as `get_published_posts()` lists it.
	 *
	 * @since n.e.x.t
	 *
	 * @param WP_Post $post The post.
	 * @return array The post's `date`, `title`, `url` and `pagePath`.
	 */
	private function get_published_post( WP_Post $post ) {
		$url   = wp_make_link_relative( get_permalink( $post ) );
		$title = $this->get_plain_title( $post );

		return array(
			// `post_date` is the time the post was published, in the site's
			// time zone, as `YYYY-MM-DD HH:MM:SS`.
			'date'     => substr( $post->post_date, 0, 10 ),
			// A post without a title is named by its path, so its line in the
			// tooltip still has something to link.
			'title'    => '' === $title ? $url : $title,
			'url'      => $url,
			'pagePath' => false === strpos( $url, '?' ) ? $url : null,
		);
	}

	/**
	 * Gets the page paths the report of the posts' visits asks for.
	 *
	 * @since n.e.x.t
	 *
	 * @param array $posts The posts, as `get_published_posts()` returns them.
	 * @return string[] The page path of each post that has one, each once.
	 */
	public static function get_page_paths( array $posts ) {
		return array_values( array_unique( array_filter( array_column( $posts, 'pagePath' ) ) ) );
	}

	/**
	 * Gets the number of days of a group, for a period of a number of days.
	 *
	 * @since n.e.x.t
	 *
	 * @param int $period_days The number of days in the period.
	 * @return int The number of days of a group, at least 1, so the period has at most `MAX_GROUPS` groups.
	 */
	public static function get_group_days( $period_days ) {
		return max( 1, (int) ceil( $period_days / self::MAX_GROUPS ) );
	}

	/**
	 * Builds the markers from the posts published in the selected period and
	 * their visits.
	 *
	 * The period's days are split into groups of `get_group_days()` days, from
	 * its first day, so a long period has no more dots than a short one. The
	 * posts of a group share one marker. A marker counts every post of its
	 * group, and names the `MAX_POSTS_PER_MARKER` of them with the most visits
	 * in the selected period. A post without visits, or whose visits Analytics
	 * can't report, is named after the posts with visits. Posts with the same
	 * visits keep the order they were published in.
	 *
	 * A marker's dot sits on the day of its group with the most posts, the
	 * earliest of them on a tie, so the dot of a group with one post sits on
	 * that post's day.
	 *
	 * @since n.e.x.t
	 * @since n.e.x.t Groups the posts of several days, and added the `$start_date` and `$end_date` parameters.
	 *
	 * @param array  $posts          The posts, as `get_published_posts()` returns them.
	 * @param array  $visits_by_path The visits of each page in the selected period, keyed by page path.
	 * @param string $start_date     The first day of the selected period, as `YYYY-MM-DD`.
	 * @param string $end_date       The last day of the selected period, as `YYYY-MM-DD`.
	 * @return array List of markers, oldest first. Each marker has its `date`, the day its dot sits on, its `startDate` and `endDate`, the first and the last day its posts were published on, all as `YYYY-MM-DD`, its `postCount`, the number of posts of its group, and its `posts`, at most `MAX_POSTS_PER_MARKER`, most visited first, each with `date`, `title` and `url`.
	 */
	public function build( array $posts, array $visits_by_path, $start_date, $end_date ) {
		$period_start = $this->create_date( $start_date );
		$group_days   = self::get_group_days( $this->get_day_offset( $period_start, $end_date ) + 1 );
		$groups       = array();

		foreach ( $posts as $position => $post ) {
			$day_offset = $this->get_day_offset( $period_start, $post['date'] );

			// A post outside the period has no day on the chart.
			if ( $day_offset < 0 || $post['date'] > $end_date ) {
				continue;
			}

			$groups[ intdiv( $day_offset, $group_days ) ][] = array(
				'date'     => $post['date'],
				'title'    => $post['title'],
				'url'      => $post['url'],
				'visits'   => isset( $post['pagePath'], $visits_by_path[ $post['pagePath'] ] ) ? (int) $visits_by_path[ $post['pagePath'] ] : 0,
				'position' => $position,
			);
		}

		ksort( $groups );

		$markers = array();

		foreach ( $groups as $group_posts ) {
			// Dates as `YYYY-MM-DD` sort in the order of their days.
			$post_counts_by_date = array_count_values( array_column( $group_posts, 'date' ) );
			ksort( $post_counts_by_date );

			// `usort()` isn't stable on PHP 7.4. So the position orders posts
			// with the same visits, to keep the order they were published in.
			usort(
				$group_posts,
				fn( $first, $second ) => ( $second['visits'] <=> $first['visits'] ) ?: $first['position'] - $second['position']
			);

			$markers[] = array(
				// `array_search()` finds the earliest of the days with the most
				// posts, since the days are sorted.
				'date'      => (string) array_search( max( $post_counts_by_date ), $post_counts_by_date, true ),
				'startDate' => (string) array_key_first( $post_counts_by_date ),
				'endDate'   => (string) array_key_last( $post_counts_by_date ),
				'postCount' => count( $group_posts ),
				'posts'     => array_map(
					fn( $post ) => array(
						'date'  => $post['date'],
						'title' => $post['title'],
						'url'   => $post['url'],
					),
					array_slice( $group_posts, 0, self::MAX_POSTS_PER_MARKER )
				),
			);
		}

		return $markers;
	}

	/**
	 * Gets how many days after the first day of the period a day is.
	 *
	 * @since n.e.x.t
	 *
	 * @param DateTimeImmutable $period_start The first day of the period, at midnight UTC.
	 * @param string            $date         The day, as `YYYY-MM-DD`.
	 * @return int The number of days, negative for a day before the period.
	 */
	private function get_day_offset( DateTimeImmutable $period_start, $date ) {
		// Both days are at midnight UTC, where every day is 24 hours long, so
		// the difference of their timestamps is a whole number of days.
		return intdiv( $this->create_date( $date )->getTimestamp() - $period_start->getTimestamp(), DAY_IN_SECONDS );
	}

	/**
	 * Creates a date at midnight UTC, where every day is 24 hours long.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $date The date, as `YYYY-MM-DD`.
	 * @return DateTimeImmutable The date.
	 */
	private function create_date( $date ) {
		return new DateTimeImmutable( $date, new DateTimeZone( 'UTC' ) );
	}

	/**
	 * Gets the title of a post as plain text, with no HTML and no `Protected:`
	 * prefix.
	 *
	 * `get_the_title()` adds that prefix to a post with a password, so the
	 * `the_title` filters run here.
	 *
	 * @since n.e.x.t
	 *
	 * @param WP_Post $post The post.
	 * @return string The title, or an empty string for a post without one.
	 */
	private function get_plain_title( WP_Post $post ) {
		$title = apply_filters( 'the_title', $post->post_title, $post->ID );

		// `wptexturize()`, which runs on `the_title`, writes an apostrophe as
		// `&#8217;` and an ampersand as `&#038;`.
		return trim( html_entity_decode( wp_strip_all_tags( $title ), ENT_QUOTES | ENT_HTML5, get_bloginfo( 'charset' ) ) );
	}
}
