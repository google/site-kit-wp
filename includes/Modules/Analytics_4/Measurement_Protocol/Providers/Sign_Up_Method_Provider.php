<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Sign_Up_Method_Provider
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
 * Base class for the provider of a plugin whose registration forms create accounts with `wp_insert_user()`.
 *
 * `Accounts` adds `sign_up` for each such account. The provider then adds a `sign_up` with its plugin's slug as the
 * method, which the collector keeps in place of the one of `Accounts`.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
abstract class Sign_Up_Method_Provider extends Server_Events_Provider {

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
	 * Adds `sign_up` with the provider's slug as the method, if the collector has a `sign_up` of the same user.
	 *
	 * The collector has such a `sign_up` only in the request that created the account. So an existing user, such as a
	 * member who buys another membership, adds no `sign_up`. The specificity, 20, is above the 0 of `Accounts` and the
	 * 10 of `Ecommerce_Provider` and `Sign_In_With_Google`. So the collector keeps this `sign_up` in place of theirs.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 * @param mixed           $user_id   User ID of the new account, or another value a plugin passes in its place.
	 */
	protected function upgrade_sign_up( Event_Collector $collector, $user_id ) {
		$dedupe_key = "sign_up:user:{$user_id}";

		if ( ! $collector->has( $dedupe_key ) ) {
			return;
		}

		$collector->add( new Event( 'sign_up', $this->get_event_params( static::SLUG ), $dedupe_key, 20 ) );
	}
}
