<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Paid_Memberships_Pro
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side event of the accounts that the checkout of the Paid Memberships Pro plugin creates.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Paid_Memberships_Pro extends Sign_Up_Method_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'paid-memberships-pro';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if Paid Memberships Pro is active, otherwise false.
	 */
	public function is_active() {
		return defined( 'PMPRO_VERSION' );
	}

	/**
	 * Registers the hooks that add `sign_up` to the collector.
	 *
	 * Since Paid Memberships Pro 2.5.10, `pmpro_checkout_before_user_auth` fires right after the checkout of a visitor
	 * who is not signed in creates the account. It fires in the same request, before the payment.
	 * `pmpro_after_checkout` fires once the payment is confirmed. For a free level or a payment on the site, that is the
	 * same request, so `pmpro_after_checkout` covers the versions before 2.5.10 too. A payment page on another site,
	 * such as Stripe Checkout, confirms the payment in a later request, where the collector has no `sign_up` of the
	 * account.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$upgrade_sign_up = fn ( $user_id ) => $this->upgrade_sign_up( $collector, $user_id );

		$this->add_action_safely( 'pmpro_checkout_before_user_auth', $upgrade_sign_up );
		$this->add_action_safely( 'pmpro_after_checkout', $upgrade_sign_up );
	}
}
