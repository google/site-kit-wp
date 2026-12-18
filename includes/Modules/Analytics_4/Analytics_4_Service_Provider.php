<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Analytics_4_Service_Provider
 *
 * @package   Google\Site_Kit\Modules\Analytics_4
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\DI\DI_Container;
use Google\Site_Kit\Core\DI\Service_Provider;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Modules\Analytics_4;

/**
 * Defines the Analytics module and the services it is made of.
 *
 * A module-sized provider: the module and its sub-services are built here,
 * instead of in the module's constructor and `register()`. The module still
 * registers its sub-services, because they apply only while it is active.
 *
 * Spike scope: the three synchronizers.
 *
 * @since n.e.x.t
 */
final class Analytics_4_Service_Provider implements Service_Provider {

	/**
	 * Adds the Analytics entries.
	 *
	 * @since n.e.x.t
	 *
	 * @param DI_Container $container Container.
	 */
	public function define_services( DI_Container $container ): void {
		$container->set_service(
			Analytics_4::class,
			fn( DI_Container $c ) => new Analytics_4(
				$c->get( Context::class ),
				new Options( $c->get( Context::class ) ),
				$c->get( User_Options::class ),
				$c->get( Authentication::class ),
				$c->get( Assets::class ),
				// The synchronizers depend on the module, so the module asks for them on first use.
				fn() => array(
					$c->get( Synchronize_Property::class ),
					$c->get( Synchronize_AdSenseLinked::class ),
					$c->get( Synchronize_AdsLinked::class ),
				)
			)
		);
		$container->set_service(
			Synchronize_Property::class,
			fn( DI_Container $c ) => new Synchronize_Property( $c->get( Analytics_4::class ), $c->get( User_Options::class ) )
		);
		$container->set_service(
			Synchronize_AdSenseLinked::class,
			fn( DI_Container $c ) => new Synchronize_AdSenseLinked(
				$c->get( Analytics_4::class ),
				$c->get( User_Options::class ),
				new Options( $c->get( Context::class ) )
			)
		);
		$container->set_service(
			Synchronize_AdsLinked::class,
			fn( DI_Container $c ) => new Synchronize_AdsLinked( $c->get( Analytics_4::class ), $c->get( User_Options::class ) )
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
	 * The module registers its services itself, and only while it is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return string[] Service IDs.
	 */
	public function get_init_services(): array {
		return array();
	}
}
