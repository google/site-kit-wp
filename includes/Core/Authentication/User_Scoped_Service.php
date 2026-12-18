<?php
/**
 * Interface Google\Site_Kit\Core\Authentication\User_Scoped_Service
 *
 * @package   Google\Site_Kit\Core\Authentication
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Authentication;

/**
 * A shared service that caches state derived from the current user.
 *
 * `Current_User_Scope` calls `reset_user_state()` on every built instance when
 * it switches the user, and again when it restores the user.
 *
 * @since n.e.x.t
 */
interface User_Scoped_Service {

	/**
	 * Drops everything cached for the previous user.
	 *
	 * @since n.e.x.t
	 */
	public function reset_user_state(): void;
}
