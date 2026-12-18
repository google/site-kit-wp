<?php
/**
 * Class Google\Site_Kit\Core\Assets\Assets_Service_Provider
 *
 * @package   Google\Site_Kit\Core\Assets
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Assets;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\DI\DI_Container;
use Google\Site_Kit\Core\DI\Service_Provider;

/**
 * Defines the shared asset registry.
 *
 * @since n.e.x.t
 */
final class Assets_Service_Provider implements Service_Provider {

	/**
	 * Adds the assets entries.
	 *
	 * @since n.e.x.t
	 *
	 * @param DI_Container $container Container.
	 */
	public function define_services( DI_Container $container ): void {
		$container->set_service(
			Assets::class,
			fn( DI_Container $c ) => new Assets( $c->get( Context::class ) )
		);
		$container->set_service(
			Asset_Enqueuer::class,
			fn( DI_Container $c ) => new Asset_Enqueuer( $c->get( Assets::class ) )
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
		return array( Asset_Enqueuer::class );
	}
}
