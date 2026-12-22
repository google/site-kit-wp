<?php
/**
 * Date_PickerTest
 *
 * @package   Google\Site_Kit\Tests\Core\Date_Picker
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Date_Picker;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Date_Picker\Date_Picker;
use Google\Site_Kit\Core\Date_Picker\Date_Picker_Settings;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Tracking\Feature_Metrics;
use Google\Site_Kit\Tests\RestTestTrait;
use Google\Site_Kit\Tests\TestCase;

class Date_PickerTest extends TestCase {

	use RestTestTrait;

	/**
	 * Options instance.
	 *
	 * @var Options
	 */
	private $options;

	/**
	 * Date_Picker instance.
	 *
	 * @var Date_Picker
	 */
	private $date_picker;

	public function set_up() {
		parent::set_up();

		$context           = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$this->options     = new Options( $context );
		$this->date_picker = new Date_Picker( $context, $this->options );

		delete_option( Date_Picker_Settings::OPTION );
		// Older WordPress versions raise a notice when unregistering a setting that is not registered.
		if ( isset( get_registered_settings()[ Date_Picker_Settings::OPTION ] ) ) {
			unregister_setting( Date_Picker_Settings::OPTION, Date_Picker_Settings::OPTION );
		}
	}

	public function tear_down() {
		parent::tear_down();
		unset( $GLOBALS['wp_rest_server'] );
	}

	public function test_register() {
		remove_all_filters( 'googlesitekit_rest_routes' );
		remove_all_filters( 'googlesitekit_feature_metrics' );

		$this->date_picker->register();
		$this->register_rest_routes();

		$this->assertSettingRegistered( Date_Picker_Settings::OPTION );
		$this->assertArrayHasKey(
			'/' . REST_Routes::REST_ROOT . '/core/site/data/date-picker-usage',
			rest_get_server()->get_routes(),
			'The date picker usage route should be registered.'
		);
		$this->assertTrue( has_filter( 'googlesitekit_feature_metrics' ), 'The feature metrics filter should be registered.' );
	}

	public function test_get_feature_metrics() {
		$this->date_picker->register();

		$this->assertSame(
			array(
				'datepicker_active'     => false,
				'datepicker_modes_used' => array(),
			),
			$this->date_picker->get_feature_metrics(),
			'The metrics should use the defaults when nothing is stored.'
		);

		$this->options->set(
			Date_Picker_Settings::OPTION,
			array(
				'active'    => true,
				'modesUsed' => array( 'preset', 'custom' ),
			)
		);

		$this->assertSame(
			array(
				'datepicker_active'     => true,
				'datepicker_modes_used' => array( 'preset', 'custom' ),
			),
			$this->date_picker->get_feature_metrics(),
			'The metrics should reflect the stored value.'
		);
	}

	public function test_feature_metrics_are_sent_with_the_features_request() {
		remove_all_filters( 'googlesitekit_feature_metrics' );
		remove_all_filters( 'googlesitekit_features_request_data' );

		$this->date_picker->register();
		( new Feature_Metrics() )->register();

		$this->options->set(
			Date_Picker_Settings::OPTION,
			array(
				'active'    => true,
				'modesUsed' => array( 'calendarMonth' ),
			)
		);

		$body = apply_filters( 'googlesitekit_features_request_data', array() );

		$this->assertSame( true, $body['feature_metrics']['datepicker_active'], '`datepicker_active` should be in the features request.' );
		$this->assertSame( array( 'calendarMonth' ), $body['feature_metrics']['datepicker_modes_used'], '`datepicker_modes_used` should be in the features request.' );
	}
}
