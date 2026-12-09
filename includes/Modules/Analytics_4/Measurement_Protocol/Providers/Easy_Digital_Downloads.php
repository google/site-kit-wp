<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Easy_Digital_Downloads
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Class for the server-side events of the accounts and downloads of the Easy Digital Downloads plugin.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Easy_Digital_Downloads extends Ecommerce_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'easy-digital-downloads';

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if Easy Digital Downloads is active, otherwise false.
	 */
	public function is_active() {
		return defined( 'EDD_VERSION' );
	}

	/**
	 * Registers the hooks that add `sign_up` and `product_download` to the collector.
	 *
	 * `edd_insert_user` fires for each customer account that Easy Digital Downloads creates, such as at checkout or
	 * with its registration form. `edd_process_download_headers` fires for each request of a purchased file, after
	 * Easy Digital Downloads has checked the file and the download limit. `edd_process_verified_download` fires before
	 * those checks, such as the one that refuses a file the store may not send. A refused download would then still
	 * send an event.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register_hooks( Event_Collector $collector ) {
		$this->add_action_safely(
			'edd_insert_user',
			fn ( $user_id ) => $this->add_sign_up( $collector, $user_id )
		);

		$this->add_action_safely(
			'edd_process_download_headers',
			fn ( $requested_file, $download_id ) => $this->add_product_download( $collector, $download_id ),
			2
		);
	}
}
