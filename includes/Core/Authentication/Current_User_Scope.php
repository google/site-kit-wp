<?php
/**
 * Class Google\Site_Kit\Core\Authentication\Current_User_Scope
 *
 * @package   Google\Site_Kit\Core\Authentication
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Authentication;

use Google\Site_Kit\Core\Storage\User_Options;

/**
 * Runs code as another user, with every user-scoped service following along.
 *
 * Replaces hand-written sequences of `User_Options::switch_user()`,
 * `wp_set_current_user()`, and cache resets such as `Modules::reset_runtime_caches()`.
 *
 * @since n.e.x.t
 */
final class Current_User_Scope {

	/**
	 * The shared User_Options instance.
	 *
	 * @var User_Options
	 */
	private $user_options;

	/**
	 * Returns the user-scoped services built so far.
	 *
	 * @var callable
	 */
	private $get_user_scoped_services;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param User_Options $user_options             The shared User_Options instance.
	 * @param callable     $get_user_scoped_services Returns the `User_Scoped_Service` instances built so far.
	 */
	public function __construct( User_Options $user_options, callable $get_user_scoped_services ) {
		$this->user_options             = $user_options;
		$this->get_user_scoped_services = $get_user_scoped_services;
	}

	/**
	 * Runs a callback as the given user, then restores the previous user.
	 *
	 * The previous user is restored even if the callback throws.
	 *
	 * @since n.e.x.t
	 *
	 * @param int      $user_id  User to run as.
	 * @param callable $callback Callback to run.
	 * @return mixed The callback's return value.
	 */
	public function run_as( $user_id, callable $callback ) {
		$user_id          = (int) $user_id;
		$previous_user_id = get_current_user_id();

		if ( $user_id === $previous_user_id ) {
			return $callback();
		}

		$restore_user_options = $this->user_options->switch_user( $user_id );
		wp_set_current_user( $user_id );
		$this->reset_user_state();

		try {
			return $callback();
		} finally {
			$restore_user_options();
			wp_set_current_user( $previous_user_id );
			$this->reset_user_state();
		}
	}

	/**
	 * Resets every user-scoped service built so far.
	 */
	private function reset_user_state() {
		foreach ( call_user_func( $this->get_user_scoped_services ) as $service ) {
			$service->reset_user_state();
		}
	}
}
