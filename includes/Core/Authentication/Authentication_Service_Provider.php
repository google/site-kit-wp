<?php
/**
 * Class Google\Site_Kit\Core\Authentication\Authentication_Service_Provider
 *
 * @package   Google\Site_Kit\Core\Authentication
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Authentication;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\DI\DI_Container;
use Google\Site_Kit\Core\DI\Service_Provider;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\Transients;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Core\User_Input\User_Input;
use Google\Site_Kit\Core\User_Surveys\Survey_Queue;

/**
 * Defines the shared Authentication service and the services it needs.
 *
 * @since n.e.x.t
 */
final class Authentication_Service_Provider implements Service_Provider {

	/**
	 * Adds the authentication entries.
	 *
	 * @since n.e.x.t
	 *
	 * @param DI_Container $container Container.
	 */
	public function define_services( DI_Container $container ): void {
		$container->set_service(
			Survey_Queue::class,
			fn( DI_Container $c ) => new Survey_Queue( $c->get( User_Options::class ) )
		);
		$container->set_service(
			User_Input::class,
			fn( DI_Container $c ) => new User_Input(
				$c->get( Context::class ),
				new Options( $c->get( Context::class ) ),
				$c->get( User_Options::class ),
				$c->get( Survey_Queue::class )
			)
		);
		$container->set_service(
			Authentication::class,
			fn( DI_Container $c ) => new Authentication(
				$c->get( Context::class ),
				new Options( $c->get( Context::class ) ),
				$c->get( User_Options::class ),
				new Transients( $c->get( Context::class ) ),
				$c->get( User_Input::class ),
				// Modules depends on Authentication, so it is looked up on first use.
				fn() => $c->get( Modules::class )
			)
		);
		$container->set_service(
			Current_User_Scope::class,
			fn( DI_Container $c ) => new Current_User_Scope(
				$c->get( User_Options::class ),
				// Only services already built hold user state, so only those are reset.
				fn() => $c->get_built_instances( User_Scoped_Service::class )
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
