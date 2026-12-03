<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Benchmarking\Content_MarkersTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Benchmarking
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Benchmarking;

use Google\Site_Kit\Modules\Analytics_4\Benchmarking\Content_Markers;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Analytics_4
 */
class Content_MarkersTest extends TestCase {

	/**
	 * Content_Markers instance.
	 *
	 * @var Content_Markers
	 */
	private $content_markers;

	public function set_up() {
		parent::set_up();

		$this->set_permalink_structure( '/%postname%/' );

		$this->content_markers = new Content_Markers();
	}

	/**
	 * Creates a post.
	 *
	 * @param string $slug      The post's slug, from which its title is made.
	 * @param string $post_date The time the post was published, in the site's time zone, as `YYYY-MM-DD HH:MM:SS`.
	 * @param array  $args      Optional. More arguments of the post. Default empty array.
	 * @return int The post's ID.
	 */
	private function create_post( $slug, $post_date, array $args = array() ) {
		return $this->factory()->post->create(
			array_merge(
				array(
					'post_name'   => $slug,
					'post_title'  => ucfirst( str_replace( '-', ' ', $slug ) ),
					'post_date'   => $post_date,
					'post_status' => 'publish',
				),
				$args
			)
		);
	}

	/**
	 * Builds a post as `get_published_posts()` returns it.
	 *
	 * @param string      $slug The post's slug, from which its title and its path are made.
	 * @param string      $date The day the post was published, as `YYYY-MM-DD`.
	 * @param string|null $path Optional. The post's page path. Default is made from the slug.
	 * @return array The post.
	 */
	private function get_post( $slug, $date, $path = '' ) {
		return array(
			'date'     => $date,
			'title'    => ucfirst( str_replace( '-', ' ', $slug ) ),
			'url'      => "/{$slug}/",
			'pagePath' => '' === $path ? "/{$slug}/" : $path,
		);
	}

	public function test_get_published_posts__lists_the_posts_published_in_the_period_earliest_first() {
		$this->create_post( 'mulching-in-autumn', '2026-09-12 08:30:00' );
		$this->create_post( 'how-to-plant-garlic', '2026-09-01 10:00:00' );
		$this->create_post( 'first-day', '2026-08-19 00:00:00' );
		$this->create_post( 'last-day', '2026-09-15 23:59:59' );

		$this->assertSame(
			array(
				array(
					'date'     => '2026-08-19',
					'title'    => 'First day',
					'url'      => '/first-day/',
					'pagePath' => '/first-day/',
				),
				array(
					'date'     => '2026-09-01',
					'title'    => 'How to plant garlic',
					'url'      => '/how-to-plant-garlic/',
					'pagePath' => '/how-to-plant-garlic/',
				),
				array(
					'date'     => '2026-09-12',
					'title'    => 'Mulching in autumn',
					'url'      => '/mulching-in-autumn/',
					'pagePath' => '/mulching-in-autumn/',
				),
				array(
					'date'     => '2026-09-15',
					'title'    => 'Last day',
					'url'      => '/last-day/',
					'pagePath' => '/last-day/',
				),
			),
			$this->content_markers->get_published_posts( '2026-08-19', '2026-09-15' ),
			'The method should list every post published from the start of the first day to the end of the last day, earliest first.'
		);
	}

	public function test_get_published_posts__lists_the_posts_of_every_batch_earliest_first() {
		$post_count = Content_Markers::BATCH_SIZE + 1;
		$first_time = strtotime( '2026-08-19 00:00:00' );

		// The latest post is created first, so the order of the posts' IDs
		// isn't the order they were published in.
		for ( $position = $post_count - 1; $position >= 0; $position-- ) {
			$this->create_post( "post-{$position}", gmdate( 'Y-m-d H:i:s', $first_time + $position * HOUR_IN_SECONDS ) );
		}

		$this->assertSame(
			array_map( fn( $position ) => "/post-{$position}/", range( 0, $post_count - 1 ) ),
			array_column( $this->content_markers->get_published_posts( '2026-08-19', '2026-09-15' ), 'url' ),
			'The method should list the posts of every batch, earliest first.'
		);
	}

	public function test_get_published_posts__lists_a_permalink_with_the_post_category() {
		$this->set_permalink_structure( '/%category%/%postname%/' );

		$category_id = $this->factory()->category->create( array( 'slug' => 'vegetables' ) );

		$this->create_post( 'how-to-plant-garlic', '2026-09-01 10:00:00', array( 'post_category' => array( $category_id ) ) );

		$this->assertSame(
			array( '/vegetables/how-to-plant-garlic/' ),
			array_column( $this->content_markers->get_published_posts( '2026-08-19', '2026-09-15' ), 'url' ),
			'The method should list the permalink with the category of the post.'
		);
	}

	public function test_get_published_posts__does_not_list_a_post_outside_the_period_or_one_that_is_not_a_published_post() {
		$this->create_post( 'before-the-period', '2026-08-18 23:59:59' );
		$this->create_post( 'after-the-period', '2026-09-16 00:00:00' );
		$this->create_post( 'a-draft', '2026-09-01 10:00:00', array( 'post_status' => 'draft' ) );
		$this->create_post( 'a-private-post', '2026-09-01 10:00:00', array( 'post_status' => 'private' ) );
		$this->create_post( 'a-page', '2026-09-01 10:00:00', array( 'post_type' => 'page' ) );
		$this->create_post( 'how-to-plant-garlic', '2026-09-01 10:00:00' );

		$this->assertSame(
			array( '/how-to-plant-garlic/' ),
			array_column( $this->content_markers->get_published_posts( '2026-08-19', '2026-09-15' ), 'url' ),
			'The method should list only the published post of the period.'
		);
	}

	public function test_get_published_posts__lists_the_title_as_plain_text() {
		$this->create_post( 'garlic', '2026-09-01 10:00:00', array( 'post_title' => 'Don\'t <em>skip</em> garlic &amp; onions' ) );
		$this->create_post( 'secret-garden', '2026-09-02 10:00:00', array( 'post_password' => 'secret' ) );

		$this->assertSame(
			array( 'Don’t skip garlic & onions', 'Secret garden' ),
			array_column( $this->content_markers->get_published_posts( '2026-08-19', '2026-09-15' ), 'title' ),
			'The method should list each title without HTML, without encoded characters and without the `Protected:` prefix of a post with a password.'
		);
	}

	public function test_get_published_posts__names_a_post_without_a_title_by_its_path() {
		$this->create_post( 'untitled', '2026-09-01 10:00:00', array( 'post_title' => '' ) );

		$this->assertSame(
			'/untitled/',
			$this->content_markers->get_published_posts( '2026-08-19', '2026-09-15' )[0]['title'],
			'The method should name a post without a title by its path.'
		);
	}

	public function test_get_published_posts__lists_no_page_path_for_a_permalink_with_a_query_string() {
		$this->set_permalink_structure( '' );

		$post_id = $this->create_post( 'how-to-plant-garlic', '2026-09-01 10:00:00' );

		$this->assertSame(
			array(
				array(
					'date'     => '2026-09-01',
					'title'    => 'How to plant garlic',
					'url'      => "/?p={$post_id}",
					'pagePath' => null,
				),
			),
			$this->content_markers->get_published_posts( '2026-08-19', '2026-09-15' ),
			'The method should list no page path for a plain permalink, since Analytics reports every such post under the path `/`.'
		);
	}

	public function test_get_page_paths__lists_each_page_path_once_without_the_posts_that_have_none() {
		$this->assertSame(
			array( '/how-to-plant-garlic/', '/mulching-in-autumn/' ),
			Content_Markers::get_page_paths(
				array(
					$this->get_post( 'how-to-plant-garlic', '2026-09-01' ),
					$this->get_post( 'plain', '2026-09-01', null ),
					$this->get_post( 'mulching-in-autumn', '2026-09-12' ),
					$this->get_post( 'how-to-plant-garlic', '2026-09-12' ),
				)
			),
			'The method should list each page path once, and leave out a post without one.'
		);
	}

	/**
	 * Builds the markers of the posts for the 28-day period from `2026-08-19`
	 * to `2026-09-15`, whose groups are 3 days long, from `2026-08-19`.
	 *
	 * @param array $posts          The posts, as `get_published_posts()` returns them.
	 * @param array $visits_by_path Optional. The visits of each page, keyed by page path. Default empty array.
	 * @return array The markers.
	 */
	private function build_markers( array $posts, array $visits_by_path = array() ) {
		return $this->content_markers->build( $posts, $visits_by_path, '2026-08-19', '2026-09-15' );
	}

	/**
	 * @dataProvider data_group_days
	 *
	 * @param int $period_days The number of days in the period.
	 * @param int $expected    The expected number of days of a group.
	 */
	public function test_get_group_days( $period_days, $expected ) {
		$this->assertSame(
			$expected,
			Content_Markers::get_group_days( $period_days ),
			"A period of {$period_days} days should have groups of {$expected} days, so it has at most 10 groups."
		);
	}

	public function data_group_days() {
		return array(
			'1 day'   => array( 1, 1 ),
			'7 days'  => array( 7, 1 ),
			'10 days' => array( 10, 1 ),
			'11 days' => array( 11, 2 ),
			'14 days' => array( 14, 2 ),
			'28 days' => array( 28, 3 ),
			'90 days' => array( 90, 9 ),
		);
	}

	public function test_build__marks_the_group_of_each_post_published_in_the_period_oldest_first() {
		$this->assertSame(
			array(
				array(
					'date'      => '2026-09-01',
					'startDate' => '2026-09-01',
					'endDate'   => '2026-09-01',
					'postCount' => 1,
					'posts'     => array(
						array(
							'date'  => '2026-09-01',
							'title' => 'How to plant garlic',
							'url'   => '/how-to-plant-garlic/',
						),
					),
				),
				array(
					'date'      => '2026-09-12',
					'startDate' => '2026-09-12',
					'endDate'   => '2026-09-12',
					'postCount' => 1,
					'posts'     => array(
						array(
							'date'  => '2026-09-12',
							'title' => 'Mulching in autumn',
							'url'   => '/mulching-in-autumn/',
						),
					),
				),
			),
			$this->build_markers(
				array(
					$this->get_post( 'how-to-plant-garlic', '2026-09-01' ),
					$this->get_post( 'mulching-in-autumn', '2026-09-12' ),
				),
				array(
					'/how-to-plant-garlic/' => 96,
				)
			),
			'The method should mark the group of every post, oldest first, including a post without visits.'
		);
	}

	public function test_build__groups_the_posts_of_the_days_of_a_group_from_the_first_day_of_the_period() {
		$markers = $this->build_markers(
			array(
				// The groups from `2026-08-19` are 3 days long, so `2026-08-30`
				// ends one group and `2026-08-31` starts the next.
				$this->get_post( 'garlic', '2026-08-30' ),
				$this->get_post( 'onions', '2026-08-31' ),
				$this->get_post( 'leeks', '2026-09-01' ),
				$this->get_post( 'chives', '2026-09-02' ),
				$this->get_post( 'shallots', '2026-09-03' ),
			)
		);

		$this->assertSame(
			array(
				array( '/garlic/' ),
				array( '/onions/', '/leeks/', '/chives/' ),
				array( '/shallots/' ),
			),
			array_map( fn( $marker ) => array_column( $marker['posts'], 'url' ), $markers ),
			'The method should mark the posts of the same 3 days of the period together.'
		);
		$this->assertSame(
			array(
				array( '2026-08-30', '2026-08-30' ),
				array( '2026-08-31', '2026-09-02' ),
				array( '2026-09-03', '2026-09-03' ),
			),
			array_map( fn( $marker ) => array( $marker['startDate'], $marker['endDate'] ), $markers ),
			'Each marker should span the first and the last day its posts were published on.'
		);
	}

	public function test_build__marks_each_day_of_a_7_day_period_apart() {
		$markers = $this->content_markers->build(
			array(
				$this->get_post( 'garlic', '2026-09-10' ),
				$this->get_post( 'onions', '2026-09-11' ),
			),
			array(),
			'2026-09-09',
			'2026-09-15'
		);

		$this->assertSame(
			array( '2026-09-10', '2026-09-11' ),
			array_column( $markers, 'date' ),
			'The method should mark each day of a 7-day period apart.'
		);
	}

	public function test_build__places_the_dot_on_the_day_of_the_group_with_the_most_posts() {
		$markers = $this->build_markers(
			array(
				$this->get_post( 'garlic', '2026-08-31' ),
				$this->get_post( 'onions', '2026-09-01' ),
				$this->get_post( 'leeks', '2026-09-02' ),
				$this->get_post( 'chives', '2026-09-02' ),
			)
		);

		$this->assertSame( '2026-09-02', $markers[0]['date'], 'The dot should sit on the day of the group with the most posts.' );
	}

	public function test_build__places_the_dot_on_the_earliest_of_the_days_with_the_most_posts() {
		$markers = $this->build_markers(
			array(
				$this->get_post( 'garlic', '2026-08-31' ),
				$this->get_post( 'onions', '2026-09-01' ),
				$this->get_post( 'leeks', '2026-09-01' ),
				$this->get_post( 'chives', '2026-09-02' ),
				$this->get_post( 'shallots', '2026-09-02' ),
			)
		);

		$this->assertSame( '2026-09-01', $markers[0]['date'], 'The dot should sit on the earliest of the days with the most posts.' );
	}

	public function test_build__names_the_3_posts_of_a_group_with_the_most_visits_and_counts_every_post_of_the_group() {
		$markers = $this->build_markers(
			array(
				$this->get_post( 'garlic', '2026-08-31' ),
				$this->get_post( 'onions', '2026-08-31' ),
				$this->get_post( 'leeks', '2026-09-01' ),
				$this->get_post( 'shallots', '2026-09-02' ),
				$this->get_post( 'chives', '2026-09-02' ),
			),
			array(
				'/garlic/'   => 12,
				'/onions/'   => 40,
				'/leeks/'    => 3,
				'/shallots/' => 96,
				'/chives/'   => 20,
			)
		);

		$this->assertSame(
			array(
				array(
					'date'      => '2026-08-31',
					'startDate' => '2026-08-31',
					'endDate'   => '2026-09-02',
					'postCount' => 5,
					'posts'     => array(
						array(
							'date'  => '2026-09-02',
							'title' => 'Shallots',
							'url'   => '/shallots/',
						),
						array(
							'date'  => '2026-08-31',
							'title' => 'Onions',
							'url'   => '/onions/',
						),
						array(
							'date'  => '2026-09-02',
							'title' => 'Chives',
							'url'   => '/chives/',
						),
					),
				),
			),
			$markers,
			'The marker should name the 3 posts of the group with the most visits, most visited first, each with its day, and count all 5 posts.'
		);
	}

	public function test_build__names_the_posts_without_visits_after_the_posts_with_visits_in_the_order_they_were_published() {
		$markers = $this->build_markers(
			array(
				$this->get_post( 'garlic', '2026-09-01' ),
				$this->get_post( 'onions', '2026-09-01' ),
				$this->get_post( 'plain', '2026-09-01', null ),
				$this->get_post( 'leeks', '2026-09-01' ),
			),
			array(
				'/leeks/' => 7,
				// A post without a page path never takes the visits of a page.
				'/'       => 900,
			)
		);

		$this->assertSame(
			array( '/leeks/', '/garlic/', '/onions/' ),
			array_column( $markers[0]['posts'], 'url' ),
			'The marker should name the post with visits first, then the posts without visits in the order they were published.'
		);
		$this->assertSame( 4, $markers[0]['postCount'], 'The marker should count every post of the group.' );
	}

	public function test_build__leaves_out_a_post_outside_the_period() {
		$this->assertSame(
			array( '2026-09-15' ),
			array_column(
				$this->build_markers(
					array(
						$this->get_post( 'garlic', '2026-08-18' ),
						$this->get_post( 'onions', '2026-09-15' ),
						$this->get_post( 'leeks', '2026-09-16' ),
					)
				),
				'date'
			),
			'The method should mark only the post published in the period.'
		);
	}

	public function test_build__marks_nothing_without_posts() {
		$this->assertSame(
			array(),
			$this->build_markers( array(), array( '/how-to-plant-garlic/' => 96 ) ),
			'The method should return no marker when no post was published in the period.'
		);
	}
}
