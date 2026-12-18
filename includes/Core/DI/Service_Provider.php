<?php
/**
 * Interface Google\Site_Kit\Core\DI\Service_Provider
 *
 * @package   Google\Site_Kit\Core\DI
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\DI;

/**
 * Defines one domain's services and when each of them hooks into WordPress.
 *
 * @since n.e.x.t
 */
interface Service_Provider {

	/**
	 * Adds this domain's entries to the container.
	 *
	 * Adds no hooks, reads no options, and calls no `get()`, so building a
	 * container is cheap.
	 *
	 * @since n.e.x.t
	 *
	 * @param DI_Container $container Container.
	 */
	public function define_services( DI_Container $container ): void;

	/**
	 * Gets the IDs of services whose hooks must exist as soon as the plugin file loads.
	 *
	 * Only for hooks needed in requests where `init` has already run:
	 * activation, deactivation, uninstall, WP-CLI, and Plugins screen links.
	 *
	 * @since n.e.x.t
	 *
	 * @return string[] Service IDs, in registration order.
	 */
	public function get_plugin_load_services(): array;

	/**
	 * Gets the IDs of services registered on `init`, once the current user is known.
	 *
	 * @since n.e.x.t
	 *
	 * @return string[] Service IDs, in registration order.
	 */
	public function get_init_services(): array;
}
