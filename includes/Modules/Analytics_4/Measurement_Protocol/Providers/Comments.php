<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Comments
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Core\Util\Post_Title;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side events of the comments that visitors post.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Comments extends Server_Events_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'comments';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True, because WordPress always has comments.
	 */
	public function is_active() {
		return true;
	}

	/**
	 * Gets the names of the events that the provider sends.
	 *
	 * @since n.e.x.t
	 *
	 * @return array List of event names.
	 */
	public function get_event_names() {
		return array( 'comment_submit', 'comment_publish' );
	}

	/**
	 * Registers the hook that adds the comment events to the collector.
	 *
	 * `comment_post` fires for each comment that `wp_new_comment()` saves, which the comment forms of WordPress use.
	 * Comments created through the REST API do not fire it.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		add_action(
			'comment_post',
			// A plugin can fire `comment_post` with fewer than three arguments, and PHP then throws an
			// `ArgumentCountError`. The arguments reach `add_events()` inside `run_safely()`, so that error is
			// caught and the request does not end in an error page.
			fn ( ...$args ) => $this->run_safely( fn () => $this->add_events( $collector, ...$args ) ),
			10,
			3
		);
	}

	/**
	 * Adds `comment_submit` for a comment that is not spam or trash, on a post that exists and has a public page, and
	 * `comment_publish` too where the comment is approved.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector        Collector of the request's server-side events.
	 * @param int             $comment_id       Comment ID.
	 * @param int|string      $comment_approved 1 for an approved comment, 0 for one awaiting moderation, or `spam` or `trash`.
	 * @param array           $commentdata      Comment data.
	 */
	private function add_events( Event_Collector $collector, $comment_id, $comment_approved, array $commentdata ) {
		if ( in_array( $comment_approved, array( 'spam', 'trash' ), true ) ) {
			return;
		}

		// `get_post( 0 )` returns the global post, which is not the post of the comment.
		$post = $commentdata['comment_post_ID'] ? get_post( $commentdata['comment_post_ID'] ) : null;

		// A pingback or a trackback reaches `comment_post` for a draft or a private post too, because WordPress
		// checks the post's status only for the comment form, and Site Kit would send that title to Analytics.
		if ( ! $post || ! $this->is_public_post( $post ) ) {
			return;
		}

		$params = array(
			'googlesitekit_post_type'      => $post->post_type,
			'page_location'                => get_permalink( $post ),
			'page_title'                   => Post_Title::get_plain_title( $post ),
			'googlesitekit_event_provider' => self::SLUG,
		);

		$collector->add( new Event( 'comment_submit', $params, "comment_submit:comment:{$comment_id}" ) );

		// Approving a comment awaiting moderation later does not fire `comment_post`, so Site Kit sends no `comment_publish` for it.
		if ( 1 === (int) $comment_approved ) {
			$collector->add( new Event( 'comment_publish', $params, "comment_publish:comment:{$comment_id}" ) );
		}
	}
}
