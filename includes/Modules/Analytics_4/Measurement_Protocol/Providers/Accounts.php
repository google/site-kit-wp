<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Accounts
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side event of the accounts that visitors create.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Accounts extends Server_Events_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'accounts';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True, because WordPress always has user accounts.
	 */
	public function is_active() {
		return true;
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
	 * `user_register` fires for each account that `wp_insert_user()` creates, which every registration form uses.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$this->add_action_safely(
			'user_register',
			fn ( $user_id ) => $this->add_event( $collector, $user_id )
		);
	}

	/**
	 * Adds `sign_up` for a new account.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 * @param mixed           $user_id   User ID of the new account, or another value a plugin passes in its place.
	 */
	private function add_event( Event_Collector $collector, $user_id ) {
		// A plugin can fire `user_register` with no user ID, as `do_action( 'user_register' )` does, which passes `''`.
		if ( ! is_numeric( $user_id ) || (int) $user_id <= 0 ) {
			return;
		}

		// phpcs:ignore WordPress.WP.CapitalPDangit.MisspelledInText -- The value of the `method` param, not the product name.
		$collector->add( new Event( 'sign_up', $this->get_event_params( 'wordpress' ), "sign_up:user:{$user_id}" ) );
	}
}
