<?php
/**
 * Interface Google\Site_Kit\Core\Admin\Screen_Interface
 *
 * @package   Google\Site_Kit\Core\Admin
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Admin;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Assets;

/**
 * A Site Kit admin screen.
 *
 * @since n.e.x.t
 */
interface Screen_Interface {

	/**
	 * Gets the unique slug of the screen.
	 *
	 * @since n.e.x.t
	 *
	 * @return string Slug.
	 */
	public function get_slug();

	/**
	 * Adds the screen to the WordPress admin.
	 *
	 * @since n.e.x.t
	 *
	 * @param Context $context Plugin context.
	 * @return string Hook suffix of the screen, or an empty string if not added.
	 */
	public function add( Context $context );

	/**
	 * Runs before headers are sent and markup is generated: redirects and validation belong here.
	 *
	 * @since n.e.x.t
	 *
	 * @param Context $context Plugin context.
	 */
	public function initialize( Context $context );

	/**
	 * Enqueues the screen's assets.
	 *
	 * @since n.e.x.t
	 *
	 * @param Assets $assets Assets instance.
	 */
	public function enqueue_assets( Assets $assets );
}
