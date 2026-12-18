<?php
/**
 * Class Google\Site_Kit\Core\Date_Picker\Date_Picker_Service_Provider
 *
 * @package   Google\Site_Kit\Core\Date_Picker
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Date_Picker;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Contracts\Null_Registerable;
use Google\Site_Kit\Core\DI\DI_Container;
use Google\Site_Kit\Core\DI\Service_Provider;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Util\Feature_Flags;

/**
 * Defines the date picker, behind the `datePicker` feature flag.
 *
 * The flag is checked here, where the feature is wired, and nowhere else.
 *
 * @since n.e.x.t
 */
final class Date_Picker_Service_Provider implements Service_Provider {

	/**
	 * Adds the date picker entry.
	 *
	 * @since n.e.x.t
	 *
	 * @param DI_Container $container Container.
	 */
	public function define_services( DI_Container $container ): void {
		$container->set_service(
			Date_Picker::class,
			fn( DI_Container $c ) => Feature_Flags::enabled( 'datePicker' )
				? new Date_Picker( $c->get( Context::class ), new Options( $c->get( Context::class ) ) )
				: new Null_Registerable()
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
		return array( Date_Picker::class );
	}
}
