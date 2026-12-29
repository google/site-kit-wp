<?php
/**
 * \Google\Site_Kit\Tests\Core\Util\Migration_N_E_X_TTest
 *
 * @package   Google\Site_Kit\Tests\Core\Util
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Util;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\Transients;
use Google\Site_Kit\Core\Util\Migration_N_E_X_T;
use Google\Site_Kit\Modules\Analytics_4\Audience_Settings;
use Google\Site_Kit\Modules\Analytics_4\Resource_Data_Availability_Date;
use Google\Site_Kit\Modules\Analytics_4\Settings as Analytics_Settings;
use Google\Site_Kit\Tests\TestCase;

class Migration_N_E_X_TTest extends TestCase {

	protected Context $context;
	protected Options $options;
	protected Resource_Data_Availability_Date $resource_data_availability_date;

	public function set_up() {
		parent::set_up();

		$this->context                         = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$this->options                         = new Options( $this->context );
		$this->resource_data_availability_date = new Resource_Data_Availability_Date(
			new Transients( $this->context ),
			new Analytics_Settings( $this->options ),
			new Audience_Settings( $this->options )
		);

		$this->options->delete( Migration_N_E_X_T::DB_VERSION_OPTION );
		$this->options->set( Analytics_Settings::OPTION, array( 'propertyID' => '987654321' ) );

		$this->resource_data_availability_date->set_resource_date( '987654321', Resource_Data_Availability_Date::RESOURCE_TYPE_PROPERTY, 20240105 );
		$this->resource_data_availability_date->set_resource_date( 'googlesitekit_post_type', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION, 20240210 );
		$this->resource_data_availability_date->set_resource_date( 'googlesitekit_event_provider', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION, 20240211 );
		$this->resource_data_availability_date->set_resource_date( 'googlesitekit_form_id', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION, 20240212 );
		$this->resource_data_availability_date->set_resource_date( 'properties/987654321/audiences/1', Resource_Data_Availability_Date::RESOURCE_TYPE_AUDIENCE, 20240120 );
	}

	/**
	 * Gets a migration whose target version is above the current plugin version.
	 *
	 * Until release, the real target version is a placeholder, which
	 * `version_compare()` sorts below every numeric version.
	 */
	public function get_new_migration_instance() {
		return new class( $this->context, $this->options ) extends Migration_N_E_X_T {
			const DB_VERSION = GOOGLESITEKIT_VERSION . '.1';
		};
	}

	public function test_register() {
		$migration = $this->get_new_migration_instance();
		remove_all_actions( 'admin_init' );

		$migration->register();

		$this->assertSame(
			0,
			has_action( 'admin_init', array( $migration, 'migrate' ) ),
			'The migration should add `migrate()` to the `admin_init` action at priority 0, so it runs in `Plugin.php` registration order.'
		);
	}

	public function test_migrate__deletes_the_property_and_custom_dimension_dates() {
		$this->assertSame( 20240105, $this->resource_data_availability_date->get_resource_date( '987654321', Resource_Data_Availability_Date::RESOURCE_TYPE_PROPERTY ), 'A property date should be stored before the migration.' );
		$this->assertSame( 20240210, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_post_type', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'A `googlesitekit_post_type` date should be stored before the migration.' );
		$this->assertSame( 20240211, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_event_provider', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'A `googlesitekit_event_provider` date should be stored before the migration.' );
		$this->assertSame( 20240212, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_form_id', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'A `googlesitekit_form_id` date should be stored before the migration.' );

		$this->get_new_migration_instance()->migrate();

		$this->assertSame( 0, $this->resource_data_availability_date->get_resource_date( '987654321', Resource_Data_Availability_Date::RESOURCE_TYPE_PROPERTY ), 'The migration should delete the date stored for the connected property.' );
		$this->assertSame( 0, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_post_type', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'The migration should delete the date stored for the `googlesitekit_post_type` custom dimension.' );
		$this->assertSame( 0, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_event_provider', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'The migration should delete the date stored for the `googlesitekit_event_provider` custom dimension.' );
		$this->assertSame( 0, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_form_id', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'The migration should delete the date stored for the `googlesitekit_form_id` custom dimension.' );
	}

	public function test_migrate__runs_without_a_warning_when_analytics_is_not_an_available_module() {
		remove_all_filters( 'default_option_' . Analytics_Settings::OPTION );
		remove_all_filters( 'option_' . Analytics_Settings::OPTION );
		$this->options->delete( Analytics_Settings::OPTION );

		$this->assertSame( 20240210, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_post_type', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'A `googlesitekit_post_type` date should be stored before the migration.' );

		$this->get_new_migration_instance()->migrate();

		$this->assertSame( 0, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_post_type', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'The migration should delete the custom dimension dates when the Analytics settings read as `false`.' );
	}

	public function test_migrate__keeps_the_audience_dates() {
		// `reset_all_resource_dates()` deletes only the dates of available
		// audiences, so with the audience available the test fails if the
		// migration calls it.
		$this->options->set( Audience_Settings::OPTION, array( 'availableAudiences' => array( array( 'name' => 'properties/987654321/audiences/1' ) ) ) );

		$this->get_new_migration_instance()->migrate();

		$this->assertSame( 20240120, $this->resource_data_availability_date->get_resource_date( 'properties/987654321/audiences/1', Resource_Data_Availability_Date::RESOURCE_TYPE_AUDIENCE ), 'The migration should keep the date stored for an available audience.' );
	}

	public function test_migrate__sets_db_version() {
		$migration = $this->get_new_migration_instance();

		$this->options->set( Migration_N_E_X_T::DB_VERSION_OPTION, '1.193.0' );

		$migration->migrate();

		$this->assertSame(
			$migration::DB_VERSION,
			$this->options->get( Migration_N_E_X_T::DB_VERSION_OPTION ),
			"Database version should update to the migration's target version after the migration runs."
		);
	}

	/**
	 * @dataProvider data_db_versions_at_or_after_the_migration
	 *
	 * @param string $db_version Stored DB version.
	 */
	public function test_migrate__does_nothing_when_the_db_version_is_at_or_after_the_migration( $db_version ) {
		$this->options->set( Migration_N_E_X_T::DB_VERSION_OPTION, $db_version );

		$this->get_new_migration_instance()->migrate();

		$this->assertSame( 20240105, $this->resource_data_availability_date->get_resource_date( '987654321', Resource_Data_Availability_Date::RESOURCE_TYPE_PROPERTY ), 'The migration should keep the property date when the database version is already at or after its target.' );
		$this->assertSame( 20240210, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_post_type', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'The migration should keep the `googlesitekit_post_type` date when the database version is already at or after its target.' );
		$this->assertSame( 20240211, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_event_provider', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'The migration should keep the `googlesitekit_event_provider` date when the database version is already at or after its target.' );
		$this->assertSame( 20240212, $this->resource_data_availability_date->get_resource_date( 'googlesitekit_form_id', Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION ), 'The migration should keep the `googlesitekit_form_id` date when the database version is already at or after its target.' );
	}

	public function data_db_versions_at_or_after_the_migration() {
		return array(
			'at the migration version'    => array( GOOGLESITEKIT_VERSION . '.1' ),
			'after the migration version' => array( GOOGLESITEKIT_VERSION . '.2' ),
		);
	}
}
