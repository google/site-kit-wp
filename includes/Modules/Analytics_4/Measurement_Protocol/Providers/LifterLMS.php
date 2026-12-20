<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\LifterLMS
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side event of the accounts that the forms of the LifterLMS plugin create.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class LifterLMS extends Sign_Up_Method_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'lifterlms';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if LifterLMS is active, otherwise false.
	 */
	public function is_active() {
		return defined( 'LLMS_VERSION' );
	}

	/**
	 * Registers the hook that adds `sign_up` to the collector.
	 *
	 * `lifterlms_user_registered` fires for each account that a LifterLMS form creates, since LifterLMS 3.0.0.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$this->add_action_safely(
			'lifterlms_user_registered',
			fn ( $user_id ) => $this->upgrade_sign_up( $collector, $user_id )
		);
	}
}
