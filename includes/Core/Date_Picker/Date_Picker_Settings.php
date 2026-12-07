<?php
/**
 * Class Google\Site_Kit\Core\Date_Picker\Date_Picker_Settings
 *
 * @package   Google\Site_Kit\Core\Date_Picker
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Date_Picker;

use Google\Site_Kit\Core\Storage\Setting;

/**
 * Class to store the site-wide record of how the date picker has been used.
 *
 * The record is cumulative: values can be added to it, but never removed.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Date_Picker_Settings extends Setting {

	/**
	 * The option_name for this setting.
	 */
	const OPTION = 'googlesitekit_date_picker';

	/**
	 * The kinds of selection that can be recorded in `modesUsed`.
	 */
	const ALLOWED_MODES = array( 'preset', 'calendarMonth', 'custom' );

	/**
	 * Gets the expected value type.
	 *
	 * @since n.e.x.t
	 *
	 * @return string The type name.
	 */
	protected function get_type() {
		return 'object';
	}

	/**
	 * Gets the default value.
	 *
	 * @since n.e.x.t
	 *
	 * @return array The default value.
	 */
	protected function get_default() {
		return array(
			'active'    => false,
			'modesUsed' => array(),
		);
	}

	/**
	 * Gets the callback for sanitizing the setting's value before saving.
	 *
	 * The new value is merged into the stored value, so a value that was
	 * recorded once is never removed.
	 *
	 * @since n.e.x.t
	 *
	 * @return callable Sanitize callback.
	 */
	protected function get_sanitize_callback() {
		return function ( $value ) {
			$stored = $this->get();

			if ( ! is_array( $value ) ) {
				return $stored;
			}

			$active     = ! empty( $stored['active'] ) || ! empty( $value['active'] );
			$modes_used = $stored['modesUsed'];

			if ( isset( $value['modesUsed'] ) && is_array( $value['modesUsed'] ) ) {
				$modes_used = array_merge( $modes_used, $value['modesUsed'] );
			}

			return array(
				'active'    => $active,
				'modesUsed' => $this->sanitize_modes( $modes_used ),
			);
		};
	}

	/**
	 * Gets the value of the setting.
	 *
	 * Always returns the expected shape, even when the stored value is invalid.
	 *
	 * @since n.e.x.t
	 *
	 * @return array Value set for the option, or the default if not set.
	 */
	public function get() {
		$value = parent::get();

		if ( ! is_array( $value ) ) {
			return $this->get_default();
		}

		return array(
			'active'    => ! empty( $value['active'] ),
			'modesUsed' => isset( $value['modesUsed'] ) && is_array( $value['modesUsed'] )
				? $this->sanitize_modes( $value['modesUsed'] )
				: array(),
		);
	}

	/**
	 * Adds one kind of selection to the record.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $mode      Kind of selection that was applied. One of `ALLOWED_MODES`.
	 * @param bool   $is_active Whether a range other than the default preset was applied.
	 * @return array The updated value.
	 */
	public function record_usage( $mode, $is_active ) {
		$this->set(
			array(
				'active'    => (bool) $is_active,
				'modesUsed' => array( $mode ),
			)
		);

		return $this->get();
	}

	/**
	 * Keeps only the allowed modes, without duplicates, as a list.
	 *
	 * @since n.e.x.t
	 *
	 * @param array $modes Modes to sanitize.
	 * @return array Sanitized list of modes.
	 */
	private function sanitize_modes( array $modes ) {
		return array_values(
			array_unique(
				array_filter(
					$modes,
					function ( $mode ) {
						return in_array( $mode, self::ALLOWED_MODES, true );
					}
				)
			)
		);
	}
}
