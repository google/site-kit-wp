<?php
/**
 * Class Google\Site_Kit\Core\Admin\Admin_Service_Provider
 *
 * @package   Google\Site_Kit\Core\Admin
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Admin;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Admin_Bar\Admin_Bar;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\DI\DI_Container;
use Google\Site_Kit\Core\DI\Service_Provider;
use Google\Site_Kit\Core\HTTP\Redirector;
use Google\Site_Kit\Core\Modules\Modules;

/**
 * Defines admin services that the provider registers on `init`.
 *
 * Spike scope: the admin bar, tools, notices, and pointers. The rest of the
 * admin services still live in `Plugin` until they move here.
 *
 * @since n.e.x.t
 */
final class Admin_Service_Provider implements Service_Provider {

	/**
	 * Adds the admin entries.
	 *
	 * @since n.e.x.t
	 *
	 * @param DI_Container $container Container.
	 */
	public function define_services( DI_Container $container ): void {
		$container->set_service(
			Admin_Bar::class,
			fn( DI_Container $c ) => new Admin_Bar(
				$c->get( Context::class ),
				$c->get( Assets::class ),
				$c->get( Modules::class ),
				$c->get( Authentication::class )
			)
		);
		$container->set_service( Redirector::class, Redirector::class );
		$container->set_service( Available_Tools::class, Available_Tools::class );
		$container->set_service( Notices::class, Notices::class );
		$container->set_service( Pointers::class, Pointers::class );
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
		return array(
			Admin_Bar::class,
			Available_Tools::class,
			Notices::class,
			Pointers::class,
		);
	}
}
