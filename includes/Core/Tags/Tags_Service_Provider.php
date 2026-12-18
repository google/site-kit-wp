<?php
/**
 * Class Google\Site_Kit\Core\Tags\Tags_Service_Provider
 *
 * @package   Google\Site_Kit\Core\Tags
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Tags;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Contracts\Null_Registerable;
use Google\Site_Kit\Core\DI\DI_Container;
use Google\Site_Kit\Core\DI\Service_Provider;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Tags\Enhanced_Conversions\Enhanced_Conversions;
use Google\Site_Kit\Core\Tags\Google_Tag_Gateway\Google_Tag_Gateway;
use Google\Site_Kit\Core\Util\Feature_Flags;

/**
 * Defines the tag features behind feature flags.
 *
 * Spike scope: Google tag gateway and enhanced conversions. `GTag` and the
 * rest of the tag services still live in `Plugin` until they move here.
 *
 * @since n.e.x.t
 */
final class Tags_Service_Provider implements Service_Provider {

	/**
	 * Adds the tag entries.
	 *
	 * @since n.e.x.t
	 *
	 * @param DI_Container $container Container.
	 */
	public function define_services( DI_Container $container ): void {
		$container->set_service(
			Google_Tag_Gateway::class,
			fn( DI_Container $c ) => Feature_Flags::enabled( 'googleTagGateway' )
				? new Google_Tag_Gateway( $c->get( Context::class ), new Options( $c->get( Context::class ) ) )
				: new Null_Registerable()
		);
		$container->set_service(
			Enhanced_Conversions::class,
			fn() => Feature_Flags::enabled( 'gtagUserData' ) ? new Enhanced_Conversions() : new Null_Registerable()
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
		return array( Google_Tag_Gateway::class, Enhanced_Conversions::class );
	}
}
