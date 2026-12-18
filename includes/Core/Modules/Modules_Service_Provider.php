<?php
/**
 * Class Google\Site_Kit\Core\Modules\Modules_Service_Provider
 *
 * @package   Google\Site_Kit\Core\Modules
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Modules;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\DI\DI_Container;
use Google\Site_Kit\Core\DI\Service_Provider;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;

/**
 * Defines the shared module registry.
 *
 * @since n.e.x.t
 */
final class Modules_Service_Provider implements Service_Provider {

	/**
	 * Adds the modules entries.
	 *
	 * @since n.e.x.t
	 *
	 * @param DI_Container $container Container.
	 */
	public function define_services( DI_Container $container ): void {
		$container->set_service(
			Modules::class,
			fn( DI_Container $c ) => new Modules(
				$c->get( Context::class ),
				new Options( $c->get( Context::class ) ),
				$c->get( User_Options::class ),
				$c->get( Authentication::class ),
				$c->get( Assets::class ),
				// Modules with a container entry, e.g. from a module-sized provider, come from the container.
				fn( string $module_class ) => $c->has( $module_class )
					? $c->get( $module_class )
					: new $module_class(
						$c->get( Context::class ),
						new Options( $c->get( Context::class ) ),
						$c->get( User_Options::class ),
						$c->get( Authentication::class ),
						$c->get( Assets::class )
					)
			)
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
