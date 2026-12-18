<?php
/**
 * Class Google\Site_Kit\Core\Storage\Storage_Service_Provider
 *
 * @package   Google\Site_Kit\Core\Storage
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Storage;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\DI\DI_Container;
use Google\Site_Kit\Core\DI\Service_Provider;

/**
 * Defines the shared storage services.
 *
 * `Options` and `Transients` hold no state of their own, so they aren't
 * shared: creators build them where needed. `User_Options` is shared,
 * because it holds the user ID that `switch_user()` changes.
 *
 * @since n.e.x.t
 */
final class Storage_Service_Provider implements Service_Provider {

	/**
	 * Adds the storage entries.
	 *
	 * @since n.e.x.t
	 *
	 * @param DI_Container $container Container.
	 */
	public function define_services( DI_Container $container ): void {
		$container->set_service(
			User_Options::class,
			fn( DI_Container $c ) => new User_Options( $c->get( Context::class ), get_current_user_id() )
		);
	}

	/**
	 * Gets the IDs of services hooked when the plugin file loads.
	 *
	 * @since n.e.x.t
	 *
	 * @return string[] Service IDs.
	 */
	public function get_plugin_load_services(): array {
		return array();
	}

	/**
	 * Gets the IDs of services registered on `init`.
	 *
	 * @since n.e.x.t
	 *
	 * @return string[] Service IDs.
	 */
	public function get_init_services(): array {
		return array();
	}
}
