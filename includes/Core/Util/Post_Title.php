<?php
/**
 * Class Google\Site_Kit\Core\Util\Post_Title
 *
 * @package   Google\Site_Kit\Core\Util
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Util;

use WP_Post;

/**
 * Class for the title of a post as plain text.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
final class Post_Title {

	/**
	 * Gets the title of a post as plain text, with no HTML and no `Protected:` or `Private:` prefix.
	 *
	 * `get_the_title()` adds those prefixes outside wp-admin, such as in a REST
	 * request or in the request that posts a comment, so this method runs the
	 * `the_title` filters on `post_title` instead of calling `get_the_title()`.
	 *
	 * @since 1.191.0
	 * @since n.e.x.t Moved from `Plain_Permalink_Top_Posts::get_plain_title()`, and made public and static.
	 *
	 * @param WP_Post $post The post.
	 * @return string The title, or an empty string for a post with no title.
	 */
	public static function get_plain_title( WP_Post $post ) {
		$title = apply_filters( 'the_title', $post->post_title, $post->ID );

		// `wptexturize()`, which runs on `the_title`, writes an apostrophe as
		// `&#8217;` and an ampersand as `&#038;`.
		return html_entity_decode( wp_strip_all_tags( $title ), ENT_QUOTES | ENT_HTML5, get_bloginfo( 'charset' ) );
	}
}
