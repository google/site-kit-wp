<?php
/**
 * Date_Picker_SettingsTest
 *
 * @package   Google\Site_Kit\Tests\Core\Date_Picker
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Date_Picker;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Date_Picker\Date_Picker_Settings;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Tests\Modules\SettingsTestCase;

class Date_Picker_SettingsTest extends SettingsTestCase {

	/**
	 * Date_Picker_Settings instance.
	 *
	 * @var Date_Picker_Settings
	 */
	private $settings;

	public function set_up() {
		parent::set_up();

		$context        = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$this->settings = new Date_Picker_Settings( new Options( $context ) );
		$this->settings->register();
	}

	protected function get_option_name() {
		return Date_Picker_Settings::OPTION;
	}

	public function test_register() {
		$this->assertSettingRegistered( Date_Picker_Settings::OPTION );
	}

	public function test_get_default() {
		$this->assertEqualSetsWithIndex(
			array(
				'active'    => false,
				'modesUsed' => array(),
			),
			$this->settings->get(),
			'The default value should be inactive with no modes used.'
		);
	}

	public function data_sanitized_values() {
		return array(
			'empty array'               => array(
				array(),
				array(
					'active'    => false,
					'modesUsed' => array(),
				),
			),
			'not an array'              => array(
				'invalid',
				array(
					'active'    => false,
					'modesUsed' => array(),
				),
			),
			'truthy active'             => array(
				array( 'active' => 1 ),
				array(
					'active'    => true,
					'modesUsed' => array(),
				),
			),
			'allowed modes'             => array(
				array( 'modesUsed' => array( 'preset', 'calendarMonth', 'custom' ) ),
				array(
					'active'    => false,
					'modesUsed' => array( 'preset', 'calendarMonth', 'custom' ),
				),
			),
			'unknown modes and repeats' => array(
				array( 'modesUsed' => array( 'unknown', 'custom', 123, 'custom', 'preset' ) ),
				array(
					'active'    => false,
					'modesUsed' => array( 'custom', 'preset' ),
				),
			),
			'modesUsed not an array'    => array(
				array( 'modesUsed' => 'preset' ),
				array(
					'active'    => false,
					'modesUsed' => array(),
				),
			),
		);
	}

	/**
	 * @dataProvider data_sanitized_values
	 *
	 * @param mixed $input    Value to pass to `set()`.
	 * @param array $expected The expected sanitized value.
	 */
	public function test_get_sanitize_callback( $input, $expected ) {
		$this->settings->set( $input );

		$this->assertSame( $expected, $this->settings->get(), 'The stored value should be sanitized.' );
	}

	public function test_get_sanitize_callback__never_removes_recorded_values() {
		$this->settings->set(
			array(
				'active'    => true,
				'modesUsed' => array( 'custom' ),
			)
		);

		$this->settings->set(
			array(
				'active'    => false,
				'modesUsed' => array( 'preset' ),
			)
		);

		$this->assertSame(
			array(
				'active'    => true,
				'modesUsed' => array( 'custom', 'preset' ),
			),
			$this->settings->get(),
			'`active` should stay true, and new modes should be added to the recorded modes.'
		);

		$this->settings->set( 'invalid' );

		$this->assertSame(
			array(
				'active'    => true,
				'modesUsed' => array( 'custom', 'preset' ),
			),
			$this->settings->get(),
			'A value that is not an array should leave the stored value unchanged.'
		);
	}

	public function test_get__returns_the_expected_shape_for_an_invalid_stored_value() {
		// Bypass the sanitize callback to store an invalid value directly.
		remove_all_filters( 'sanitize_option_' . Date_Picker_Settings::OPTION );
		update_option(
			Date_Picker_Settings::OPTION,
			array(
				'active'    => 'yes',
				'modesUsed' => array(
					2 => 'custom',
					5 => 'unknown',
				),
			)
		);

		$this->assertSame(
			array(
				'active'    => true,
				'modesUsed' => array( 'custom' ),
			),
			$this->settings->get(),
			'An invalid stored value should be returned in the expected shape.'
		);
	}

	public function test_record_usage() {
		$this->assertSame(
			array(
				'active'    => false,
				'modesUsed' => array( 'preset' ),
			),
			$this->settings->record_usage( 'preset', false ),
			'Recording the default preset should add the mode without setting `active`.'
		);

		$this->assertSame(
			array(
				'active'    => true,
				'modesUsed' => array( 'preset', 'calendarMonth' ),
			),
			$this->settings->record_usage( 'calendarMonth', true ),
			'Recording an active selection should set `active` and add the mode.'
		);

		$this->assertSame(
			array(
				'active'    => true,
				'modesUsed' => array( 'preset', 'calendarMonth' ),
			),
			$this->settings->record_usage( 'preset', false ),
			'Recording a mode that is already recorded should change nothing.'
		);

		$this->assertSame(
			array(
				'active'    => true,
				'modesUsed' => array( 'preset', 'calendarMonth' ),
			),
			$this->settings->record_usage( 'unknown', false ),
			'Recording an unknown mode should change nothing.'
		);
	}
}
