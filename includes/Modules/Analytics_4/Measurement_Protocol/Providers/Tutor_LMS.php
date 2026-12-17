<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Tutor_LMS
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side event of the accounts that the registration forms of the Tutor LMS plugin create.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Tutor_LMS extends Sign_Up_Method_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'tutor-lms';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if Tutor LMS is active, otherwise false.
	 */
	public function is_active() {
		return defined( 'TUTOR_VERSION' );
	}

	/**
	 * Registers the hooks that add `sign_up` to the collector.
	 *
	 * Since Tutor LMS 4.0.0, `tutor_new_user_registered` fires with the new `WP_User` for each account that the student
	 * registration form creates. `tutor_new_instructor_registered` fires for each account of the instructor
	 * registration form. When email verification is off, `tutor_after_student_signup` and `tutor_new_instructor_after`
	 * fire for the same accounts at each version from 1.9.0, which covers the versions before 4.0.0.
	 * `tutor_new_instructor_after` also fires when a user with an account applies to teach. That request creates no
	 * account, so `upgrade_sign_up()` finds no `sign_up` of the user and adds none.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$upgrade_sign_up = fn ( $user_id ) => $this->upgrade_sign_up( $collector, $user_id );

		$this->add_action_safely(
			'tutor_new_user_registered',
			fn ( $user ) => $this->upgrade_sign_up( $collector, $user->ID )
		);
		$this->add_action_safely( 'tutor_new_instructor_registered', $upgrade_sign_up );
		$this->add_action_safely( 'tutor_after_student_signup', $upgrade_sign_up );
		$this->add_action_safely( 'tutor_new_instructor_after', $upgrade_sign_up );
	}
}
