<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Ecommerce_Provider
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
 * Base class for the provider of an ecommerce plugin.
 *
 * Each such provider adds `sign_up` for each customer account its plugin creates, and `product_download` for each
 * purchased file a customer downloads.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
abstract class Ecommerce_Provider extends Server_Events_Provider {

	/**
	 * Gets the names of the events that the provider sends.
	 *
	 * @since n.e.x.t
	 *
	 * @return array List of event names.
	 */
	public function get_event_names() {
		return array( 'sign_up', 'product_download' );
	}

	/**
	 * Adds `sign_up` for a customer account that the plugin created.
	 *
	 * Its specificity, 10, is above the 0 of the `sign_up` that `Accounts` adds for the same account, so the collector
	 * keeps this one.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 * @param mixed           $user_id   User ID of the new account, or another value a plugin passes in its place.
	 */
	protected function add_sign_up( Event_Collector $collector, $user_id ) {
		// Easy Digital Downloads before 3.7.2 fires `edd_insert_user` for any visitor who opens
		// `?edd_action=insert_user`, with the request's query args in place of a user ID.
		if ( ! is_numeric( $user_id ) ) {
			return;
		}

		$collector->add( new Event( 'sign_up', $this->get_event_params( static::SLUG ), "sign_up:user:{$user_id}", 10 ) );
	}

	/**
	 * Adds `product_download` for a purchased file that a customer downloads.
	 *
	 * It adds nothing when the request asks for a later part of the file or comes from Apple's media player.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector   Collector of the request's server-side events.
	 * @param int|string      $download_id ID of the download in the plugin.
	 */
	protected function add_product_download( Event_Collector $collector, $download_id ) {
		// The plugin's action fires again for each request of a later part of the file.
		if ( $this->is_request_for_later_part() ) {
			return;
		}

		// When a customer opens a video in Safari, Apple's media player asks for it again from its first byte, more
		// than once. Only the player's requests have this header, so Safari's own first request alone adds the event.
		// Do not check for a `Range` header instead: that would miss a download whose first request has one.
		if ( $this->context->input()->filter( INPUT_SERVER, 'HTTP_X_PLAYBACK_SESSION_ID' ) ) {
			return;
		}

		$collector->add( new Event( 'product_download', $this->get_event_params( static::SLUG ), "product_download:download:{$download_id}" ) );
	}
}
