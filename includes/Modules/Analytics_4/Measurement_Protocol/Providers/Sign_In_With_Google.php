<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Sign_In_With_Google
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Google\Site_Kit\Modules\Sign_In_With_Google as Sign_In_With_Google_Module;
use Google\Site_Kit\Modules\Sign_In_With_Google\Authenticator;
use Google\Site_Kit\Modules\Sign_In_With_Google\Settings as Sign_In_With_Google_Settings;

/**
 * Class for the server-side event of the accounts that Sign in with Google creates.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Sign_In_With_Google extends Server_Events_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = Sign_In_With_Google_Module::MODULE_SLUG;

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if Sign in with Google has a client ID, otherwise false.
	 */
	public function is_active() {
		// Analytics registers its providers before `Modules::register()` adds the `googlesitekit_is_module_connected`
		// filter, so the provider reads the client ID itself.
		$settings = ( new Sign_In_With_Google_Settings( new Options( $this->context ) ) )->get();

		return ! empty( $settings['clientID'] );
	}

	/**
	 * Gets the names of the events that the provider sends.
	 *
	 * @since n.e.x.t
	 *
	 * @return array List of event names.
	 */
	public function get_event_names() {
		return array( 'sign_up' );
	}

	/**
	 * Registers the hook that adds `sign_up` to the collector.
	 *
	 * `Authenticator::ACTION_USER_CREATED` fires for each account that Sign in with Google creates, such as on the
	 * WordPress login page or on WooCommerce's My Account page.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$this->add_action_safely(
			Authenticator::ACTION_USER_CREATED,
			fn ( $user_id ) => $this->add_sign_up( $collector, $user_id )
		);
	}

	/**
	 * Adds `sign_up` for an account that Sign in with Google created.
	 *
	 * Its specificity, 10, is above the 0 of the `sign_up` that `Accounts` adds for the same account, so the collector
	 * keeps this one.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 * @param int             $user_id   User ID of the new account.
	 */
	private function add_sign_up( Event_Collector $collector, $user_id ) {
		$params = array_merge(
			array(
				'method'                       => 'google',
				'googlesitekit_event_provider' => self::SLUG,
			),
			$this->get_referer_params()
		);

		$collector->add( new Event( 'sign_up', $params, "sign_up:user:{$user_id}", 10 ) );
	}
}
