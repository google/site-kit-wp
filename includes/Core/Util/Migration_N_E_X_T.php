<?php
/**
 * Migration for the Analytics property and custom dimension data availability dates.
 *
 * @package   Google\Site_Kit\Core\Util
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Util;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\Transients;
use Google\Site_Kit\Modules\Analytics_4\Audience_Settings;
use Google\Site_Kit\Modules\Analytics_4\Resource_Data_Availability_Date;
use Google\Site_Kit\Modules\Analytics_4\Settings as Analytics_Settings;

/**
 * Class Migration_N_E_X_T.
 *
 * Earlier versions stored the wrong date for the Analytics property: the day it
 * was created, or its busiest day if it had users every day, rather than its
 * first day with users. For each Site Kit custom dimension, they stored the
 * busiest day rather than the first day with a value.
 *
 * This migration deletes those dates, so the dashboard looks them up again.
 * Audience dates were already right and are kept.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Migration_N_E_X_T {
	/**
	 * Target DB version.
	 *
	 * @since n.e.x.t
	 */
	const DB_VERSION = 'n.e.x.t';

	/**
	 * DB version option name.
	 *
	 * @since n.e.x.t
	 */
	const DB_VERSION_OPTION = 'googlesitekit_db_version';

	/**
	 * Options instance.
	 *
	 * @since n.e.x.t
	 * @var Options
	 */
	protected Options $options;

	/**
	 * Analytics_Settings instance.
	 *
	 * @since n.e.x.t
	 * @var Analytics_Settings
	 */
	protected Analytics_Settings $analytics_settings;

	/**
	 * Resource_Data_Availability_Date instance.
	 *
	 * @since n.e.x.t
	 * @var Resource_Data_Availability_Date
	 */
	protected Resource_Data_Availability_Date $resource_data_availability_date;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param Context $context Plugin context instance.
	 * @param Options $options Optional. Options instance.
	 */
	public function __construct(
		Context $context,
		?Options $options = null
	) {
		$this->options                         = $options ?: new Options( $context );
		$this->analytics_settings              = new Analytics_Settings( $this->options );
		$this->resource_data_availability_date = new Resource_Data_Availability_Date(
			new Transients( $context ),
			$this->analytics_settings,
			new Audience_Settings( $this->options )
		);
	}

	/**
	 * Registers hooks.
	 *
	 * All migrations register at priority 0, so they run in the order
	 * `Plugin.php` registers them.
	 *
	 * @since n.e.x.t
	 */
	public function register() {
		add_action( 'admin_init', array( $this, 'migrate' ), 0 );
	}

	/**
	 * Migrates the DB.
	 *
	 * @since n.e.x.t
	 */
	public function migrate() {
		$db_version = $this->options->get( self::DB_VERSION_OPTION );

		if ( ! $db_version || version_compare( $db_version, static::DB_VERSION, '<' ) ) {
			$this->reset_property_and_custom_dimension_dates();

			$this->options->set( self::DB_VERSION_OPTION, static::DB_VERSION );
		}
	}

	/**
	 * Deletes the stored data availability dates of the connected property and
	 * of the Site Kit custom dimensions.
	 *
	 * @since n.e.x.t
	 */
	protected function reset_property_and_custom_dimension_dates() {
		foreach ( Resource_Data_Availability_Date::CUSTOM_DIMENSION_SLUGS as $custom_dimension ) {
			$this->resource_data_availability_date->reset_resource_date( $custom_dimension, Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION );
		}

		// When Analytics is not an available module, `Modules::register()` does not
		// register its settings, so `get()` returns `false` if they were never saved.
		$analytics_settings = $this->analytics_settings->get();

		if ( empty( $analytics_settings['propertyID'] ) ) {
			return;
		}

		$this->resource_data_availability_date->reset_resource_date( $analytics_settings['propertyID'], Resource_Data_Availability_Date::RESOURCE_TYPE_PROPERTY );
	}
}
