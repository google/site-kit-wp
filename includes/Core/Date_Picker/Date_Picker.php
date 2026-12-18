<?php
/**
 * Class Google\Site_Kit\Core\Date_Picker\Date_Picker
 *
 * @package   Google\Site_Kit\Core\Date_Picker
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Date_Picker;

use Google\Site_Kit\Core\Contracts\Registerable;
use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Tracking\Feature_Metrics_Trait;
use Google\Site_Kit\Core\Tracking\Provides_Feature_Metrics;

/**
 * Class for the site-wide record of how the date picker has been used.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Date_Picker implements Registerable, Provides_Feature_Metrics {

	use Feature_Metrics_Trait;

	/**
	 * Date_Picker_Settings instance.
	 *
	 * @since n.e.x.t
	 * @var Date_Picker_Settings
	 */
	protected $settings;

	/**
	 * REST_Date_Picker_Controller instance.
	 *
	 * @since n.e.x.t
	 * @var REST_Date_Picker_Controller
	 */
	protected $rest_controller;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param Context $context Plugin context.
	 * @param Options $options Optional. Option API instance. Default is a new instance.
	 */
	public function __construct( Context $context, ?Options $options = null ) {
		$options               = $options ?: new Options( $context );
		$this->settings        = new Date_Picker_Settings( $options );
		$this->rest_controller = new REST_Date_Picker_Controller( $this->settings );
	}

	/**
	 * Registers functionality through WordPress hooks.
	 *
	 * @since n.e.x.t
	 */
	public function register() {
		$this->settings->register();
		$this->rest_controller->register();
		$this->register_feature_metrics();
	}

	/**
	 * Gets an array of internal feature metrics.
	 *
	 * @since n.e.x.t
	 *
	 * @return array Feature metrics for the date picker.
	 */
	public function get_feature_metrics() {
		$usage = $this->settings->get();

		return array(
			'datepicker_active'     => $usage['active'],
			'datepicker_modes_used' => $usage['modesUsed'],
		);
	}
}
