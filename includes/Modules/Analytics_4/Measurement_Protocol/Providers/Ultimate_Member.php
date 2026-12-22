<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Ultimate_Member
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side event of the accounts that the registration forms of the Ultimate Member plugin create.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Ultimate_Member extends Sign_Up_Method_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'ultimate-member';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if Ultimate Member is active, otherwise false.
	 */
	public function is_active() {
		return defined( 'UM_VERSION' );
	}

	/**
	 * Registers the hooks that add `sign_up` to the collector.
	 *
	 * Once Ultimate Member creates an account, it fires the actions of the account's status: `approved`, `pending` or
	 * `checkmail`. `track_{status}_user_registration` fires for an account of a registration form on the site, with
	 * the user ID since Ultimate Member 2.6.8. `um_post_registration_{status}_hook` has the user ID before 2.6.8 too.
	 * It also fires from Ultimate Member's own `user_register` callback while `is_admin()` is true, as for a user that
	 * an administrator adds or an `admin-ajax.php` registration. That callback runs before `Accounts`, so
	 * `upgrade_sign_up()` finds no `sign_up` of the account and adds none. `Server_Events_Guard` also refuses the
	 * `sign_up` of `Accounts` while the current user can create users.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$upgrade_sign_up = fn ( $user_id ) => $this->upgrade_sign_up( $collector, $user_id );

		$this->add_action_safely( 'track_approved_user_registration', $upgrade_sign_up );
		$this->add_action_safely( 'track_pending_user_registration', $upgrade_sign_up );
		$this->add_action_safely( 'track_checkmail_user_registration', $upgrade_sign_up );
		$this->add_action_safely( 'um_post_registration_approved_hook', $upgrade_sign_up );
		$this->add_action_safely( 'um_post_registration_pending_hook', $upgrade_sign_up );
		$this->add_action_safely( 'um_post_registration_checkmail_hook', $upgrade_sign_up );
	}
}
