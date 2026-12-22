<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\MemberPress
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side event of the accounts that the signup of the MemberPress plugin creates.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class MemberPress extends Sign_Up_Method_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'memberpress';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if MemberPress is active, otherwise false.
	 */
	public function is_active() {
		return defined( 'MEPR_VERSION' );
	}

	/**
	 * Registers the hook that adds `sign_up` to the collector.
	 *
	 * MemberPress fires `mepr-signup` with the transaction of each signup, whose `user_id` is the ID of the member's
	 * account. It also fires when a member signs up for another membership. That request creates no account, so
	 * `upgrade_sign_up()` finds no `sign_up` of the member and adds none.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$this->add_action_safely(
			'mepr-signup',
			fn ( $txn ) => $this->upgrade_sign_up_of_transaction( $collector, $txn )
		);
	}

	/**
	 * Adds `sign_up` for the account of a MemberPress signup.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 * @param mixed           $txn       Transaction of the signup, or another value a plugin passes in its place.
	 */
	private function upgrade_sign_up_of_transaction( Event_Collector $collector, $txn ) {
		if ( ! is_object( $txn ) ) {
			return;
		}

		$this->upgrade_sign_up( $collector, $txn->user_id );
	}
}
