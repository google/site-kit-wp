<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Measurement_Protocol_Settings
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol;

use Google\Site_Kit\Core\Storage\Setting;

/**
 * Class for the stored Measurement Protocol secret value, with its secret ID, its property and web data stream, and how Site Kit got it.
 *
 * @since 1.193.0
 * @access private
 * @ignore
 */
class Measurement_Protocol_Settings extends Setting {

	/**
	 * The option name for this setting.
	 */
	const OPTION = 'googlesitekit_analytics-4_measurement_protocol';

	/**
	 * Gets the stored secret.
	 *
	 * @since 1.193.0
	 *
	 * @return array Secret value with its property ID, web data stream ID, secret ID and source.
	 */
	public function get() {
		$option = parent::get();

		// Site Kit stores a secret only with the `serverSideEvents` feature flag on, so only test sites can have one with no `source`. It reads as not stored until Site Kit stores the secret again.
		if ( ! $this->is_valid_value( $option ) ) {
			return $this->get_default();
		}

		return $option;
	}

	/**
	 * Stores the secret.
	 *
	 * @since 1.193.0
	 *
	 * @param array $value Secret value with its property ID, web data stream ID, secret ID and source.
	 * @return bool True on success, false on failure.
	 */
	public function set( $value ) {
		if ( ! $this->is_valid_value( $value ) ) {
			return false;
		}

		return parent::set( $value );
	}

	/**
	 * Gets the expected value type.
	 *
	 * @since 1.193.0
	 *
	 * @return string The type name.
	 */
	protected function get_type() {
		return 'object';
	}

	/**
	 * Gets the default value.
	 *
	 * @since 1.193.0
	 * @since n.e.x.t Adds `source`.
	 *
	 * @return array Default value with every key set to an empty string.
	 */
	protected function get_default() {
		return array(
			'secretValue'     => '',
			'propertyID'      => '',
			'webDataStreamID' => '',
			'secretID'        => '',
			'source'          => '',
		);
	}

	/**
	 * Determines whether the given value is an array with a string for each key of the default value.
	 *
	 * @since 1.193.0
	 *
	 * @param mixed $value Value to check.
	 * @return bool True if the value is valid, otherwise false.
	 */
	private function is_valid_value( $value ) {
		if ( ! is_array( $value ) ) {
			return false;
		}

		foreach ( array_keys( $this->get_default() ) as $key ) {
			if ( ! is_string( $value[ $key ] ?? null ) ) {
				return false;
			}
		}

		return true;
	}
}
