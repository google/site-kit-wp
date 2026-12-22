<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\LearnDash
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side event of the accounts that the registration form of the LearnDash plugin creates.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class LearnDash extends Sign_Up_Method_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'learndash';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if LearnDash is active, otherwise false.
	 */
	public function is_active() {
		return defined( 'LEARNDASH_VERSION' );
	}

	/**
	 * Registers the hook that adds `sign_up` to the collector.
	 *
	 * LearnDash's registration form creates the account with `wp_insert_user()`, which fires `user_register`.
	 * LearnDash's own callback there, `learndash_register_user_success()`, runs at priority 10 and marks an account of
	 * its form with the `ld_register_form` user meta. So this callback runs at priority 20, after it.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$this->add_action_safely(
			'user_register',
			fn ( $user_id ) => $this->upgrade_sign_up_from_registration_form( $collector, $user_id ),
			1,
			20
		);
	}

	/**
	 * Adds `sign_up` for an account that the LearnDash registration form created.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 * @param mixed           $user_id   User ID of the new account, or another value a plugin passes in its place.
	 */
	private function upgrade_sign_up_from_registration_form( Event_Collector $collector, $user_id ) {
		if ( empty( get_user_meta( $user_id, 'ld_register_form', true ) ) ) {
			return;
		}

		$this->upgrade_sign_up( $collector, $user_id );
	}
}
