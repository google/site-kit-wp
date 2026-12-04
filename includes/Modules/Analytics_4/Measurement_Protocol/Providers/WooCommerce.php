<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\WooCommerce
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side events of the accounts and downloads of the WooCommerce plugin.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class WooCommerce extends Ecommerce_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'woocommerce';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if WooCommerce is active, otherwise false.
	 */
	public function is_active() {
		return class_exists( 'WooCommerce' );
	}

	/**
	 * Registers the hooks that add `sign_up` and `product_download` to the collector.
	 *
	 * `woocommerce_created_customer` fires for each customer account that WooCommerce creates, such as at checkout or
	 * on the My Account page. `woocommerce_download_product` fires for each request of a purchased file, once
	 * WooCommerce has checked that the customer may download it.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$this->add_action_safely(
			'woocommerce_created_customer',
			fn ( $customer_id ) => $this->add_sign_up( $collector, $customer_id )
		);

		$this->add_action_safely(
			'woocommerce_download_product',
			fn ( $email, $order_key, $product_id, $user_id, $download_id ) => $this->add_product_download( $collector, $download_id ),
			5
		);
	}
}
