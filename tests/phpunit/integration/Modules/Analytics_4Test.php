<?php

/**
 * Analytics_4Test
 *
 * @package   Google\Site_Kit\Tests\Modules
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 *
 * phpcs:disable PHPCS.Commenting.RequireDocTagDescription -- Pre-existing violations; tracked for follow-up cleanup.
 */

namespace Google\Site_Kit\Tests\Modules;

use Closure;
use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Conversion_Tracking\Conversion_Tracking_Settings;
use Google\Site_Kit\Core\Dismissals\Dismissed_Items;
use Google\Site_Kit\Core\Key_Metrics\Key_Metrics_Setup_Is_Widget_Area_Hidden;
use Google\Site_Kit\Core\Modules\Module_Sharing_Settings;
use Google\Site_Kit\Core\Modules\Module_With_Data_Available_State;
use Google\Site_Kit\Core\Modules\Module_With_Owner;
use Google\Site_Kit\Core\Modules\Module_With_Scopes;
use Google\Site_Kit\Core\Modules\Module_With_Settings;
use Google\Site_Kit\Core\Modules\Module_With_Service_Entity;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use Google\Site_Kit\Core\Storage\Encrypted_Options;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\Transients;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Core\Tags\GTag;
use Google\Site_Kit\Modules\AdSense;
use Google\Site_Kit\Modules\AdSense\Settings as AdSense_Settings;
use Google\Site_Kit\Modules\Ads;
use Google\Site_Kit\Modules\Analytics_4;
use Google\Site_Kit\Modules\Analytics_4\Audience_Settings;
use Google\Site_Kit\Modules\Analytics_4\Conversion_Reporting\Conversion_Reporting_Events_Sync;
use Google\Site_Kit\Modules\Analytics_4\Conversion_Reporting\Conversion_Reporting_New_Badge_Events_Sync;
use Google\Site_Kit\Modules\Analytics_4\Custom_Dimensions_Data_Available;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_Benchmarking_Insight;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_AI_Insight_Operation;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Measurement_Protocol_Settings;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Server_Events_Providers;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Server_Events_Guard;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Sync_Measurement_Protocol_Secret;
use Google\Site_Kit\Modules\Analytics_4\Resource_Data_Availability_Date;
use Google\Site_Kit\Modules\Analytics_4\Settings;
use Google\Site_Kit\Modules\Analytics_4\Site_Goals_Site_Settings;
use Google\Site_Kit\Modules\Analytics_4\Synchronize_AdSenseLinked;
use Google\Site_Kit\Modules\Analytics_4\Synchronize_Property;
use Google\Site_Kit\Tests\Core\Modules\Module_With_Data_Available_State_ContractTests;
use Google\Site_Kit\Tests\Core\Modules\Module_With_Owner_ContractTests;
use Google\Site_Kit\Tests\Core\Modules\Module_With_Scopes_ContractTests;
use Google\Site_Kit\Tests\Core\Modules\Module_With_Service_Entity_ContractTests;
use Google\Site_Kit\Tests\Core\Modules\Module_With_Settings_ContractTests;
use Google\Site_Kit\Tests\Dashboard_Sharing_Trait;
use Google\Site_Kit\Tests\Exception\RedirectException;
use Google\Site_Kit\Tests\FakeHttp;
use Google\Site_Kit\Tests\ModulesHelperTrait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;
use Google\Site_Kit\Tests\UserAuthenticationTrait;
use Google\Site_Kit_Dependencies\Google\Service\Exception;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaCustomDimension;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaDataStream;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaDataStreamWebStreamData;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaKeyEvent;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaListCustomDimensionsResponse;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaListKeyEventsResponse;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaListMeasurementProtocolSecretsResponse;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaMeasurementProtocolSecret;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaProperty;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaProvisionAccountTicketResponse;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdminV1alpha\GoogleAnalyticsAdminV1alphaAdSenseLink;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdminV1alpha\GoogleAnalyticsAdminV1alphaEnhancedMeasurementSettings;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdminV1alpha\GoogleAnalyticsAdminV1alphaListAdSenseLinksResponse;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdminV1alpha\GoogleAnalyticsAdminV1alphaListAudiencesResponse;
use Google\Site_Kit_Dependencies\Google\Service\TagManager\Container;
use Google\Site_Kit_Dependencies\GuzzleHttp\Promise\FulfilledPromise;
use Google\Site_Kit_Dependencies\GuzzleHttp\Psr7\Request;
use Google\Site_Kit_Dependencies\GuzzleHttp\Psr7\Response;
use WP_Query;
use WP_REST_Request;
use WP_User;

/**
 * @group Modules
 */
class Analytics_4Test extends TestCase {
	use Dashboard_Sharing_Trait;
	use Module_With_Data_Available_State_ContractTests;
	use Module_With_Owner_ContractTests;
	use Module_With_Scopes_ContractTests;
	use Module_With_Service_Entity_ContractTests;
	use Module_With_Settings_ContractTests;
	use ModulesHelperTrait;
	use UserAuthenticationTrait;

	/**
	 * Context object.
	 *
	 * @var Context
	 */
	private $context;

	/**
	 * Options object.
	 *
	 * @var Options
	 */
	private $options;

	/**
	 * User object.
	 *
	 * @var WP_User
	 */
	private $user;

	/**
	 * User Options object.
	 *
	 * @var User_Options
	 */
	private $user_options;

	/**
	 * Authentication object.
	 *
	 * @var Authentication
	 */
	private $authentication;

	/**
	 * Analytics 4 object.
	 *
	 * @var Analytics_4
	 */
	private $analytics;

	/**
	 * Audience settings instance.
	 *
	 * @var Audience_Settings
	 */
	private $audience_settings;

	/**
	 * Site Goals site settings instance.
	 *
	 * @var Site_Goals_Site_Settings
	 */
	private $site_goals_site_settings;

	/**
	 * Fake HTTP request handler calls.
	 *
	 * @var array
	 */
	private $request_handler_calls;

	public function set_up() {
		parent::set_up();
		$this->request_handler_calls = array();

		$this->context                  = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$this->options                  = new Options( $this->context );
		$this->user                     = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		$this->user_options             = new User_Options( $this->context, $this->user->ID );
		$this->authentication           = new Authentication( $this->context, $this->options, $this->user_options );
		$this->analytics                = new Analytics_4( $this->context, $this->options, $this->user_options, $this->authentication );
		$this->audience_settings        = new Audience_Settings( $this->options );
		$this->site_goals_site_settings = new Site_Goals_Site_Settings( $this->options );

		wp_set_current_user( $this->user->ID );
		remove_all_actions( 'wp_enqueue_scripts' );
		( new GTag( $this->options ) )->register();
	}

	public function tear_down() {
		parent::tear_down();
		// Leave no server behind for the next test class.
		unset( $GLOBALS['wp_rest_server'] );
	}

	public function test_register() {
		remove_all_filters( 'googlesitekit_auth_scopes' );
		remove_all_filters( 'googlesitekit_feature_metrics' );
		remove_all_actions( 'wp_head' );
		remove_all_actions( 'web_stories_story_head' );

		$this->assertFalse( has_filter( 'googlesitekit_feature_metrics' ), 'There should be no filter for features metrics initially.' );

		$this->analytics->register();

		// Adding required scopes.
		$this->assertEquals(
			array_merge(
				$this->analytics->get_scopes(),
				array(
					Analytics_4::EDIT_SCOPE,
					'https://www.googleapis.com/auth/tagmanager.readonly',
				)
			),
			apply_filters( 'googlesitekit_auth_scopes', array() ),
			'Analytics 4 should add required scopes to authentication'
		);

		// Test actions for tracking opt-out are added.
		$this->assertTrue( has_action( 'wp_head' ), 'Analytics 4 should add tracking opt-out action to wp_head' );
		$this->assertTrue( has_action( 'web_stories_story_head' ), 'Analytics 4 should add tracking opt-out action to web_stories_story_head' );
		$this->assertTrue( has_filter( 'googlesitekit_feature_metrics' ), 'The filter for features metrics should be registered.' );
	}

	public function test_register__sets_setup_url_steps_param() {
		$this->analytics->register();

		$url = $this->authentication->get_google_proxy()->setup_url(
			array(
				'code'    => 'code-123',
				'site_id' => 'site_id-456',
			)
		);

		wp_parse_str( wp_parse_url( $url, PHP_URL_QUERY ), $query_params );

		$this->assertEquals( '6', $query_params['steps'], 'Setup URL should include the steps query parameter as 6 when Analytics is active.' );
	}

	public function test_register__proxy_setup_mode_when_not_connected() {
		remove_all_filters( 'googlesitekit_proxy_setup_mode' );
		$this->analytics->register();

		$this->assertEquals(
			'analytics-step',
			apply_filters( 'googlesitekit_proxy_setup_mode', '' ),
			'The setup mode should be `analytics-step` when the original mode is empty and Analytics is not connected.'
		);
	}

	public function test_register__proxy_setup_mode_when_connected() {
		remove_all_filters( 'googlesitekit_proxy_setup_mode' );
		$this->analytics->register();
		$this->connect_analytics_module( $this->analytics );

		$this->assertSame(
			'',
			apply_filters( 'googlesitekit_proxy_setup_mode', '' ),
			'The setup mode should stay empty when Analytics is connected.'
		);
	}

	public function test_register__proxy_setup_mode_with_intent_step_when_not_connected() {
		remove_all_filters( 'googlesitekit_proxy_setup_mode' );
		$this->analytics->register();

		$this->assertEquals(
			'intent-step',
			apply_filters( 'googlesitekit_proxy_setup_mode', 'intent-step' ),
			'The setup mode should stay `intent-step` when Analytics is not connected.'
		);
	}

	public function test_register__sets_key_metrics_setup_is_widget_area_hidden_to_false_when_connected() {
		$key_metrics_setup_is_widget_area_hidden = new Key_Metrics_Setup_Is_Widget_Area_Hidden( $this->options );
		$key_metrics_setup_is_widget_area_hidden->register();
		$key_metrics_setup_is_widget_area_hidden->set( true );

		$this->analytics->register();
		$this->connect_analytics_module( $this->analytics );

		$this->assertFalse( $key_metrics_setup_is_widget_area_hidden->get(), 'Key Metrics setup widget area hidden state should be set to false when Analytics is connected.' );
	}

	public function test_register__reset_adsense_link_settings() {
		$this->analytics->get_settings()->merge(
			array(
				'propertyID'                => '12345678',
				'adSenseLinked'             => true,
				'adSenseLinkedLastSyncedAt' => 1705938374500,
			)
		);

		$this->analytics->register();

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => '87654321',
			)
		);

		$settings = $this->analytics->get_settings()->get();

		$this->assertFalse( $settings['adSenseLinked'], 'AdSense linked status should be reset to false when property ID changes' );
		$this->assertEquals( $settings['adSenseLinkedLastSyncedAt'], 0, 'AdSense linked last synced timestamp should be reset to 0 when property ID changes' );
	}

	public function test_register__reset_ads_link_settings() {
		$this->analytics->get_settings()->merge(
			array(
				'propertyID'            => '12345678',
				'adsLinked'             => true,
				'adsLinkedLastSyncedAt' => 1705938374500,
			)
		);

		$this->analytics->register();

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => '87654321',
			)
		);

		$settings = $this->analytics->get_settings()->get();

		$this->assertFalse( $settings['adsLinked'], 'Ads linked status should be reset to false when property ID changes' );
		$this->assertEquals( $settings['adsLinkedLastSyncedAt'], 0, 'Ads linked last synced timestamp should be reset to 0 when property ID changes' );
	}

	public function test_register__reset_resource_data_availability_date__on_property_id_change() {
		list(,
			,
			,
			$test_resource_data_availability_transient_audience,
			$test_resource_data_availability_transient_custom_dimension,
			$test_resource_data_availability_transient_property,
		) = $this->set_test_resource_data_availability_dates();

		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience resource data availability transient should exist before property ID change' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_custom_dimension ), 'Custom dimension resource data availability transient should exist before property ID change' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_property ), 'Property resource data availability transient should exist before property ID change' );

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => '87654321',
			)
		);

		$this->assertFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience resource data availability transient should be cleared when property ID changes' );
		$this->assertFalse( get_transient( $test_resource_data_availability_transient_custom_dimension ), 'Custom dimension resource data availability transient should be cleared when property ID changes' );
		$this->assertFalse( get_transient( $test_resource_data_availability_transient_property ), 'Property resource data availability transient should be cleared when property ID changes' );
	}

	public function test_register__reset_resource_data_availability_date__on_measurement_id_change() {
		list(,
			,
			,
			$test_resource_data_availability_transient_audience,
			$test_resource_data_availability_transient_custom_dimension,
			$test_resource_data_availability_transient_property,
		) = $this->set_test_resource_data_availability_dates();

		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience resource data availability transient should exist before measurement ID change' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_custom_dimension ), 'Custom dimension resource data availability transient should exist before measurement ID change' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_property ), 'Property resource data availability transient should exist before measurement ID change' );

		$this->analytics->get_settings()->merge(
			array(
				'measurementID' => 'B1B2C3D4E5',
			)
		);

		$this->assertFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience resource data availability transient should be cleared when measurement ID changes' );
		$this->assertFalse( get_transient( $test_resource_data_availability_transient_custom_dimension ), 'Custom dimension resource data availability transient should be cleared when measurement ID changes' );
		$this->assertFalse( get_transient( $test_resource_data_availability_transient_property ), 'Property resource data availability transient should be cleared when measurement ID changes' );
	}

	public function test_register__reset_resource_data_availability_date__on_available_audiences_change() {
		list(
			$test_resource_slug_audience,
			,
			,
			$test_resource_data_availability_transient_audience,
			$test_resource_data_availability_transient_custom_dimension,
			$test_resource_data_availability_transient_property,
		) = $this->set_test_resource_data_availability_dates();

		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience resource data availability transient should be set initially.' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_custom_dimension ), 'Custom dimension resource data availability transient should be set initially.' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_property ), 'Property resource data availability transient should be set initially.' );

		// Should not reset audience when it is available.
		$audience_settings = new Audience_Settings( $this->options );
		$audience_settings->set(
			array(
				'availableAudiences' => array(
					array(
						'name' => $test_resource_slug_audience,
					),
					array(
						'name' => 'properties/12345678/audiences/67890',
					),
				),
			)
		);

		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience transient should remain set when audience is still available.' );

		// Should reset audience when it is no longer available.
		$audience_settings->set(
			array(
				'availableAudiences' => array(
					array(
						'name' => 'properties/12345678/audiences/67890',
					),
				),
			)
		);

		$this->assertFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience transient should be reset when audience is no longer available.' );

		// Should not reset other resources.
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_custom_dimension ), 'Custom dimension transient should remain set when only audience changes.' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_property ), 'Property transient should remain set when only audience changes.' );
	}

	public function test_register__reset_resource_data_availability_date__on_deactivation() {
		list(,
			,
			,
			$test_resource_data_availability_transient_audience,
			$test_resource_data_availability_transient_custom_dimension,
			$test_resource_data_availability_transient_property,
		) = $this->set_test_resource_data_availability_dates();

		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience resource data availability transient should be set initially.' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_custom_dimension ), 'Custom dimension resource data availability transient should be set initially.' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_property ), 'Property resource data availability transient should be set initially.' );

		$this->analytics->on_deactivation();

		$this->assertFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience resource data availability transient should be cleared on deactivation.' );
		$this->assertFalse( get_transient( $test_resource_data_availability_transient_custom_dimension ), 'Custom dimension resource data availability transient should be cleared on deactivation.' );
		$this->assertFalse( get_transient( $test_resource_data_availability_transient_property ), 'Property resource data availability transient should be cleared on deactivation.' );
	}

	public function test_register__if_analytics_is_active_sync_adsense_link_settings() {
		remove_all_actions( Synchronize_AdSenseLinked::CRON_SYNCHRONIZE_ADSENSE_LINKED );

		$this->force_connect_modules( AdSense::MODULE_SLUG );

		$this->analytics->register();

		// Set the needed option values so checks can pass.
		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => '123456',
			)
		);

		$this->assertEquals(
			did_action( Synchronize_AdSenseLinked::CRON_SYNCHRONIZE_ADSENSE_LINKED ),
			1,
			'AdSense linked synchronization cron action should be triggered once.'
		);
	}

	private function set_up_handle_provisioning_callback_test() {
		$context   = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() );
		$analytics = new Analytics_4( $context );

		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );
		// Ensure admin user has Permissions::MANAGE_OPTIONS cap regardless of authentication.
		add_filter(
			'map_meta_cap',
			function ( $caps, $cap ) {
				if ( Permissions::MANAGE_OPTIONS === $cap ) {
					return array( 'manage_options' );
				}
				return $caps;
			},
			99,
			2
		);

		$dashboard_url               = $context->admin_url();
		$account_ticked_id_transient = Analytics_4::PROVISION_ACCOUNT_TICKET_ID . '::' . get_current_user_id();

		$_GET['gatoscallback']   = '1';
		$_GET['accountTicketId'] = '123456';
		$_GET['nonce']           = wp_create_nonce( Analytics_4::PROVISION_ACCOUNT_TICKET_NONCE_ACTION );

		$method = $this->get_accessible_method( Analytics_4::class, 'handle_provisioning_callback' );

		return array(
			'method'                      => $method,
			'analytics'                   => $analytics,
			'context'                     => $context,
			'dashboard_url'               => $dashboard_url,
			'admin_id'                    => $admin_id,
			'account_ticked_id_transient' => $account_ticked_id_transient,
		);
	}

	/**
	 * Connects the Analytics 4 module with the minimum required settings.
	 *
	 * @param Analytics_4 $analytics Analytics 4 module instance.
	 */
	private function connect_analytics_module( Analytics_4 $analytics ) {
		$analytics->get_settings()->merge(
			array(
				'accountID'       => '12345678',
				'propertyID'      => '987654321',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'G-1A2BCD345E',
			)
		);
	}

	public function test_handle_provisioning_callback__account_ticket_id_mismatch() {
		$test_variables = $this->set_up_handle_provisioning_callback_test();
		$method         = $test_variables['method'];
		$analytics      = $test_variables['analytics'];
		$dashboard_url  = $test_variables['dashboard_url'];

		// Results in an error for a mismatch (or no account ticket ID stored from before at all).
		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to module page with "account_ticket_id_mismatch" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'slug'                     => 'analytics-4',
						'reAuth'                   => 'true',
						'accountCreationErrorCode' => 'account_ticket_id_mismatch',
					),
					$dashboard_url
				),
				$redirect->get_location(),
				'Should redirect to dashboard with account ticket ID mismatch error.'
			);
		}
	}

	public function test_handle_provisioning_callback__no_stored_ticket_and_no_account_ticket_id() {
		$test_variables = $this->set_up_handle_provisioning_callback_test();
		$method         = $test_variables['method'];
		$analytics      = $test_variables['analytics'];
		$dashboard_url  = $test_variables['dashboard_url'];

		// No account ticket is stored for the user, and the request omits
		// `accountTicketId`. The two must not be treated as a match.
		unset( $_GET['accountTicketId'] );
		$_GET['accountId'] = '99999999';

		$settings_before = $analytics->get_settings()->get();

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to module page with "account_ticket_id_mismatch" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'slug'                     => 'analytics-4',
						'reAuth'                   => 'true',
						'accountCreationErrorCode' => 'account_ticket_id_mismatch',
					),
					$dashboard_url
				),
				$redirect->get_location(),
				'Should redirect with a mismatch error when no account ticket is stored.'
			);
		}

		$this->assertEquals(
			$settings_before,
			$analytics->get_settings()->get(),
			'Settings should be untouched when no account ticket is stored.'
		);
	}

	public function test_handle_provisioning_callback__empty_stored_ticket_and_empty_account_ticket_id() {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$dashboard_url               = $test_variables['dashboard_url'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		// An empty stored ticket must not match an empty `accountTicketId`.
		// Only a real ticket in progress may proceed.
		set_transient( $account_ticked_id_transient, '' );
		$_GET['accountTicketId'] = '';
		$_GET['accountId']       = '99999999';

		$settings_before = $analytics->get_settings()->get();

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to module page with "account_ticket_id_mismatch" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'slug'                     => 'analytics-4',
						'reAuth'                   => 'true',
						'accountCreationErrorCode' => 'account_ticket_id_mismatch',
					),
					$dashboard_url
				),
				$redirect->get_location(),
				'Should redirect with a mismatch error when the stored ticket is empty.'
			);
		}

		$this->assertEquals(
			$settings_before,
			$analytics->get_settings()->get(),
			'Settings should be untouched when the stored ticket is empty.'
		);
	}

	public function test_handle_provisioning_callback__missing_nonce() {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$dashboard_url               = $test_variables['dashboard_url'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		// A valid ticket is in progress, but the request carries no nonce.
		set_transient( $account_ticked_id_transient, $_GET['accountTicketId'] );
		$_GET['accountId'] = '12345678';
		unset( $_GET['nonce'] );

		$settings_before = $analytics->get_settings()->get();

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to module page with "invalid_nonce" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'slug'                     => 'analytics-4',
						'reAuth'                   => 'true',
						'accountCreationErrorCode' => 'invalid_nonce',
					),
					$dashboard_url
				),
				$redirect->get_location(),
				'Should redirect with an invalid nonce error when the nonce is missing.'
			);
		}

		$this->assertEquals(
			$settings_before,
			$analytics->get_settings()->get(),
			'Settings should be untouched when the nonce is missing.'
		);
		$this->assertEquals(
			$_GET['accountTicketId'],
			get_transient( $account_ticked_id_transient ),
			'Account ticket transient should survive a request with a missing nonce.'
		);
	}

	public function test_handle_provisioning_callback__invalid_nonce() {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$dashboard_url               = $test_variables['dashboard_url'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		set_transient( $account_ticked_id_transient, $_GET['accountTicketId'] );
		$_GET['accountId'] = '12345678';
		$_GET['nonce']     = 'not-a-valid-nonce';

		$settings_before = $analytics->get_settings()->get();

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to module page with "invalid_nonce" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'slug'                     => 'analytics-4',
						'reAuth'                   => 'true',
						'accountCreationErrorCode' => 'invalid_nonce',
					),
					$dashboard_url
				),
				$redirect->get_location(),
				'Should redirect with an invalid nonce error when the nonce does not verify.'
			);
		}

		$this->assertEquals(
			$settings_before,
			$analytics->get_settings()->get(),
			'Settings should be untouched when the nonce does not verify.'
		);
	}

	public function test_handle_provisioning_callback__nonce_for_a_different_user() {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$dashboard_url               = $test_variables['dashboard_url'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		set_transient( $account_ticked_id_transient, $_GET['accountTicketId'] );
		$_GET['accountId'] = '12345678';

		// A nonce created for another user must not verify for the current one.
		$current_user_id = get_current_user_id();
		$other_admin_id  = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $other_admin_id );
		$_GET['nonce'] = wp_create_nonce( Analytics_4::PROVISION_ACCOUNT_TICKET_NONCE_ACTION );
		wp_set_current_user( $current_user_id );

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to module page with "invalid_nonce" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'slug'                     => 'analytics-4',
						'reAuth'                   => 'true',
						'accountCreationErrorCode' => 'invalid_nonce',
					),
					$dashboard_url
				),
				$redirect->get_location(),
				'Should redirect with an invalid nonce error for another user\'s nonce.'
			);
		}
	}

	public function test_handle_provisioning_callback__user_cancel() {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$dashboard_url               = $test_variables['dashboard_url'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		// Results in an error when there is an error parameter.
		set_transient( $account_ticked_id_transient, $_GET['accountTicketId'] );
		$_GET['error'] = 'user_cancel';
		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to module page with "user_cancel" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'slug'                     => 'analytics-4',
						'reAuth'                   => 'true',
						'accountCreationErrorCode' => 'user_cancel',
					),
					$dashboard_url
				),
				$redirect->get_location(),
				'Should redirect to dashboard with user cancel error.'
			);
			// Ensure transient is not deleted by the method when there is an error.
			$this->assertEquals( $_GET['accountTicketId'], get_transient( $account_ticked_id_transient ), 'Account ticket transient should not be deleted when user cancels.' );
		}
		unset( $_GET['error'] );
	}

	/**
	 * @dataProvider data_handle_provisioning_callback_show_progress
	 */
	public function test_handle_provisioning_callback__success( $params ) {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$admin_id                    = $test_variables['admin_id'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		// Intercept Google API requests to avoid failures.
		FakeHttp::fake_google_http_handler(
			$analytics->get_client()
		);

		// Results in an dashboard redirect on success, with new data being stored.
		set_transient( $account_ticked_id_transient, $_GET['accountTicketId'] );
		$_GET['accountId'] = '12345678';

		if ( isset( $params['providedValue'] ) ) {
			$_GET['show_progress'] = $params['providedValue'];
		}

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to the Key Metrics Setup screen' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'page'         => 'googlesitekit-key-metrics-setup',
						'showProgress' => $params['expectedValue'],
					),
					admin_url( 'admin.php' )
				),
				$redirect->get_location(),
				'Should redirect to the Key Metrics Setup screen.'
			);

			// Ensure transient was deleted by the method.
			$this->assertFalse( get_transient( $account_ticked_id_transient ), 'Account ticket transient should be deleted on successful provisioning.' );
			// Ensure settings were set correctly.
			$settings = $analytics->get_settings()->get();

			$this->assertEquals( $_GET['accountId'], $settings['accountID'], 'Account ID should be set from GET parameter.' );
			$this->assertEquals( $admin_id, $settings['ownerID'], 'Owner ID should be set to admin user ID.' );
		}
	}

	public function data_handle_provisioning_callback_show_progress() {
		return array(
			array(
				'with show_progress provided' => array(
					'providedValue' => '1',
					'expectedValue' => 'true',
				),
			),
			array(
				'with show_progress not provided' => array(
					'expectedValue' => null,
				),
			),
		);
	}

	public function test_handle_provisioning_callback__success_with_feature_discovery_setup() {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		// Intercept Google API requests to avoid failures.
		FakeHttp::fake_google_http_handler(
			$analytics->get_client()
		);

		set_transient( $account_ticked_id_transient, $_GET['accountTicketId'] );
		$_GET['accountId']               = '12345678';
		$_GET['feature_discovery_setup'] = 'analytics';

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to the Key Metrics Setup screen' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'page'                  => 'googlesitekit-key-metrics-setup',
						'featureDiscoverySetup' => 'analytics',
					),
					admin_url( 'admin.php' )
				),
				$redirect->get_location(),
				'Should redirect to the Key Metrics Setup screen, keeping the featureDiscoverySetup query arg.'
			);
		} finally {
			unset( $_GET['feature_discovery_setup'] );
		}
	}

	public function test_handle_provisioning_callback__error_redirect_with_feature_discovery_setup() {
		$test_variables = $this->set_up_handle_provisioning_callback_test();
		$method         = $test_variables['method'];
		$analytics      = $test_variables['analytics'];
		$dashboard_url  = $test_variables['dashboard_url'];

		$_GET['feature_discovery_setup'] = 'analytics';

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to Analytics setup screen with "account_ticket_id_mismatch" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'slug'                     => 'analytics-4',
						'reAuth'                   => 'true',
						'accountCreationErrorCode' => 'account_ticket_id_mismatch',
						'featureDiscoverySetup'    => 'analytics',
					),
					$dashboard_url
				),
				$redirect->get_location(),
				'Should redirect to Analytics setup screen, keeping the featureDiscoverySetup query arg.'
			);
		} finally {
			unset( $_GET['feature_discovery_setup'] );
		}
	}

	/**
	 * @dataProvider data_handle_provisioning_callback_error_redirect_show_progress
	 */
	public function test_handle_provisioning_callback__account_ticket_id_mismatch_with_show_progress( $params ) {
		$test_variables = $this->set_up_handle_provisioning_callback_test();
		$method         = $test_variables['method'];
		$analytics      = $test_variables['analytics'];
		$dashboard_url  = $test_variables['dashboard_url'];

		if ( isset( $params['providedValue'] ) ) {
			$_GET['show_progress'] = $params['providedValue'];
		}

		$expected_args = array(
			'slug'                     => 'analytics-4',
			'reAuth'                   => 'true',
			'accountCreationErrorCode' => 'account_ticket_id_mismatch',
		);
		if ( null !== $params['expectedValue'] ) {
			$expected_args['showProgress'] = $params['expectedValue'];
		}

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to Analytics setup screen with "account_ticket_id_mismatch" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg( $expected_args, $dashboard_url ),
				$redirect->get_location(),
				'Should redirect to Analytics setup screen with the account creation error code.'
			);
		}
	}

	/**
	 * @dataProvider data_handle_provisioning_callback_error_redirect_show_progress
	 */
	public function test_handle_provisioning_callback__user_cancel_with_show_progress( $params ) {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$dashboard_url               = $test_variables['dashboard_url'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		set_transient( $account_ticked_id_transient, $_GET['accountTicketId'] );
		$_GET['error'] = 'user_cancel';

		if ( isset( $params['providedValue'] ) ) {
			$_GET['show_progress'] = $params['providedValue'];
		}

		$expected_args = array(
			'slug'                     => 'analytics-4',
			'reAuth'                   => 'true',
			'accountCreationErrorCode' => 'user_cancel',
		);
		if ( null !== $params['expectedValue'] ) {
			$expected_args['showProgress'] = $params['expectedValue'];
		}

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to Analytics setup screen with "user_cancel" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg( $expected_args, $dashboard_url ),
				$redirect->get_location(),
				'Should redirect to Analytics setup screen with the account creation error code.'
			);
			// Ensure transient was not deleted by the method when there is an error.
			$this->assertEquals( $_GET['accountTicketId'], get_transient( $account_ticked_id_transient ), 'Account ticket transient should not be deleted when user cancels.' );
		}
		unset( $_GET['error'] );
	}

	/**
	 * @dataProvider data_handle_provisioning_callback_error_redirect_show_progress
	 */
	public function test_handle_provisioning_callback__callback_missing_parameter_with_show_progress( $params ) {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$dashboard_url               = $test_variables['dashboard_url'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		// Missing accountId triggers the `callback_missing_parameter` redirect.
		set_transient( $account_ticked_id_transient, $_GET['accountTicketId'] );

		if ( isset( $params['providedValue'] ) ) {
			$_GET['show_progress'] = $params['providedValue'];
		}

		$expected_args = array(
			'slug'                     => 'analytics-4',
			'reAuth'                   => 'true',
			'accountCreationErrorCode' => 'callback_missing_parameter',
		);
		if ( null !== $params['expectedValue'] ) {
			$expected_args['showProgress'] = $params['expectedValue'];
		}

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to Analytics setup screen with "callback_missing_parameter" error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg( $expected_args, $dashboard_url ),
				$redirect->get_location(),
				'Should redirect to Analytics setup screen with the account creation error code.'
			);
		}
	}

	/**
	 * @dataProvider data_handle_provisioning_callback_connected_error_redirect
	 */
	public function test_handle_provisioning_callback__error_redirect_to_settings_when_connected( $params ) {
		$test_variables              = $this->set_up_handle_provisioning_callback_test();
		$method                      = $test_variables['method'];
		$analytics                   = $test_variables['analytics'];
		$context                     = $test_variables['context'];
		$account_ticked_id_transient = $test_variables['account_ticked_id_transient'];

		$this->connect_analytics_module( $analytics );

		$settings_url = $context->admin_url( 'settings' );

		if ( ! empty( $params['set_transient'] ) ) {
			set_transient( $account_ticked_id_transient, $_GET['accountTicketId'] );
		}

		if ( ! empty( $params['error'] ) ) {
			$_GET['error'] = $params['error'];
		}

		try {
			$method->invokeArgs( $analytics, array() );
			$this->fail( 'Expected redirect to Analytics settings edit screen with error' );
		} catch ( RedirectException $redirect ) {
			$this->assertEquals(
				add_query_arg(
					array(
						'accountCreationErrorCode' => $params['error_code'],
					),
					$settings_url
				) . '#connected-services/analytics-4/edit',
				$redirect->get_location(),
				'Should redirect to Analytics settings edit screen with the account creation error code.'
			);
		}

		if ( ! empty( $params['error'] ) ) {
			unset( $_GET['error'] );
		}
	}

	public function data_handle_provisioning_callback_connected_error_redirect() {
		return array(
			'account_ticket_id_mismatch' => array(
				array(
					'error_code'    => 'account_ticket_id_mismatch',
					'set_transient' => false,
				),
			),
			'user_cancel'                => array(
				array(
					'error_code'    => 'user_cancel',
					'set_transient' => true,
					'error'         => 'user_cancel',
				),
			),
			'callback_missing_parameter' => array(
				array(
					'error_code'    => 'callback_missing_parameter',
					'set_transient' => true,
				),
			),
		);
	}

	public function data_handle_provisioning_callback_error_redirect_show_progress() {
		return array(
			'with show_progress provided'     => array(
				array(
					'providedValue' => '1',
					'expectedValue' => 'true',
				),
			),
			'with show_progress not provided' => array(
				array(
					'expectedValue' => null,
				),
			),
		);
	}

	public function test_provision_property_webdatastream() {
		$account_id              = '12345678';
		$property_id             = '1001';
		$webdatastream_id        = '2001';
		$measurement_id          = 'G-1A2BCD345E';
		$google_tag_account_id   = '123';
		$google_tag_container_id = '456';
		$tag_ids                 = array( 'GT-123', 'G-456' );

		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => $account_id,
				'propertyID'      => '',
				'webDataStreamID' => '',
				'measurementID'   => '',
			)
		);

		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) use ( $property_id, $webdatastream_id, $measurement_id, $google_tag_account_id, $google_tag_container_id, $tag_ids ) {
				$url = parse_url( $request->getUri() );

				if ( ! in_array( $url['host'], array( 'analyticsadmin.googleapis.com', 'tagmanager.googleapis.com' ), true ) ) {
					return new FulfilledPromise( new Response( 200 ) );
				}

				switch ( $url['path'] ) {
					case '/v1beta/properties':
						return new FulfilledPromise(
							new Response(
								200,
								array(),
								json_encode(
									array(
										'name' => "properties/{$property_id}",
									)
								)
							)
						);
					case "/v1beta/properties/{$property_id}/dataStreams":
						$data = new GoogleAnalyticsAdminV1betaDataStreamWebStreamData();
						$data->setMeasurementId( $measurement_id );
						$datastream = new GoogleAnalyticsAdminV1betaDataStream();
						$datastream->setName( "properties/{$property_id}/dataStreams/{$webdatastream_id}" );
						$datastream->setType( 'WEB_DATA_STREAM' );
						$datastream->setWebStreamData( $data );

						return new FulfilledPromise(
							new Response(
								200,
								array(),
								json_encode( $datastream->toSimpleObject() )
							)
						);
					case '/tagmanager/v2/accounts/containers:lookup':
						$data = new Container();
						$data->setAccountId( $google_tag_account_id );
						$data->setContainerId( $google_tag_container_id );
						$data->setTagIds( $tag_ids );
						return new FulfilledPromise(
							new Response(
								200,
								array(),
								json_encode(
									$data->toSimpleObject()
								)
							)
						);

					default:
						return new FulfilledPromise( new Response( 200 ) );
				}
			}
		);

		$this->analytics->register();
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->authentication->get_oauth_client()->get_required_scopes()
		);

		$this->assertEqualSetsWithIndex(
			array(
				'accountID'                            => $account_id,
				'propertyID'                           => '',
				'webDataStreamID'                      => '',
				'measurementID'                        => '',
				'ownerID'                              => 0,
				'adsConversionID'                      => '',
				'trackingDisabled'                     => array( 'loggedinUsers' ),
				'useSnippet'                           => true,
				'googleTagID'                          => '',
				'googleTagAccountID'                   => '',
				'googleTagContainerID'                 => '',
				'googleTagContainerDestinationIDs'     => null,
				'googleTagLastSyncedAtMs'              => 0,
				'availableCustomDimensions'            => null,
				'propertyCreateTime'                   => 0,
				'adSenseLinked'                        => false,
				'adSenseLinkedLastSyncedAt'            => 0,
				'adsLinked'                            => false,
				'adsLinkedLastSyncedAt'                => 0,
				'detectedEvents'                       => array(),
				'lostConversionEventsLastUpdateAt'     => 0,
				'newConversionEventsLastUpdateAt'      => 0,
				'freshDataIncludesWooCommerceProducts' => true,
				'measurementProtocolSecretID'          => '',
			),
			$options->get( Settings::OPTION ),
			'Analytics settings should be initialized with account ID and default values before property provisioning.'
		);

		$method = $this->get_accessible_method( Analytics_4::class, 'provision_property_webdatastream' );
		$method->invoke( $this->analytics, $account_id, new Analytics_4\Account_Ticket() );

		$this->assertEqualSetsWithIndex(
			array(
				'accountID'                            => $account_id,
				'propertyID'                           => $property_id,
				'webDataStreamID'                      => $webdatastream_id,
				'measurementID'                        => $measurement_id,
				'ownerID'                              => 0,
				'adsConversionID'                      => '',
				'trackingDisabled'                     => array( 'loggedinUsers' ),
				'useSnippet'                           => true,
				'googleTagID'                          => 'GT-123',
				'googleTagAccountID'                   => $google_tag_account_id,
				'googleTagContainerID'                 => $google_tag_container_id,
				'googleTagContainerDestinationIDs'     => null,
				'googleTagLastSyncedAtMs'              => 0,
				'availableCustomDimensions'            => null,
				'propertyCreateTime'                   => 0,
				'adSenseLinked'                        => false,
				'adSenseLinkedLastSyncedAt'            => 0,
				'adsLinked'                            => false,
				'adsLinkedLastSyncedAt'                => 0,
				'detectedEvents'                       => array(),
				'lostConversionEventsLastUpdateAt'     => 0,
				'newConversionEventsLastUpdateAt'      => 0,
				'freshDataIncludesWooCommerceProducts' => true,
				'measurementProtocolSecretID'          => '',
			),
			$options->get( Settings::OPTION ),
			'Analytics settings should be updated with property, web data stream, and measurement IDs after successful provisioning.'
		);
	}

	public function test_provision_property_webdatastream__with_failing_container_lookup() {
		$account_id       = '12345678';
		$property_id      = '1001';
		$webdatastream_id = '2001';
		$measurement_id   = 'G-1A2BCD345E';

		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => $account_id,
				'propertyID'      => '',
				'webDataStreamID' => '',
				'measurementID'   => '',
			)
		);

		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) use ( $property_id, $webdatastream_id, $measurement_id ) {
				$url = parse_url( $request->getUri() );

				if ( ! in_array( $url['host'], array( 'analyticsadmin.googleapis.com', 'tagmanager.googleapis.com' ), true ) ) {
					return new FulfilledPromise( new Response( 200 ) );
				}

				switch ( $url['path'] ) {
					case '/v1beta/properties':
						return new FulfilledPromise(
							new Response(
								200,
								array(),
								json_encode(
									array(
										'name' => "properties/{$property_id}",
									)
								)
							)
						);
					case "/v1beta/properties/{$property_id}/dataStreams":
						$data = new GoogleAnalyticsAdminV1betaDataStreamWebStreamData();
						$data->setMeasurementId( $measurement_id );
						$datastream = new GoogleAnalyticsAdminV1betaDataStream();
						$datastream->setName( "properties/{$property_id}/dataStreams/{$webdatastream_id}" );
						$datastream->setType( 'WEB_DATA_STREAM' );
						$datastream->setWebStreamData( $data );

						return new FulfilledPromise(
							new Response(
								200,
								array(),
								json_encode( $datastream->toSimpleObject() )
							)
						);
					case '/tagmanager/v2/accounts/containers:lookup':
						return new FulfilledPromise(
							new Response(
								403,
								array(),
								json_encode(
									array(
										'error' => array(
											'code'    => 403,
											'message' => 'Request had insufficient authentication scopes.',
											'errors'  => array(
												array(
													'message' => 'Insufficient Permission',
													'domain'  => 'global',
													'reason'  => 'insufficientPermissions',
												),
											),
											'status'  => 'PERMISSION_DENIED',
											'details' => array(
												array(
													'@type'    => 'type.googleapis.com/google.rpc.ErrorInfo',
													'reason'   => 'ACCESS_TOKEN_SCOPE_INSUFFICIENT',
													'domain'   => 'googleapis.com',
													'metadata' => array(
														'method'  => 'container_tag.apiary_v2.TagManagerServiceV2.LookupContainer',
														'service' => 'tagmanager.googleapis.com',
													),
												),
											),
										),
									)
								)
							)
						);

					default:
						return new FulfilledPromise( new Response( 200 ) );
				}
			}
		);

		$this->analytics->register();
		// Here we're providing all the required scopes which is necessary to make sure
		// the Google API request is made now, for the purpose of testing an error.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->authentication->get_oauth_client()->get_required_scopes()
		);

		$this->assertEqualSetsWithIndex(
			array(
				'accountID'                            => $account_id,
				'propertyID'                           => '',
				'webDataStreamID'                      => '',
				'measurementID'                        => '',
				'ownerID'                              => 0,
				'adsConversionID'                      => '',
				'trackingDisabled'                     => array( 'loggedinUsers' ),
				'useSnippet'                           => true,
				'googleTagID'                          => '',
				'googleTagAccountID'                   => '',
				'googleTagContainerID'                 => '',
				'googleTagContainerDestinationIDs'     => null,
				'googleTagLastSyncedAtMs'              => 0,
				'availableCustomDimensions'            => null,
				'propertyCreateTime'                   => 0,
				'adSenseLinked'                        => false,
				'adSenseLinkedLastSyncedAt'            => 0,
				'adsLinked'                            => false,
				'adsLinkedLastSyncedAt'                => 0,
				'detectedEvents'                       => array(),
				'lostConversionEventsLastUpdateAt'     => 0,
				'newConversionEventsLastUpdateAt'      => 0,
				'freshDataIncludesWooCommerceProducts' => true,
				'measurementProtocolSecretID'          => '',
			),
			$options->get( Settings::OPTION ),
			'Analytics settings should be initialized with account ID and default values before property provisioning with failing container lookup.'
		);

		$method = $this->get_accessible_method( Analytics_4::class, 'provision_property_webdatastream' );
		$method->invoke( $this->analytics, $account_id, new Analytics_4\Account_Ticket() );

		$this->assertArrayIntersection(
			array(
				'googleTagID'             => '',
				'googleTagAccountID'      => '',
				'googleTagContainerID'    => '',
				'googleTagLastSyncedAtMs' => 0,
			),
			$options->get( Settings::OPTION ),
			'Google Tag settings should remain empty when container lookup fails.'
		);
	}

	public function test_provision_property_webdatastream__with_enhancedMeasurement_streamEnabled() {
		$account_id       = '12345678';
		$property_id      = '1001';
		$webdatastream_id = '2001';
		$measurement_id   = 'G-1A2BCD345E';

		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => $account_id,
				'propertyID'      => '',
				'webDataStreamID' => '',
				'measurementID'   => '',
			)
		);

		// TODO: Rework this giant handler into one composed of per-request handlers.
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) use ( $property_id, $webdatastream_id, $measurement_id ) {
				$url    = parse_url( $request->getUri() );
				$params = json_decode( (string) $request->getBody(), true );

				$this->request_handler_calls[] = array(
					'url'    => $url,
					'params' => $params,
				);

				if ( 'analyticsadmin.googleapis.com' !== $url['host'] ) {
					return new FulfilledPromise( new Response( 403 ) ); // Includes container lookup.
				}

				switch ( $url['path'] ) {
					case '/v1beta/properties':
						$property = new GoogleAnalyticsAdminV1betaProperty();
						$property->setCreateTime( '2022-09-09T09:18:05.968Z' );
						$property->setName( "properties/{$property_id}" );

						return new FulfilledPromise(
							new Response(
								200,
								array(),
								json_encode(
									$property
								)
							)
						);
					case "/v1beta/properties/{$property_id}/dataStreams":
						$data = new GoogleAnalyticsAdminV1betaDataStreamWebStreamData();
						$data->setMeasurementId( $measurement_id );
						$datastream = new GoogleAnalyticsAdminV1betaDataStream();
						$datastream->setName( "properties/{$property_id}/dataStreams/{$webdatastream_id}" );
						$datastream->setType( 'WEB_DATA_STREAM' );
						$datastream->setWebStreamData( $data );

						return new FulfilledPromise(
							new Response(
								200,
								array(),
								json_encode( $datastream->toSimpleObject() )
							)
						);
					case "/v1alpha/properties/{$property_id}/dataStreams/$webdatastream_id/enhancedMeasurementSettings":
						$body = json_decode( $request->getBody(), true );
						$data = new GoogleAnalyticsAdminV1alphaEnhancedMeasurementSettings( $body );

						return new FulfilledPromise(
							new Response(
								200,
								array(),
								json_encode( $data->toSimpleObject() )
							)
						);

					default:
						return new FulfilledPromise( new Response( 200 ) );
				}
			}
		);

		$this->analytics->register();
		$this->authentication->get_oauth_client()->set_granted_scopes(
			array_merge(
				$this->authentication->get_oauth_client()->get_required_scopes(),
				array( Analytics_4::EDIT_SCOPE )
			)
		);

		$this->assertEqualSetsWithIndex(
			array(
				'accountID'                            => $account_id,
				'propertyID'                           => '',
				'webDataStreamID'                      => '',
				'measurementID'                        => '',
				'ownerID'                              => 0,
				'adsConversionID'                      => '',
				'trackingDisabled'                     => array( 'loggedinUsers' ),
				'useSnippet'                           => true,
				'googleTagID'                          => '',
				'googleTagAccountID'                   => '',
				'googleTagContainerID'                 => '',
				'googleTagContainerDestinationIDs'     => null,
				'googleTagLastSyncedAtMs'              => 0,
				'availableCustomDimensions'            => null,
				'propertyCreateTime'                   => 0,
				'adSenseLinked'                        => false,
				'adSenseLinkedLastSyncedAt'            => 0,
				'adsLinked'                            => false,
				'adsLinkedLastSyncedAt'                => 0,
				'detectedEvents'                       => array(),
				'lostConversionEventsLastUpdateAt'     => 0,
				'newConversionEventsLastUpdateAt'      => 0,
				'freshDataIncludesWooCommerceProducts' => true,
				'measurementProtocolSecretID'          => '',
			),
			$options->get( Settings::OPTION ),
			'Analytics settings should be initialized with account ID and default values before property provisioning.'
		);

		$account_ticket = new Analytics_4\Account_Ticket();
		$account_ticket->set_enhanced_measurement_stream_enabled( true );

		$method = $this->get_accessible_method( Analytics_4::class, 'provision_property_webdatastream' );
		$method->invoke( $this->analytics, $account_id, $account_ticket );

		$this->assertEqualSetsWithIndex(
			array(
				'accountID'                            => $account_id,
				'propertyID'                           => $property_id,
				'webDataStreamID'                      => $webdatastream_id,
				'measurementID'                        => $measurement_id,
				'ownerID'                              => 0,
				'adsConversionID'                      => '',
				'trackingDisabled'                     => array( 'loggedinUsers' ),
				'useSnippet'                           => true,
				'googleTagID'                          => '',
				'googleTagAccountID'                   => '',
				'googleTagContainerID'                 => '',
				'googleTagContainerDestinationIDs'     => null,
				'googleTagLastSyncedAtMs'              => 0,
				'availableCustomDimensions'            => null,
				'propertyCreateTime'                   => Synchronize_Property::convert_time_to_unix_ms( '2022-09-09T09:18:05.968Z' ),
				'adSenseLinked'                        => false,
				'adSenseLinkedLastSyncedAt'            => 0,
				'adsLinked'                            => false,
				'adsLinkedLastSyncedAt'                => 0,
				'detectedEvents'                       => array(),
				'lostConversionEventsLastUpdateAt'     => 0,
				'newConversionEventsLastUpdateAt'      => 0,
				'freshDataIncludesWooCommerceProducts' => true,
				'measurementProtocolSecretID'          => '',
			),
			$options->get( Settings::OPTION ),
			'Analytics settings should be updated with property, web data stream, and measurement IDs after successful provisioning.'
		);

		// Reduce the handler calls to only those for enhanced measurement settings.
		$enhanced_measurement_settings_requests = array_filter(
			$this->request_handler_calls,
			function ( $call ) {
				return false !== strpos( $call['url']['path'], 'enhancedMeasurementSettings' );
			}
		);

		// Ensure the enhanced measurement settings request was made.
		$this->assertCount( 1, $enhanced_measurement_settings_requests, 'Should make exactly one enhanced measurement settings request.' );
		list( $request ) = array_values( $enhanced_measurement_settings_requests );
		$this->assertArrayIntersection(
			array( 'streamEnabled' => true ),
			$request['params'],
			'Enhanced measurement settings request should include streamEnabled parameter.'
		);
	}

	public function data_create_account_ticket_required_parameters() {
		return array(
			'displayName'    => array( 'displayName' ),
			'regionCode'     => array( 'regionCode' ),
			'propertyName'   => array( 'propertyName' ),
			'dataStreamName' => array( 'dataStreamName' ),
			'timezone'       => array( 'timezone' ),
		);
	}

	/**
	 * @dataProvider data_create_account_ticket_required_parameters
	 */
	public function test_create_account_ticket__required_parameters( $required_param ) {
		$provision_account_ticket_request = null;
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) use ( &$provision_account_ticket_request ) {
				$url = parse_url( $request->getUri() );

				if (
					'sitekit.withgoogle.com' === $url['host']
					&& '/v1beta/accounts:provisionAccountTicket' === $url['path']
				) {
					$provision_account_ticket_request = $request;
				}

				return new FulfilledPromise( new Response( 200 ) );
			}
		);

		$this->analytics->register();
		// Grant required scopes.
		$this->grant_scope( Analytics_4::EDIT_SCOPE );

		$data = array(
			'displayName'    => 'test account name',
			'regionCode'     => 'US',
			'propertyName'   => 'test property name',
			'dataStreamName' => 'test stream name',
			'timezone'       => 'UTC',
		);
		// Remove the required parameter under test.
		unset( $data[ $required_param ] );

		$response = $this->analytics->set_data( 'create-account-ticket', $data );

		$this->assertWPError( $response, 'Should return error when required parameter is missing.' );
		$this->assertEquals( 'missing_required_param', $response->get_error_code(), 'Error code should be missing_required_param for empty required parameter.' );
		$this->assertEquals( "Request parameter is empty: $required_param.", $response->get_error_message(), 'Error message should indicate which parameter is empty.' );
		// Ensure transient is not set in the event of a failure.
		$this->assertFalse( get_transient( Analytics_4::PROVISION_ACCOUNT_TICKET_ID . '::' . $this->user->ID ), 'Account ticket transient should not be set when request fails.' );
		// Ensure remote request was not made.
		$this->assertNull( $provision_account_ticket_request, 'Remote request should not be made when required parameter is missing.' );
	}

	public function test_create_account_ticket() {
		$account_ticket_id     = 'test-account-ticket-id';
		$account_display_name  = 'test account name';
		$region_code           = 'US';
		$property_display_name = 'test property name';
		$stream_display_name   = 'test stream name';
		$timezone              = 'UTC';

		$provision_account_ticket_request = null;
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) use ( &$provision_account_ticket_request, $account_ticket_id ) {
				$url = parse_url( $request->getUri() );

				if ( 'sitekit.withgoogle.com' !== $url['host'] ) {
					return new FulfilledPromise( new Response( 200 ) );
				}

				switch ( $url['path'] ) {
					case '/v1beta/accounts:provisionAccountTicket':
						$provision_account_ticket_request = $request;

						$response = new GoogleAnalyticsAdminV1betaProvisionAccountTicketResponse();
						$response->setAccountTicketId( $account_ticket_id );

						return new FulfilledPromise( new Response( 200, array(), json_encode( $response ) ) );

					default:
						throw new Exception( 'Not implemented' );
				}
			}
		);

		$this->analytics->register();
		$data = array(
			'displayName'                      => $account_display_name,
			'regionCode'                       => $region_code,
			'propertyName'                     => $property_display_name,
			'dataStreamName'                   => $stream_display_name,
			'timezone'                         => $timezone,
			'enhancedMeasurementStreamEnabled' => true,
		);

		$response = $this->analytics->set_data( 'create-account-ticket', $data );
		// Assert that the Analytics edit scope is required.
		$this->assertWPError( $response, 'Should return error when required parameter is missing.' );
		$this->assertEquals( 'missing_required_scopes', $response->get_error_code(), 'Error code should be missing_required_scopes when Analytics edit scope is not granted.' );
		$this->grant_scope( Analytics_4::EDIT_SCOPE );

		$response = $this->analytics->set_data( 'create-account-ticket', $data );

		// Assert request was made with expected arguments.
		$this->assertNotWPError( $response, 'Account ticket creation should succeed when all required parameters are provided.' );
		$account_ticket_request = new Analytics_4\GoogleAnalyticsAdmin\Proxy_GoogleAnalyticsAdminProvisionAccountTicketRequest(
			json_decode( $provision_account_ticket_request->getBody()->getContents(), true ) // must be array to hydrate model.
		);
		$this->assertEquals( $account_display_name, $account_ticket_request->getAccount()->getDisplayName(), 'Account display name should match the provided value.' );
		$this->assertEquals( $region_code, $account_ticket_request->getAccount()->getRegionCode(), 'Account region code should match the provided value.' );
		$redirect_uri = add_query_arg(
			'nonce',
			wp_create_nonce( Analytics_4::PROVISION_ACCOUNT_TICKET_NONCE_ACTION ),
			$this->authentication->get_google_proxy()->get_site_fields()['analytics_redirect_uri']
		);
		$this->assertEquals( $redirect_uri, $account_ticket_request->getRedirectUri(), 'Redirect URI should match the analytics redirect URI from site fields plus the nonce.' );

		// Assert transient is set with params.
		$account_ticket_params = get_transient( Analytics_4::PROVISION_ACCOUNT_TICKET_ID . '::' . $this->user->ID );
		$this->assertEquals( $account_ticket_id, $account_ticket_params['id'], 'Account ticket ID should be stored in transient.' );
		$this->assertEquals( $property_display_name, $account_ticket_params['property_name'], 'Property display name should be stored in transient.' );
		$this->assertEquals( $stream_display_name, $account_ticket_params['data_stream_name'], 'Stream display name should be stored in transient.' );
		$this->assertEquals( $timezone, $account_ticket_params['timezone'], 'Timezone should be stored in transient.' );
		$this->assertEquals( true, $account_ticket_params['enhanced_measurement_stream_enabled'], 'Enhanced measurement stream enabled should be stored in transient.' );
	}

	/**
	 * @dataProvider data_create_account_ticket_show_progress
	 */
	public function test_create_account_ticket__with_show_progress( $params ) {
		$account_ticket_id     = 'test-account-ticket-id';
		$account_display_name  = 'test account name';
		$region_code           = 'US';
		$property_display_name = 'test property name';
		$stream_display_name   = 'test stream name';
		$timezone              = 'UTC';

		$provision_account_ticket_request = null;
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) use ( &$provision_account_ticket_request, $account_ticket_id ) {
				$url = parse_url( $request->getUri() );

				if ( 'sitekit.withgoogle.com' !== $url['host'] ) {
					return new FulfilledPromise( new Response( 200 ) );
				}

				switch ( $url['path'] ) {
					case '/v1beta/accounts:provisionAccountTicket':
						$provision_account_ticket_request = $request;

						$response = new GoogleAnalyticsAdminV1betaProvisionAccountTicketResponse();
						$response->setAccountTicketId( $account_ticket_id );

						return new FulfilledPromise( new Response( 200, array(), json_encode( $response ) ) );

					default:
						throw new Exception( 'Not implemented' );
				}
			}
		);

		$this->analytics->register();
		$data = array(
			'displayName'                      => $account_display_name,
			'regionCode'                       => $region_code,
			'propertyName'                     => $property_display_name,
			'dataStreamName'                   => $stream_display_name,
			'timezone'                         => $timezone,
			'enhancedMeasurementStreamEnabled' => true,
		);

		if ( isset( $params['showProgressProvidedValue'] ) ) {
			$data['showProgress'] = $params['showProgressProvidedValue'];
		}

		if ( isset( $params['featureDiscoverySetupProvidedValue'] ) ) {
			$data['featureDiscoverySetup'] = $params['featureDiscoverySetupProvidedValue'];
		}

		$response = $this->analytics->set_data( 'create-account-ticket', $data );
		// Assert that the Analytics edit scope is required.
		$this->assertWPError( $response, 'Should return error when required parameter is missing.' );
		$this->assertEquals( 'missing_required_scopes', $response->get_error_code(), 'Error code should be missing_required_scopes when Analytics edit scope is not granted.' );
		$this->grant_scope( Analytics_4::EDIT_SCOPE );

		$response = $this->analytics->set_data( 'create-account-ticket', $data );

		// Assert request was made with expected arguments.
		$this->assertNotWPError( $response, 'Account ticket creation should succeed when all required parameters are provided.' );
		$account_ticket_request = new Analytics_4\GoogleAnalyticsAdmin\Proxy_GoogleAnalyticsAdminProvisionAccountTicketRequest(
			json_decode( $provision_account_ticket_request->getBody()->getContents(), true ) // must be array to hydrate model.
		);
		$this->assertEquals( $account_display_name, $account_ticket_request->getAccount()->getDisplayName(), 'Account display name should match the provided value.' );
		$this->assertEquals( $region_code, $account_ticket_request->getAccount()->getRegionCode(), 'Account region code should match the provided value.' );
		$expected_query_args = array(
			'gatoscallback'   => '1',
			'service_version' => 'v3',
			'nonce'           => wp_create_nonce( Analytics_4::PROVISION_ACCOUNT_TICKET_NONCE_ACTION ),
		);

		if ( $params['showProgressExpectedValue'] ) {
			$expected_query_args['show_progress'] = '1';
		}

		if ( ! empty( $params['featureDiscoverySetupExpectedValue'] ) ) {
			$expected_query_args['feature_discovery_setup'] = $params['featureDiscoverySetupExpectedValue'];
		}

		// Compare the query arguments rather than the whole URI, as their order is
		// not significant. `assertEquals` matches associative arrays by key, so
		// the expected order below does not have to match the URI.
		$redirect_uri = $account_ticket_request->getRedirectUri();
		parse_str( wp_parse_url( $redirect_uri, PHP_URL_QUERY ), $actual_query_args );

		$this->assertEquals(
			admin_url( 'index.php' ),
			strtok( $redirect_uri, '?' ),
			'Redirect URI should point at the admin callback URL.'
		);
		$this->assertEquals( $expected_query_args, $actual_query_args, 'Redirect URI should include the nonce, service_version=v3 and optionally show_progress.' );

		// Assert transient is set with params.
		$account_ticket_params = get_transient( Analytics_4::PROVISION_ACCOUNT_TICKET_ID . '::' . $this->user->ID );
		$this->assertEquals( $account_ticket_id, $account_ticket_params['id'], 'Account ticket ID should be stored in transient.' );
		$this->assertEquals( $property_display_name, $account_ticket_params['property_name'], 'Property display name should be stored in transient.' );
		$this->assertEquals( $stream_display_name, $account_ticket_params['data_stream_name'], 'Stream display name should be stored in transient.' );
		$this->assertEquals( $timezone, $account_ticket_params['timezone'], 'Timezone should be stored in transient.' );
		$this->assertEquals( true, $account_ticket_params['enhanced_measurement_stream_enabled'], 'Enhanced measurement stream enabled should be stored in transient.' );
	}

	public function data_create_account_ticket_show_progress() {
		return array(
			array(
				'with showProgress provided as true' => array(
					'showProgressProvidedValue' => true,
					'showProgressExpectedValue' => true,
				),
			),
			array(
				'with showProgress provided as false' => array(
					'showProgressProvidedValue' => false,
					'showProgressExpectedValue' => false,
				),
			),
			// When the value for `showProgress` is not provided, it should default to `false`.
			'with showProgress not provided'      => array(
				array(
					'showProgressExpectedValue' => false,
				),
			),
			'with featureDiscoverySetup provided' => array(
				array(
					'showProgressExpectedValue'          => false,
					'featureDiscoverySetupProvidedValue' => 'analytics',
					'featureDiscoverySetupExpectedValue' => 'analytics',
				),
			),
		);
	}

	public function test_get_scopes() {
		$this->assertEqualSets(
			array(
				'https://www.googleapis.com/auth/analytics.readonly',
			),
			$this->analytics->get_scopes(),
			'Analytics 4 should require analytics.readonly scope.'
		);
	}

	/**
	 * @dataProvider data_scopes
	 */
	public function test_auth_scopes( array $granted_scopes, $is_authenticated, $is_connected, array $expected_scopes ) {
		remove_all_filters( 'googlesitekit_auth_scopes' );

		$this->analytics->register();

		// Configure authentication state.
		if ( $is_authenticated ) {
			$this->authentication->token()->set( array( 'access_token' => 'test-access-token' ) );
		} else {
			$this->authentication->token()->delete();
		}

		// Configure connection state if requested.
		if ( $is_connected ) {
			$this->analytics->get_settings()->merge(
				array(
					'accountID'       => '12345678',
					'propertyID'      => '87654321',
					'webDataStreamID' => '1234567890',
					'measurementID'   => 'A1B2C3D4E5',
				)
			);
		}

		$this->authentication->get_oauth_client()->set_granted_scopes( $granted_scopes );

		$this->assertEqualSets(
			$expected_scopes,
			apply_filters( 'googlesitekit_auth_scopes', array() ),
			'Auth scopes should match expected scopes based on granted scopes, authentication and connection state.'
		);
	}

	public function data_scopes() {
		return array(
			'unauthenticated: analytics + tag manager granted' => array(
				array( Analytics_4::READONLY_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
				false,
				false,
				array( Analytics_4::READONLY_SCOPE, Analytics_4::EDIT_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
			),
			'unauthenticated: analytics granted'         => array(
				array( Analytics_4::READONLY_SCOPE ),
				false,
				false,
				array( Analytics_4::READONLY_SCOPE, Analytics_4::EDIT_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
			),
			'unauthenticated: no scopes granted'         => array(
				array(),
				false,
				false,
				array( Analytics_4::READONLY_SCOPE, Analytics_4::EDIT_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
			),
			'authenticated not connected: analytics + tag manager granted' => array(
				array( Analytics_4::READONLY_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
				true,
				false,
				array( Analytics_4::READONLY_SCOPE, Analytics_4::EDIT_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
			),
			'authenticated not connected: analytics granted' => array(
				array( Analytics_4::READONLY_SCOPE ),
				true,
				false,
				array( Analytics_4::READONLY_SCOPE, Analytics_4::EDIT_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
			),
			'authenticated not connected: no scopes granted' => array(
				array(),
				true,
				false,
				array( Analytics_4::READONLY_SCOPE, Analytics_4::EDIT_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
			),
			'authenticated connected: analytics + tag manager granted (no edit granted)' => array(
				array( Analytics_4::READONLY_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
				true,
				true,
				array( Analytics_4::READONLY_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
			),
			'authenticated connected: analytics granted (no tagmanager)' => array(
				array( Analytics_4::READONLY_SCOPE ),
				true,
				true,
				array( Analytics_4::READONLY_SCOPE ),
			),
			'authenticated connected: no scopes granted' => array(
				array(),
				true,
				true,
				array( Analytics_4::READONLY_SCOPE, 'https://www.googleapis.com/auth/tagmanager.readonly' ),
			),
			'authenticated connected: edit + analytics granted (no tagmanager)' => array(
				array( Analytics_4::READONLY_SCOPE, Analytics_4::EDIT_SCOPE ),
				true,
				true,
				array( Analytics_4::READONLY_SCOPE, Analytics_4::EDIT_SCOPE ),
			),
		);
	}

	public function test_is_connected() {
		$options   = new Options( $this->context );
		$analytics = new Analytics_4( $this->context, $options );

		$this->assertFalse( $analytics->is_connected(), 'Analytics 4 should not be connected when no settings are configured' );

		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => '12345678',
				'propertyID'      => '987654321',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
			)
		);

		$this->assertTrue( $analytics->is_connected(), 'Analytics 4 should be connected when all required settings are configured' );
	}

	public function test_data_available_reset_on_property_change() {
		$this->analytics->register();
		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => '987654321',
			)
		);
		$this->analytics->set_data_available();
		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => '887654321',
			)
		);

		$this->assertFalse( $this->analytics->is_data_available(), 'Data availability should be reset when property ID changes' );
	}

	public function test_data_available_reset_on_measurement_id_change() {
		$this->analytics->register();
		$this->analytics->get_settings()->merge(
			array(
				'measurementID' => 'A1B2C3D4E5',
			)
		);
		$this->analytics->set_data_available( true );
		$this->analytics->get_settings()->merge(
			array(
				'measurementID' => 'F6G7H8I9J0',
			)
		);

		$this->assertFalse( $this->analytics->is_data_available(), 'Data availability should be reset when measurement ID changes' );
	}

	public function test_available_custom_dimensions_reset_on_property_id_change() {
		// Given: Analytics 4 is registered with a specific propertyID.
		$this->analytics->register();
		$this->analytics->get_settings()->register();
		$this->analytics->get_settings()->merge(
			array(
				'availableCustomDimensions' => array( 'googlesitekit_dimension1', 'googlesitekit_dimension2' ),
			)
		);

		// Assert that the availableCustomDimensions are set correctly before the change.
		$initial_settings = $this->analytics->get_settings()->get();
		$this->assertEquals( array( 'googlesitekit_dimension1', 'googlesitekit_dimension2' ), $initial_settings['availableCustomDimensions'], 'Available custom dimensions should be set correctly before property ID change.' );

		// When: The propertyID is changed.
		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => '7654321',
			)
		);

		// Then: The availableCustomDimensions should be reset to null.
		$settings = $this->analytics->get_settings()->get();
		$this->assertNull( $settings['availableCustomDimensions'], 'Available custom dimensions should be reset to null when property ID changes' );
	}

	public function test_google_tag_last_synced_at_ms_reset_on_measurement_id_change() {
		$this->analytics->register();
		$this->analytics->get_settings()->register();
		$this->analytics->get_settings()->merge( array( 'measurementID' => 'G-A1B2C3D4E5' ) );
		$this->analytics->get_settings()->merge(
			array(
				'googleTagContainerDestinationIDs' => array( 'G-A1B2C3D4E5', 'AW-123456789' ),
				'googleTagLastSyncedAtMs'          => 1670123456789,
			)
		);

		$this->analytics->get_settings()->merge(
			array(
				'measurementID'                    => 'G-F6G7H8I9J0',
				'googleTagContainerDestinationIDs' => array( 'G-F6G7H8I9J0' ),
			)
		);

		$settings = $this->analytics->get_settings()->get();
		$this->assertSame( 0, $settings['googleTagLastSyncedAtMs'], 'The Google tag last synced time should be reset when the measurement ID changes.' );
		$this->assertSame( array( 'G-F6G7H8I9J0' ), $settings['googleTagContainerDestinationIDs'], 'Destination IDs saved with the new measurement ID should be kept.' );
	}

	public function test_google_tag_container_destination_ids_reset_when_not_saved_with_new_measurement_id() {
		$this->analytics->register();
		$this->analytics->get_settings()->register();
		$this->analytics->get_settings()->merge( array( 'measurementID' => 'G-A1B2C3D4E5' ) );
		$this->analytics->get_settings()->merge(
			array( 'googleTagContainerDestinationIDs' => array( 'G-A1B2C3D4E5', 'AW-123456789' ) )
		);

		// The client saves `null` when the Google tag lookup fails, which `merge` drops.
		$this->analytics->get_settings()->merge(
			array(
				'measurementID'                    => 'G-F6G7H8I9J0',
				'googleTagContainerDestinationIDs' => null,
			)
		);

		$this->assertNull( $this->analytics->get_settings()->get()['googleTagContainerDestinationIDs'], 'Destination IDs of the previous Google tag should be reset when the measurement ID changes.' );
	}

	public function test_google_tag_container_destination_ids_reset_when_measurement_id_cleared() {
		$this->analytics->register();
		$this->analytics->get_settings()->register();
		$this->analytics->get_settings()->merge(
			array(
				'measurementID'                    => 'G-A1B2C3D4E5',
				'googleTagContainerDestinationIDs' => array( 'G-A1B2C3D4E5', 'AW-123456789' ),
			)
		);

		$this->analytics->get_settings()->merge( array( 'measurementID' => '' ) );

		$this->assertNull( $this->analytics->get_settings()->get()['googleTagContainerDestinationIDs'], 'Destination IDs should be reset when the measurement ID is cleared.' );
	}

	public function test_google_tag_container_destination_ids_reset_when_they_do_not_include_measurement_id() {
		$this->analytics->register();
		$this->analytics->get_settings()->register();
		$this->analytics->get_settings()->merge( array( 'measurementID' => 'G-F6G7H8I9J0' ) );

		// The dashboard sync saves the destinations of the saved Google tag container, which can
		// still be the previous one when the Google tag lookup for the new measurement ID failed.
		$this->analytics->get_settings()->merge(
			array( 'googleTagContainerDestinationIDs' => array( 'G-A1B2C3D4E5', 'AW-123456789' ) )
		);

		$this->assertNull( $this->analytics->get_settings()->get()['googleTagContainerDestinationIDs'], 'Destination IDs that do not include the measurement ID should be reset.' );
	}

	public function test_google_tag_container_destination_ids_kept_when_shared_with_new_measurement_id() {
		$this->analytics->register();
		$this->analytics->get_settings()->register();
		$this->analytics->get_settings()->merge(
			array(
				'measurementID'                    => 'G-A1B2C3D4E5',
				'googleTagContainerDestinationIDs' => array( 'G-A1B2C3D4E5', 'G-F6G7H8I9J0', 'AW-123456789' ),
			)
		);

		// Both web data streams send data to the same Google tag, so its list does not change.
		$this->analytics->get_settings()->merge( array( 'measurementID' => 'G-F6G7H8I9J0' ) );

		$this->assertSame( array( 'G-A1B2C3D4E5', 'G-F6G7H8I9J0', 'AW-123456789' ), $this->analytics->get_settings()->get()['googleTagContainerDestinationIDs'], 'Destination IDs of a Google tag that includes the new measurement ID should be kept.' );
	}

	public function test_google_tag_container_destination_ids_kept_when_measurement_id_unchanged() {
		$this->analytics->register();
		$this->analytics->get_settings()->register();
		$this->analytics->get_settings()->merge(
			array(
				'measurementID'                    => 'G-A1B2C3D4E5',
				'googleTagContainerDestinationIDs' => array( 'G-A1B2C3D4E5', 'AW-123456789' ),
			)
		);

		$this->analytics->get_settings()->merge( array( 'useSnippet' => false ) );

		$this->assertSame( array( 'G-A1B2C3D4E5', 'AW-123456789' ), $this->analytics->get_settings()->get()['googleTagContainerDestinationIDs'], 'Destination IDs should be kept when the measurement ID does not change.' );
	}

	public function test_google_tag_last_synced_at_ms_kept_on_other_settings_change() {
		$this->analytics->register();
		$this->analytics->get_settings()->register();
		$this->analytics->get_settings()->merge( array( 'measurementID' => 'G-A1B2C3D4E5' ) );
		$this->analytics->get_settings()->merge( array( 'googleTagLastSyncedAtMs' => 1670123456789 ) );

		$this->analytics->get_settings()->merge( array( 'useSnippet' => false ) );

		$this->assertSame( 1670123456789, $this->analytics->get_settings()->get()['googleTagLastSyncedAtMs'], 'The Google tag last synced time should be kept when the measurement ID does not change.' );
	}

	public function test_get_web_data_stream_name() {
		$this->assertSame(
			'properties/123456789/dataStreams/987654321',
			Analytics_4::get_web_data_stream_name( '123456789', '987654321' ),
			'The web data stream name should contain the property ID and the web data stream ID.'
		);
	}

	/**
	 * @dataProvider data_web_data_stream_settings_changes
	 *
	 * @param array $settings_change Change to the property, web data stream or measurement ID.
	 */
	public function test_register__clears_measurement_protocol_secret_on_web_data_stream_change( $settings_change ) {
		$this->analytics->register();
		$this->analytics->get_settings()->merge(
			array(
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
				'measurementID'   => 'G-A1B2C3D4E5',
			)
		);
		$secret = new GoogleAnalyticsAdminV1betaMeasurementProtocolSecret();
		$secret->setName( 'properties/123456789/dataStreams/987654321/measurementProtocolSecrets/test-secret-id' );
		$secret->setSecretValue( 'test-secret-value' );
		$this->assertTrue(
			$this->analytics->get_measurement_protocol_secret()->store( $secret, 'adopted' ),
			'The secret should be stored before the web data stream changes.'
		);

		$this->analytics->get_settings()->merge( $settings_change );

		$this->assertOptionNotExists(
			Measurement_Protocol_Settings::OPTION,
			'The stored Measurement Protocol secret should be deleted when the connected web data stream changes.'
		);
		$this->assertSame(
			'',
			$this->analytics->get_settings()->get()['measurementProtocolSecretID'],
			'The `measurementProtocolSecretID` setting should be emptied when the connected web data stream changes.'
		);
		$this->assertSame(
			$settings_change,
			array_intersect_key( $this->analytics->get_settings()->get(), $settings_change ),
			'The changed property, web data stream or measurement ID should be saved after the secret is cleared.'
		);
	}

	public function data_web_data_stream_settings_changes() {
		return array(
			'property ID'        => array( array( 'propertyID' => '111111111' ) ),
			'web data stream ID' => array( array( 'webDataStreamID' => '222222222' ) ),
			'measurement ID'     => array( array( 'measurementID' => 'G-F6G7H8I9J0' ) ),
		);
	}

	public function test_register__keeps_measurement_protocol_secret_on_other_settings_change() {
		$this->analytics->register();
		$this->analytics->get_settings()->merge(
			array(
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
				'measurementID'   => 'G-A1B2C3D4E5',
			)
		);
		$secret = new GoogleAnalyticsAdminV1betaMeasurementProtocolSecret();
		$secret->setName( 'properties/123456789/dataStreams/987654321/measurementProtocolSecrets/test-secret-id' );
		$secret->setSecretValue( 'test-secret-value' );
		$this->assertTrue(
			$this->analytics->get_measurement_protocol_secret()->store( $secret, 'adopted' ),
			'The secret should be stored before other settings change.'
		);

		$this->analytics->get_settings()->merge( array( 'useSnippet' => false ) );

		$this->assertSame(
			'test-secret-value',
			$this->analytics->get_measurement_protocol_secret()->get_api_secret(),
			'The stored Measurement Protocol secret should be kept when other settings change.'
		);
		$this->assertSame(
			'test-secret-id',
			$this->analytics->get_settings()->get()['measurementProtocolSecretID'],
			'The `measurementProtocolSecretID` setting should be kept when other settings change.'
		);
	}

	public function test_get_server_events_guard__with_feature_flag() {
		$this->enable_feature( 'serverSideEvents' );
		remove_all_actions( 'init' );

		$this->analytics->register();

		$this->assertInstanceOf( Server_Events_Guard::class, $this->analytics->get_server_events_guard(), 'The module should create `Server_Events_Guard` with the `serverSideEvents` flag on.' );
		$this->assertTrue( has_action( 'init' ), '`Server_Events_Guard` should hook its store of the tracking exclusions to `init`.' );
	}

	public function test_get_server_events_guard__without_feature_flag() {
		remove_all_actions( 'init' );

		$this->analytics->register();

		$this->assertNull( $this->analytics->get_server_events_guard(), 'The module should create no `Server_Events_Guard` with the `serverSideEvents` flag off.' );
		$this->assertFalse( has_action( 'init' ), 'Nothing should hook to `init` with the `serverSideEvents` flag off.' );
	}

	public function test_get_event_collector__with_feature_flag() {
		$this->enable_feature( 'serverSideEvents' );
		remove_all_actions( 'shutdown' );

		$this->analytics->register();
		$event_collector = $this->analytics->get_event_collector();

		$this->assertInstanceOf( Event_Collector::class, $event_collector, 'The module should create `Event_Collector` with the `serverSideEvents` flag on.' );
		$this->assertSame( PHP_INT_MAX, has_action( 'shutdown', array( $event_collector, 'flush' ) ), '`Event_Collector::flush()` should run on `shutdown` after every other callback.' );
	}

	public function test_get_event_collector__without_feature_flag() {
		remove_all_actions( 'shutdown' );

		$this->analytics->register();

		$this->assertNull( $this->analytics->get_event_collector(), 'The module should create no `Event_Collector` with the `serverSideEvents` flag off.' );
		$this->assertFalse( has_action( 'shutdown' ), 'Nothing should hook to `shutdown` with the `serverSideEvents` flag off.' );
	}

	public function test_get_server_events_providers__with_feature_flag() {
		$this->enable_feature( 'serverSideEvents' );
		remove_all_actions( 'comment_post' );
		remove_all_actions( 'user_register' );

		$this->analytics->register();

		$this->assertInstanceOf( Server_Events_Providers::class, $this->analytics->get_server_events_providers(), 'The module should create `Server_Events_Providers` with the `serverSideEvents` flag on.' );
		$this->assertTrue( has_action( 'comment_post' ), 'The `comments` provider should hook to `comment_post` with the `serverSideEvents` flag on.' );
		$this->assertTrue( has_action( 'user_register' ), 'The `accounts` provider should hook to `user_register` with the `serverSideEvents` flag on.' );
	}

	public function test_get_server_events_providers__without_feature_flag() {
		remove_all_actions( 'comment_post' );
		remove_all_actions( 'user_register' );

		$this->analytics->register();

		$this->assertNull( $this->analytics->get_server_events_providers(), 'The module should create no `Server_Events_Providers` with the `serverSideEvents` flag off.' );
		$this->assertFalse( has_action( 'comment_post' ), 'Nothing should hook to `comment_post` with the `serverSideEvents` flag off.' );
		$this->assertFalse( has_action( 'user_register' ), 'Nothing should hook to `user_register` with the `serverSideEvents` flag off.' );
	}

	public function test_register__schedules_measurement_protocol_secret_sync_on_admin_init__with_feature_flag() {
		$this->enable_feature( 'serverSideEvents' );
		$this->set_up_measurement_protocol_secret_sync();
		remove_all_actions( 'admin_init' );

		$this->analytics->register();
		do_action( 'admin_init' );

		$this->assertEqualsWithDelta(
			time(),
			wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ),
			1,
			'An admin page load should schedule the Measurement Protocol secret check with the `serverSideEvents` flag on.'
		);
	}

	public function test_register__does_not_schedule_measurement_protocol_secret_sync_on_admin_init__without_feature_flag() {
		$this->set_up_measurement_protocol_secret_sync();
		remove_all_actions( 'admin_init' );

		$this->analytics->register();
		do_action( 'admin_init' );

		$this->assertFalse(
			wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ),
			'An admin page load should schedule no Measurement Protocol secret check with the `serverSideEvents` flag off.'
		);
		$this->assertFalse( has_action( Sync_Measurement_Protocol_Secret::CRON_ACTION ), 'Nothing should run the Measurement Protocol secret check with the `serverSideEvents` flag off.' );
	}

	/**
	 * @dataProvider data_web_data_stream_settings_changes
	 *
	 * @param array $settings_change Change to the property, web data stream or measurement ID.
	 */
	public function test_register__reschedules_measurement_protocol_secret_sync_on_web_data_stream_change( $settings_change ) {
		$this->enable_feature( 'serverSideEvents' );
		$this->set_up_measurement_protocol_secret_sync();
		$this->analytics->register();
		wp_schedule_event( time() + DAY_IN_SECONDS, 'daily', Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->analytics->get_settings()->merge( $settings_change );

		$this->assertEqualsWithDelta(
			time(),
			wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ),
			1,
			'A change of the property, web data stream or measurement ID should schedule the Measurement Protocol secret check to run now, not a day later.'
		);
	}

	public function test_register__runs_measurement_protocol_secret_sync_as_owner() {
		$this->enable_feature( 'serverSideEvents' );
		$this->set_up_measurement_protocol_secret_sync();
		$this->analytics->get_settings()->merge( array( 'ownerID' => $this->user->ID ) );
		// The owner has signed in to Site Kit with Google, so the owner can view the authenticated dashboard.
		$this->set_user_access_token( $this->user->ID, 'owner-access-token' );
		$this->authentication->verification()->set( true );
		$this->fake_site_connection();
		add_filter( 'googlesitekit_setup_complete', '__return_true', 100 );
		// WP-Cron runs with no current user.
		$this->user_options->switch_user( 0 );
		$request_user_ids = array();
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function () use ( &$request_user_ids ) {
				$request_user_ids[] = $this->user_options->get_user_id();

				return new FulfilledPromise( new Response( 200, array(), wp_json_encode( new GoogleAnalyticsAdminV1betaListMeasurementProtocolSecretsResponse() ) ) );
			}
		);
		$this->analytics->register();

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertSame(
			array( $this->user->ID ),
			$request_user_ids,
			'The check should switch the user options of the module, which its Google client reads, to the owner.'
		);
	}

	public function test_register__keeps_measurement_protocol_secret_sync_on_other_settings_change() {
		$this->enable_feature( 'serverSideEvents' );
		$this->set_up_measurement_protocol_secret_sync();
		$this->analytics->register();
		$next_run = time() + DAY_IN_SECONDS;
		wp_schedule_event( $next_run, 'daily', Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->analytics->get_settings()->merge( array( 'useSnippet' => false ) );

		$this->assertSame(
			$next_run,
			wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ),
			'A change of another setting should keep the Measurement Protocol secret check a day away.'
		);
	}

	public function test_register__does_not_reschedule_measurement_protocol_secret_sync_on_web_data_stream_change__without_feature_flag() {
		$this->set_up_measurement_protocol_secret_sync();
		$this->analytics->register();

		$this->analytics->get_settings()->merge( array( 'webDataStreamID' => '222222222' ) );

		$this->assertFalse(
			wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ),
			'A change of the web data stream should schedule no Measurement Protocol secret check with the `serverSideEvents` flag off.'
		);
	}

	/**
	 * Connects Analytics and turns conversion tracking on, so that the Measurement Protocol secret check can run.
	 *
	 * @since 1.194.0
	 */
	private function set_up_measurement_protocol_secret_sync() {
		( new Conversion_Tracking_Settings( $this->options ) )->set( array( 'enabled' => true ) );
		$this->connect_analytics_module( $this->analytics );
	}

	public function test_measurement_protocol_secret_value_not_exposed() {
		$this->enable_feature( 'serverSideEvents' );
		$this->analytics->register();
		$this->analytics->get_settings()->merge(
			array(
				'accountID'       => '12345678',
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
				'measurementID'   => 'G-A1B2C3D4E5',
			)
		);
		$secret = new GoogleAnalyticsAdminV1betaMeasurementProtocolSecret();
		$secret->setName( 'properties/123456789/dataStreams/987654321/measurementProtocolSecrets/test-secret-id' );
		$secret->setSecretValue( 'test-secret-value' );
		$this->analytics->get_measurement_protocol_secret()->store( $secret, 'adopted' );

		$this->assertSame(
			'test-secret-value',
			$this->analytics->get_measurement_protocol_secret()->get_api_secret(),
			'The Measurement Protocol secret should be stored for this test.'
		);

		$this->register_modules_rest_routes( new Modules( $this->context, $this->options, $this->user_options, $this->authentication ) );
		$response = rest_get_server()->dispatch( new WP_REST_Request( 'GET', '/' . REST_Routes::REST_ROOT . '/modules/analytics-4/data/settings' ) );

		$this->assertSame( 200, $response->get_status(), 'The `GET:settings` request should succeed.' );
		$this->assertStringNotContainsString(
			'test-secret-value',
			wp_json_encode( $response->get_data() ),
			'The `GET:settings` endpoint should not return the secret value.'
		);
		$this->assertStringNotContainsString(
			'test-secret-value',
			wp_json_encode( $this->analytics->get_inline_data() ),
			'The inline module data should not contain the secret value.'
		);
		$this->assertStringNotContainsString(
			'test-secret-value',
			wp_json_encode( $this->analytics->get_debug_fields() ),
			'The Site Health debug fields should not contain the secret value.'
		);
	}

	public function test_only_googlesitekit_prefixed_dimensions_are_retained() {
		// Given: Analytics 4 is registered with a mixture of valid and invalid custom dimensions.
		$this->analytics->register();
		$this->analytics->get_settings()->register();
		$this->analytics->get_settings()->merge(
			array(
				'availableCustomDimensions' => array(
					'googlesitekit_dimension1',
					'invalid_dimension',
					'googlesitekit_dimension2',
					'another_invalid_dimension',
				),
			)
		);

		// When: The settings are fetched after merging.
		$current_settings = $this->analytics->get_settings()->get();

		// Then: Only the dimensions with the 'googlesitekit_' prefix should be retained.
		$this->assertEquals(
			array( 'googlesitekit_dimension1', 'googlesitekit_dimension2' ),
			$current_settings['availableCustomDimensions'],
			'Only custom dimensions with googlesitekit_ prefix should be retained.'
		);
	}


	public function test_on_activation() {
		$dismissed_items = new Dismissed_Items( $this->user_options );

		$dismissed_items->add( 'key-metrics-connect-ga4-cta-widget' );

		$this->assertEqualSets(
			array(
				'key-metrics-connect-ga4-cta-widget' => 0,
			),
			$dismissed_items->get(),
			'Key Metrics Analytics connection prompt should be dismissed before activation.'
		);

		$this->analytics->on_activation();

		$this->assertEqualSets(
			array(),
			$dismissed_items->get(),
			'Analytics activation should restore the Key Metrics Analytics connection prompt.'
		);
	}

	public function test_on_deactivation() {
		$options = new Options( $this->context );
		$options->set( Settings::OPTION, 'test-value' );
		$is_stored = ( new Measurement_Protocol_Settings( new Encrypted_Options( $options ) ) )->set(
			array(
				'secretValue'     => 'test-secret-value',
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
				'secretID'        => 'test-secret-id',
				'source'          => 'adopted',
			)
		);

		$this->assertTrue( $is_stored, 'The Measurement Protocol secret should be stored before deactivation.' );

		$analytics = new Analytics_4( $this->context, $options );
		$analytics->set_data_available();
		$analytics->on_deactivation();

		$this->assertOptionNotExists( Settings::OPTION, 'Analytics 4 settings option should be removed on deactivation' );
		$this->assertOptionNotExists( Measurement_Protocol_Settings::OPTION, 'The stored Measurement Protocol secret should be removed on deactivation.' );
		$this->assertFalse( $analytics->is_data_available(), 'Data availability should be reset on deactivation' );
	}

	public function test_on_deactivation__clears_measurement_protocol_secret_sync() {
		wp_schedule_event( time(), 'daily', Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->analytics->on_deactivation();

		$this->assertFalse( wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ), 'Deactivating Analytics should clear the daily check of the Measurement Protocol secret.' );
	}

	public function test_get_datapoints() {
		$this->assertEqualSets(
			array(
				'account-summaries',
				'accounts',
				'ads-links',
				'adsense-links',
				'batch-report',
				'container-lookup',
				'container-destinations',
				'google-tag-settings',
				'key-events',
				'create-property',
				'create-webdatastream',
				'properties',
				'property',
				'has-property-access',
				'report',
				'webdatastreams',
				'webdatastreams-batch',
				'create-account-ticket',
				'enhanced-measurement-settings',
				'custom-dimensions',
				'create-custom-dimension',
				'set-is-web-data-stream-unavailable',
				'sync-custom-dimensions',
				'custom-dimension-data-available',
				'set-google-tag-id-mismatch',
				'audience-settings',
				'create-audience',
				'save-audience-settings',
				'save-resource-data-availability-date',
				'sync-audiences',
				'site-goals-settings',
				'save-site-goals-settings',
				'remove-site-goals-widget',
				'advanced-data-breakdowns-settings',
				'save-advanced-data-breakdowns-settings',
				'form-metadata',
				'benchmarking-data',
				'plain-permalink-top-posts',
			),
			$this->analytics->get_datapoints(),
			'Analytics 4 module should expose the expected datapoints'
		);
	}

	public function test_get_datapoints__typicalTraffic() {
		$this->enable_feature( 'typicalTraffic' );

		$this->assertContains(
			'benchmarking-insight',
			$this->analytics->get_datapoints(),
			'Analytics 4 module should expose the benchmarking insight datapoint with the `typicalTraffic` feature flag enabled'
		);
		$this->assertContains(
			'benchmarking-data',
			$this->analytics->get_datapoints(),
			'Analytics 4 module should still expose the benchmarking data datapoint with the `typicalTraffic` feature flag enabled'
		);

		$create_datapoint = $this->analytics->get_datapoint_definition( 'POST:benchmarking-insight' );
		$get_datapoint    = $this->analytics->get_datapoint_definition( 'GET:benchmarking-insight' );

		$this->assertInstanceOf( Create_Benchmarking_Insight::class, $create_datapoint, 'The POST datapoint should ask the service for a benchmarking insight' );
		$this->assertInstanceOf( Get_AI_Insight_Operation::class, $get_datapoint, 'The GET datapoint should read the operation that generates the benchmarking insight' );
		$this->assertTrue( $create_datapoint->is_shareable(), 'The POST datapoint should be shareable, so a view-only user can ask for the insight' );
		$this->assertTrue( $get_datapoint->is_shareable(), 'The GET datapoint should be shareable, so a view-only user can read the insight' );
	}

	public function test_get_datapoints__typicalTraffic_disabled() {
		$this->assertNotContains(
			'benchmarking-insight',
			$this->analytics->get_datapoints(),
			'Analytics 4 module should not expose the benchmarking insight datapoint with the `typicalTraffic` feature flag disabled'
		);
	}

	public function test_get_datapoints__serverSideEvents() {
		$this->enable_feature( 'serverSideEvents' );

		$this->assertContains(
			'acknowledge-user-data-collection',
			$this->analytics->get_datapoints(),
			'Analytics 4 module should expose the user data collection acknowledgement datapoint with the `serverSideEvents` feature flag enabled.'
		);
		$this->assertContains(
			'create-measurement-protocol-secret',
			$this->analytics->get_datapoints(),
			'Analytics 4 module should expose the Measurement Protocol secret datapoint with the `serverSideEvents` feature flag enabled.'
		);
	}

	public function test_get_datapoints__serverSideEvents_disabled() {
		$this->assertNotContains(
			'acknowledge-user-data-collection',
			$this->analytics->get_datapoints(),
			'Analytics 4 module should not expose the user data collection acknowledgement datapoint with the `serverSideEvents` feature flag disabled.'
		);
		$this->assertNotContains(
			'create-measurement-protocol-secret',
			$this->analytics->get_datapoints(),
			'Analytics 4 module should not expose the Measurement Protocol secret datapoint with the `serverSideEvents` feature flag disabled.'
		);
	}

	public function test_get_datapoints__conversionReporting() {
		$this->assertEqualSets(
			array(
				'account-summaries',
				'accounts',
				'ads-links',
				'adsense-links',
				'batch-report',
				'container-lookup',
				'container-destinations',
				'google-tag-settings',
				'key-events',
				'create-property',
				'create-webdatastream',
				'properties',
				'property',
				'has-property-access',
				'report',
				'webdatastreams',
				'webdatastreams-batch',
				'create-account-ticket',
				'enhanced-measurement-settings',
				'custom-dimensions',
				'create-custom-dimension',
				'set-is-web-data-stream-unavailable',
				'sync-custom-dimensions',
				'custom-dimension-data-available',
				'set-google-tag-id-mismatch',
				'audience-settings',
				'create-audience',
				'save-audience-settings',
				'save-resource-data-availability-date',
				'sync-audiences',
				'site-goals-settings',
				'save-site-goals-settings',
				'remove-site-goals-widget',
				'advanced-data-breakdowns-settings',
				'save-advanced-data-breakdowns-settings',
				'form-metadata',
				'benchmarking-data',
				'plain-permalink-top-posts',
			),
			$this->analytics->get_datapoints(),
			'Analytics 4 module should expose the expected datapoints with conversion reporting'
		);
	}

	public function test_get_debug_fields() {
		$this->analytics->register();

		$this->assertEqualSets(
			array(
				'analytics_4_account_id',
				'analytics_4_property_id',
				'analytics_4_web_data_stream_id',
				'analytics_4_measurement_id',
				'analytics_4_use_snippet',
				'analytics_4_available_custom_dimensions',
				'analytics_4_ads_linked',
				'analytics_4_ads_linked_last_synced_at',
				'analytics_4_site_kit_audiences',
				'analytics_4_site_goals_widgets',
			),
			array_keys( $this->analytics->get_debug_fields() ),
			'Analytics 4 module should expose the expected debug fields'
		);
	}

	public function test_get_debug_fields__AdSense_disabled() {
		$this->analytics->register();

		$this->assertEqualSets(
			array(
				'analytics_4_account_id',
				'analytics_4_available_custom_dimensions',
				'analytics_4_measurement_id',
				'analytics_4_property_id',
				'analytics_4_use_snippet',
				'analytics_4_web_data_stream_id',
				'analytics_4_ads_linked',
				'analytics_4_site_kit_audiences',
				'analytics_4_site_goals_widgets',
				'analytics_4_ads_linked_last_synced_at',
			),
			array_keys( $this->analytics->get_debug_fields() ),
			'Analytics 4 module should expose the expected debug fields when AdSense is disabled'
		);
	}

	public function test_get_debug_fields__AdSense_enabled() {
		$this->analytics->register();

		$adsense_settings = new AdSense_Settings( $this->options );
		$adsense_settings->merge(
			array(
				'accountSetupComplete' => true,
				'siteSetupComplete'    => true,
			)
		);

		$this->assertEqualSets(
			array(
				'analytics_4_account_id',
				'analytics_4_available_custom_dimensions',
				'analytics_4_measurement_id',
				'analytics_4_property_id',
				'analytics_4_use_snippet',
				'analytics_4_web_data_stream_id',
				'analytics_4_ads_linked',
				'analytics_4_ads_linked_last_synced_at',
				'analytics_4_adsense_linked',
				'analytics_4_adsense_linked_last_synced_at',
				'analytics_4_site_kit_audiences',
				'analytics_4_site_goals_widgets',
			),
			array_keys( $this->analytics->get_debug_fields() ),
			'Analytics 4 module should expose the expected debug fields when AdSense is enabled'
		);
	}

	public function test_get_debug_fields__site_goals_widgets_none_when_empty() {
		$this->analytics->register();

		$debug_fields = $this->analytics->get_debug_fields();
		$field        = $debug_fields['analytics_4_site_goals_widgets'];

		$this->assertEquals( 'Analytics: Site Goal Widgets', $field['label'], 'label should be Analytics: Site Goal Widgets' );
		$this->assertEquals( 'None', $field['value'], 'value should be None when no active widgets are set' );
		$this->assertEquals( 'none', $field['debug'], 'debug should be none when no active widgets are set' );
	}

	public function test_get_debug_fields__site_goals_widgets_ecommerce() {
		$this->analytics->register();

		$site_goals_site_settings = new Site_Goals_Site_Settings( $this->options );
		$site_goals_site_settings->set( array( 'activeWidgets' => array( 'ecommerce' ) ) );

		$debug_fields = $this->analytics->get_debug_fields();
		$field        = $debug_fields['analytics_4_site_goals_widgets'];

		$this->assertEquals( 'Online store performance', $field['value'], 'value should show ecommerce widget label' );
		$this->assertEquals( 'ecommerce', $field['debug'], 'debug should show raw ecommerce slug' );
	}

	public function test_get_debug_fields__site_goals_widgets_lead() {
		$this->analytics->register();

		$site_goals_site_settings = new Site_Goals_Site_Settings( $this->options );
		$site_goals_site_settings->set( array( 'activeWidgets' => array( 'lead' ) ) );

		$debug_fields = $this->analytics->get_debug_fields();
		$field        = $debug_fields['analytics_4_site_goals_widgets'];

		$this->assertEquals( 'Lead generation performance', $field['value'], 'value should show lead widget label' );
		$this->assertEquals( 'lead', $field['debug'], 'debug should show raw lead slug' );
	}

	public function test_get_debug_fields__site_goals_widgets_both() {
		$this->analytics->register();

		$site_goals_site_settings = new Site_Goals_Site_Settings( $this->options );
		$site_goals_site_settings->set( array( 'activeWidgets' => array( 'ecommerce', 'lead' ) ) );

		$debug_fields = $this->analytics->get_debug_fields();
		$field        = $debug_fields['analytics_4_site_goals_widgets'];

		$this->assertEquals( 'Online store performance, Lead generation performance', $field['value'], 'value should list both widget labels joined by comma' );
		$this->assertEquals( 'ecommerce, lead', $field['debug'], 'debug should list both raw slugs joined by comma' );
	}

	public function test_get_debug_fields__serverSideEvents() {
		$this->set_up_server_side_events( null );

		$this->assertEqualSets(
			array(
				'analytics_4_account_id',
				'analytics_4_property_id',
				'analytics_4_web_data_stream_id',
				'analytics_4_measurement_id',
				'analytics_4_use_snippet',
				'analytics_4_available_custom_dimensions',
				'analytics_4_ads_linked',
				'analytics_4_ads_linked_last_synced_at',
				'analytics_4_site_kit_audiences',
				'analytics_4_site_goals_widgets',
				'analytics_4_measurement_protocol_secret',
				'analytics_4_server_event_providers',
			),
			array_keys( $this->analytics->get_debug_fields() ),
			'Analytics 4 module should expose the Measurement Protocol secret status field and the server event providers field with the `serverSideEvents` feature flag enabled.'
		);
	}

	/**
	 * @dataProvider data_measurement_protocol_secret_field
	 *
	 * @param array|null $stored_secret  Value of the stored secret, or null to store none.
	 * @param string     $expected_value Expected value of the field.
	 * @param string     $expected_debug Expected debug value of the field.
	 */
	public function test_get_debug_fields__measurement_protocol_secret( $stored_secret, $expected_value, $expected_debug ) {
		$this->set_up_server_side_events( $stored_secret );

		$this->assertSame(
			array(
				'label' => 'Analytics: Measurement Protocol secret',
				'value' => $expected_value,
				'debug' => $expected_debug,
			),
			$this->analytics->get_debug_fields()['analytics_4_measurement_protocol_secret'],
			'The Measurement Protocol secret field should show the status of the stored secret.'
		);
	}

	public function data_measurement_protocol_secret_field() {
		return array(
			'secret of the connected stream' => array(
				$this->get_secret_to_store( '1234567890', 'adopted' ),
				'Set',
				'set',
			),
			'secret of another stream'       => array(
				$this->get_secret_to_store( '222222222', 'adopted' ),
				'Set for a different property or web data stream',
				'other-stream',
			),
			'no secret'                      => array(
				null,
				'Not set',
				'not-set',
			),
		);
	}

	public function test_get_debug_fields__server_event_providers() {
		$this->set_up_server_side_events( null );

		$this->assertSame(
			array(
				'label' => 'Analytics: Server event providers',
				'value' => array(
					'comments' => 'comment_submit, comment_publish',
					'accounts' => 'sign_up',
				),
			),
			$this->analytics->get_debug_fields()['analytics_4_server_event_providers'],
			'The server event providers field should list each active provider with the events it sends.'
		);
	}

	/**
	 * Registers the module with the `serverSideEvents` feature flag on, connects it, then stores the given Measurement Protocol secret and checks that it is stored.
	 *
	 * @since n.e.x.t
	 *
	 * @param array|null $stored_secret Value of the stored secret, or null to store none.
	 */
	private function set_up_server_side_events( $stored_secret ) {
		$this->enable_feature( 'serverSideEvents' );
		$this->analytics->register();
		$this->connect_analytics_module( $this->analytics );

		if ( null !== $stored_secret ) {
			$measurement_protocol_settings = new Measurement_Protocol_Settings( new Encrypted_Options( $this->options ) );
			$measurement_protocol_settings->set( $stored_secret );

			$this->assertSame( $stored_secret, $measurement_protocol_settings->get(), 'The Measurement Protocol secret should be stored for this test.' );
		}
	}

	/**
	 * Gets a Measurement Protocol secret to store, of the property that `connect_analytics_module()` connects.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $web_data_stream_id Web data stream ID of the secret.
	 * @param string $source             How Site Kit got the secret, `adopted` or `created`.
	 * @return array Secret to store.
	 */
	private function get_secret_to_store( $web_data_stream_id, $source ) {
		return array(
			'secretValue'     => 'test-secret-value',
			'propertyID'      => '987654321',
			'webDataStreamID' => $web_data_stream_id,
			'secretID'        => 'test-secret-id',
			'source'          => $source,
		);
	}

	/**
	 * @dataProvider data_feature_metrics_settings
	 *
	 * @param array $settings               Settings to set.
	 * @param array $expected_feature_metrics Expected feature metrics.
	 * @param string $message                Message for the assertion.
	 */
	public function test_get_feature_metrics( $settings, $expected_feature_metrics, $message ) {
		$this->analytics->register();
		$this->analytics->get_settings()->merge( $settings['analytics_settings'] ?? array() );
		$this->audience_settings->merge(
			$settings['audience_settings'] ?? array()
		);
		$this->site_goals_site_settings->merge(
			$settings['site_goals_site_settings'] ?? array()
		);
		( new AdSense_Settings( $this->options ) )->set(
			array(
				'accountSetupComplete' => $settings['analytics_settings']['adSenseLinked'] ?? false,
				'siteSetupComplete'    => $settings['analytics_settings']['adSenseLinked'] ?? false,
			)
		);

		$feature_metrics = $this->analytics->get_feature_metrics();
		$this->assertEquals( $expected_feature_metrics, $feature_metrics, $message );
	}

	public function data_feature_metrics_settings() {
		$activated_audience_segmentation_settings = array(
			'availableAudiences'                   => array(
				array(
					'name' => 'properties/12345678/audiences/12345',
				),
				array(
					'name' => 'properties/12345678/audiences/67890',
				),
			),
			'availableAudiencesLastSyncedAt'       => time(),
			'audienceSegmentationSetupCompletedBy' => 2,
		);

		$default_new_metrics = array(
			'conversion_tracking_detected_events' => array(),
			'site_goals_widgets'                  => array(),
			'custom_dimensions'                   => array(),
		);

		return array(
			'default values when audience segmentation is not setup and adsense is unlinked' => array(
				array(),
				array_merge(
					array(
						'audseg_setup_completed'   => false,
						'audseg_audience_count'    => 0,
						'analytics_adsense_linked' => false,
					),
					$default_new_metrics
				),
				'When settings are not set, feature metrics should be false or zero by default.',
			),
			'when audience segmentation is setup'    => array(
				array(
					'audience_settings' => $activated_audience_segmentation_settings,
				),
				array_merge(
					array(
						'audseg_setup_completed'   => true,
						'audseg_audience_count'    => 2,
						'analytics_adsense_linked' => false,
					),
					$default_new_metrics
				),
				'When audience settings are set, feature metrics should reflect them.',
			),
			'when adsense is linked'                 => array(
				array(
					'analytics_settings' => array(
						'adSenseLinked' => true,
					),
				),
				array_merge(
					array(
						'audseg_setup_completed'   => false,
						'audseg_audience_count'    => 0,
						'analytics_adsense_linked' => true,
					),
					$default_new_metrics
				),
				'When adsense is linked, feature metrics should reflect it.',
			),
			'when detected events are set'           => array(
				array(
					'analytics_settings' => array(
						'detectedEvents' => array( 'purchase', 'add_to_cart' ),
					),
				),
				array_merge(
					array(
						'audseg_setup_completed'   => false,
						'audseg_audience_count'    => 0,
						'analytics_adsense_linked' => false,
					),
					$default_new_metrics,
					array(
						'conversion_tracking_detected_events' => array( 'purchase', 'add_to_cart' ),
					)
				),
				'When detected events are set, they should be reflected in conversion_tracking_detected_events.',
			),
			'when site goals widgets are active'     => array(
				array(
					'site_goals_site_settings' => array(
						'activeWidgets' => array( 'ecommerce', 'lead' ),
					),
				),
				array_merge(
					array(
						'audseg_setup_completed'   => false,
						'audseg_audience_count'    => 0,
						'analytics_adsense_linked' => false,
					),
					$default_new_metrics,
					array(
						'site_goals_widgets' => array( 'ecommerce', 'lead' ),
					)
				),
				'When site goals widgets are active, they should be reflected in site_goals_widgets.',
			),
			'when custom dimensions are available'   => array(
				array(
					'analytics_settings' => array(
						'availableCustomDimensions' => array( 'googlesitekit_post_type', 'googlesitekit_post_author' ),
					),
				),
				array_merge(
					array(
						'audseg_setup_completed'   => false,
						'audseg_audience_count'    => 0,
						'analytics_adsense_linked' => false,
					),
					$default_new_metrics,
					array(
						'custom_dimensions' => array( 'googlesitekit_post_type', 'googlesitekit_post_author' ),
					)
				),
				'When custom dimensions are available, their slugs should be reflected in custom_dimensions.',
			),
			'when availableCustomDimensions is null' => array(
				array(
					'analytics_settings' => array(
						'availableCustomDimensions' => null,
					),
				),
				array_merge(
					array(
						'audseg_setup_completed'   => false,
						'audseg_audience_count'    => 0,
						'analytics_adsense_linked' => false,
					),
					$default_new_metrics
				),
				'When availableCustomDimensions is null, custom_dimensions should default to an empty array.',
			),
		);
	}

	/**
	 * @dataProvider data_feature_metrics_measurement_protocol_secret
	 *
	 * @param array|null $stored_secret            Value of the stored secret, or null to store none.
	 * @param array      $expected_feature_metrics Expected metrics of the server-side events.
	 */
	public function test_get_feature_metrics__serverSideEvents( $stored_secret, $expected_feature_metrics ) {
		$this->set_up_server_side_events( $stored_secret );

		$feature_metrics = $this->analytics->get_feature_metrics();

		$this->assertEqualSets(
			array(
				'audseg_setup_completed',
				'audseg_audience_count',
				'analytics_adsense_linked',
				'conversion_tracking_detected_events',
				'site_goals_widgets',
				'custom_dimensions',
				'mp_secret_configured',
				'mp_secret_source',
				'server_events_providers',
			),
			array_keys( $feature_metrics ),
			'The feature metrics should include the other Analytics metrics as well as the server-side event metrics.'
		);
		$this->assertSame(
			$expected_feature_metrics,
			array_intersect_key( $feature_metrics, $expected_feature_metrics ),
			'The feature metrics should report whether the Measurement Protocol secret is set, how Site Kit got it, and the active server event providers.'
		);
	}

	public function data_feature_metrics_measurement_protocol_secret() {
		return array(
			'secret of the connected stream' => array(
				$this->get_secret_to_store( '1234567890', 'created' ),
				array(
					'mp_secret_configured'    => true,
					'mp_secret_source'        => 'created',
					'server_events_providers' => array( 'comments', 'accounts' ),
				),
			),
			'secret of another stream'       => array(
				$this->get_secret_to_store( '222222222', 'adopted' ),
				array(
					'mp_secret_configured'    => false,
					'mp_secret_source'        => '',
					'server_events_providers' => array( 'comments', 'accounts' ),
				),
			),
			'no secret'                      => array(
				null,
				array(
					'mp_secret_configured'    => false,
					'mp_secret_source'        => '',
					'server_events_providers' => array( 'comments', 'accounts' ),
				),
			),
		);
	}

	/**
	 * @dataProvider data_google_tag_ids
	 *
	 * @param array $tag_ids_data Tag IDs and expected result.
	 */
	public function test_google_tag_settings_datapoint( $tag_ids_data ) {
		$scopes   = $this->analytics->get_scopes();
		$scopes[] = 'https://www.googleapis.com/auth/tagmanager.readonly';
		$this->authentication->get_oauth_client()->set_granted_scopes( $scopes );

		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) use ( $tag_ids_data ) {
				$url = parse_url( $request->getUri() );

				if ( 'tagmanager.googleapis.com' !== $url['host'] ) {
					return new FulfilledPromise( new Response( 200 ) );
				}
				switch ( $url['path'] ) {
					case '/tagmanager/v2/accounts/containers:lookup':
						$data = new Container();
						$data->setAccountId( '123' );
						$data->setContainerId( '456' );
						$data->setTagIds( $tag_ids_data[0] );
						return new FulfilledPromise(
							new Response(
								200,
								array(),
								json_encode(
									$data->toSimpleObject()
								)
							)
						);

					default:
						return new FulfilledPromise( new Response( 200 ) );
				}
			}
		);

		$this->analytics->register();

		$data = $this->analytics->get_data(
			'google-tag-settings',
			array(
				'measurementID' => 'A1B2C3D4E5',
			)
		);

		$this->assertNotWPError( $data, 'Google tag settings should be retrieved successfully when measurement ID is provided.' );

		$this->assertEquals(
			$tag_ids_data[1],
			$data['googleTagID'],
			'Google tag ID should match the expected value from tag IDs data.'
		);
	}

	public function data_google_tag_ids() {
		return array(
			'one tag ID'                                 => array(
				array(
					array( 'GT-123' ),
					'GT-123',
				),
			),
			'multiple tag IDs - returns first GT tag ID' => array(
				array(
					array( 'G-123', 'GT-123', 'A1B2C3D4E5' ),
					'GT-123',
				),
			),
			'multiple tag IDs, including the current measurement ID - returns the measurement ID' => array(
				array(
					array( 'G-123', 'A1B2C3D4E5' ),
					'A1B2C3D4E5',
				),
			),
			'multiple tag IDs - no GT or measurement ID' => array(
				array(
					array( 'AW-012', 'G-123' ),
					'G-123',
				),
			),
			'multiple tag IDs - no GT, G or measurement ID - returns first tag ID' => array(
				array(
					array( 'AW-012', 'AW-123' ),
					'AW-012',
				),
			),
		);
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_get_report( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			$this->create_fake_http_handler( $property_id )
		);

		$this->analytics->register();

		// Fetch a report that exercises all input parameters, barring the alternative date range,
		// metric and dimension formats which are tested separately.
		$data = $this->analytics->get_data(
			'report',
			array(
				// Note, metrics is a required parameter.
				'metrics'          => array(
					// Provide metrics in both string and array formats.
					'sessions',
					array(
						'name'       => 'total',
						'expression' => 'totalUsers',
					),
				),
				// All other parameters are optional.
				'url'              => 'https://example.org/some-page-here/',
				'limit'            => 321,
				'startDate'        => '2022-11-02',
				'endDate'          => '2022-11-04',
				'compareStartDate' => '2022-11-01',
				'compareEndDate'   => '2022-11-02',
				'dimensions'       => array(
					// Provide dimensions in both string and array formats.
					'sessionDefaultChannelGrouping',
					array(
						'name' => 'pageTitle',
					),
				),
				'dimensionFilters' => array(
					// Provide dimension filters with single and multiple values.
					'sessionDefaultChannelGrouping' => 'Organic Search',
					'pageTitle'                     => array( 'Title Foo', 'Title Bar' ),
				),
				'metricFilters'    => array(
					'total' => array(
						'operation' => 'GREATER_THAN_OR_EQUAL',
						'value'     => array(
							'int64Value' => 4,
						),
					),
				),
				'orderby'          => array(
					array(
						'metric' => array(
							'metricName' => 'sessions',
						),
						'desc'   => true,
					),
					array(
						'metric' => array(
							'metricName' => 'total',
						),
						// Omit desc to test default value.
					),
					array(
						'dimension' => array(
							'dimensionName' => 'pageTitle',
						),
						'desc'      => false,
					),
				),
			)
		);

		$this->assertNotWPError( $data, 'Analytics report should be retrieved successfully when all required parameters are provided.' );

		// Verify the reports are returned by checking a metric value.
		$this->assertEquals( 'some-value', $data['modelData'][0]['rows'][0]['metricValues'][0]['value'], 'Report should return expected metric value.' );

		// Verify the request URL and params were correctly generated.
		$this->assertCount( 1, $this->request_handler_calls, 'Should have exactly one request handler call for Analytics report.' );

		$request_url = $this->request_handler_calls[0]['url'];

		$this->assertEquals( 'analyticsdata.googleapis.com', $request_url['host'], 'Request host should be analyticsdata.googleapis.com.' );
		$this->assertEquals( '/v1beta/properties/123456789:runReport', $request_url['path'], 'Request path should match expected runReport endpoint.' );

		$request_params = $this->request_handler_calls[0]['params'];

		// Verify the request params that are set by default.
		$this->assertEquals(
			'properties/123456789',
			$request_params['property'],
			'Request property parameter should match expected value.'
		);

		$this->assertEquals(
			1,
			$request_params['keepEmptyRows'],
			'Request keepEmptyRows parameter should be set to 1 by default.'
		);

		$this->assertEquals(
			array(
				'TOTAL',
				'MINIMUM',
				'MAXIMUM',
			),
			$request_params['metricAggregations'],
			'Request metricAggregations parameter should include default aggregations.'
		);

		// Verify the request params that are derived from the input parameters.
		$this->assertEquals(
			array(
				array(
					'name' => 'sessions',
				),
				array(
					'name'       => 'total',
					'expression' => 'totalUsers',
				),
			),
			$request_params['metrics'],
			'Request metrics parameter should match expected format with both string and array inputs.'
		);

		$this->assertEquals(
			array(
				array(
					'startDate' => '2022-11-02',
					'endDate'   => '2022-11-04',
				),
				array(
					'startDate' => '2022-11-01',
					'endDate'   => '2022-11-02',
				),
			),
			$request_params['dateRanges'],
			'Request dateRanges parameter should include both primary and comparison date ranges.'
		);

		$this->assertEquals(
			321,
			$request_params['limit'],
			'Request limit parameter should match the provided limit value.'
		);

		$this->assertEquals(
			array(
				array(
					'name' => 'sessionDefaultChannelGrouping',
				),
				array(
					'name' => 'pageTitle',
				),
			),
			$request_params['dimensions'],
			'Expected dimensions array for string input.'
		);

		$this->assertEquals(
			array(
				'andGroup' => array(
					'expressions' => array(
						// Verify the default page filter is correct.
						array(
							'filter' => array(
								'fieldName'    => 'hostName',
								'inListFilter' => array(
									'values' => array(
										'example.org',
										'www.example.org',
									),
								),
							),
						),
						// Verify the URL filter is correct.
						array(
							'filter' => array(
								'fieldName'    => 'pagePath',
								'stringFilter' => array(
									'matchType' => 'EXACT',
									'value'     => 'https://example.org/some-page-here/',
								),
							),
						),
						// Verify the single-value dimension filter is correct.
						array(
							'filter' => array(
								'fieldName'    => 'sessionDefaultChannelGrouping',
								'stringFilter' => array(
									'matchType' => 'EXACT',
									'value'     => 'Organic Search',
								),
							),
						),
						// Verify the multi-value dimension filter is correct.
						array(
							'filter' => array(
								'fieldName'    => 'pageTitle',
								'inListFilter' => array(
									'values' => array( 'Title Foo', 'Title Bar' ),
								),
							),
						),
					),
				),
			),
			$request_params['dimensionFilter'],
			'Request dimensionFilter parameter should match expected filter structure with multiple filter types.'
		);

		$this->assertEquals(
			array(
				'andGroup' => array(
					'expressions' => array(
						array(
							'filter' => array(
								'fieldName'     => 'total',
								'numericFilter' => array(
									'operation' => 'GREATER_THAN_OR_EQUAL',
									'value'     => array(
										'int64Value' => 4,
									),
								),
							),
						),
					),
				),
			),
			$request_params['metricFilter'],
			'Request metricFilter parameter should match expected numeric filter structure.'
		);

		$this->assertEquals(
			array(
				array(
					'metric' => array(
						'metricName' => 'sessions',
					),
					'desc'   => '1',
				),
				array(
					'metric' => array(
						'metricName' => 'total',
					),
					'desc'   => '',
				),
				array(
					'dimension' => array(
						'dimensionName' => 'pageTitle',
					),
					'desc'      => '',
				),
			),
			$request_params['orderBys'],
			'Request orderBys parameter should match expected ordering structure.'
		);
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_get_report__default_date_range( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		$this->analytics->get_data(
			'report',
			array(
				// Note, metrics is a required parameter.
				'metrics' => array(
					array( 'name' => 'sessions' ),
				),
			)
		);

		$request_params = $this->request_handler_calls[0]['params'];

		// Verify the default date range is correct.
		$this->assertEquals(
			array(
				array(
					'startDate' => $this->days_ago_date_string( 28 ),
					'endDate'   => $this->days_ago_date_string( 1 ),
				),
			),
			$request_params['dateRanges'],
			'Default date range should be 28 days ago to 1 day ago when no date range is specified.'
		);
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_get_report__metrics_as_string( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		$this->analytics->get_data(
			'report',
			array(
				// Note, metrics is a required parameter.
				'metrics' => 'sessions,totalUsers',
			)
		);

		$request_params = $this->request_handler_calls[0]['params'];

		$this->assertEquals(
			array(
				array(
					'name' => 'sessions',
				),
				array(
					'name' => 'totalUsers',
				),
			),
			$request_params['metrics'],
			'Metrics parameter should be parsed correctly when provided as comma-separated string.'
		);
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_get_report__metrics_as_single_object( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		$this->analytics->get_data(
			'report',
			array(
				// Note, metrics is a required parameter.
				'metrics' => array(
					'name'       => 'total',
					'expression' => 'totalUsers',
				),
			)
		);

		$request_params = $this->request_handler_calls[0]['params'];

		$this->assertEquals(
			array(
				array(
					'name'       => 'total',
					'expression' => 'totalUsers',
				),
			),
			$request_params['metrics'],
			'Metrics parameter should be formatted correctly when provided as single object.'
		);
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_get_report__dimensions_as_string( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		$this->analytics->get_data(
			'report',
			array(
				// Note, metrics is a required parameter.
				'metrics'    => 'sessions',
				'dimensions' => 'sessionDefaultChannelGrouping,pageTitle',
			)
		);

		$request_params = $this->request_handler_calls[0]['params'];

		$this->assertEquals(
			array(
				array(
					'name' => 'sessionDefaultChannelGrouping',
				),
				array(
					'name' => 'pageTitle',
				),
			),
			$request_params['dimensions'],
			'Expected dimensions array for string input.'
		);
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_get_report__dimensions_as_single_object( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		$this->analytics->get_data(
			'report',
			array(
				// Note, metrics is a required parameter.
				'metrics'    => 'sessions',
				'dimensions' => array(
					'name' => 'pageTitle',
				),
			)
		);

		$request_params = $this->request_handler_calls[0]['params'];

		$this->assertEquals(
			array(
				array(
					'name' => 'pageTitle',
				),
			),
			$request_params['dimensions'],
			'Expected dimensions array for single object input.'
		);
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_report__insufficient_permissions( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$data = $this->analytics->get_data( 'report', array() );

		$this->assertWPErrorWithMessage( 'Site Kit can’t access the relevant data from Analytics because you haven’t granted all permissions requested during setup.', $data, 'Should return error when Analytics permissions are insufficient.' );
		$this->assertEquals( 'missing_required_scopes', $data->get_error_code(), 'Error code should be missing_required_scopes when Analytics permissions are insufficient.' );
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_report__no_metrics( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$data = $this->analytics->get_data( 'report', array() );

		$this->assertWPErrorWithMessage( 'Request parameter is empty: metrics.', $data, 'Should return error when metrics parameter is empty.' );
		$this->assertEquals( 'missing_required_param', $data->get_error_code(), 'Error code should be missing_required_param when metrics parameter is empty.' );
		$this->assertEquals( array( 'status' => 400 ), $data->get_error_data( 'missing_required_param' ), 'Error data should include status 400 for missing metrics parameter.' );
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_report__metric_validation_invalid_name_singular( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		// Test the invalid character cases.
		// Please note this is not a comprehensive list of invalid characters, as that would be a very long list. This is just a representative sample.
		$invalid_characters = ' !"#$%&\'()*+,-./:;<=>?@[\\]^`{|}~ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïð';

		$invalid_names = array_map(
			function ( $character ) {
				return "test$character";
			},
			str_split( $invalid_characters )
		);

		// Include the empty string as an invalid name.
		$invalid_name[] = '';

		foreach ( $invalid_names as $invalid_name ) {
			$invalid_name_metrics_singular = array(
				array( 'name' => $invalid_name ),
				array( array( 'name' => $invalid_name ), array( 'name' => 'test' ) ),
				array(
					array(
						'name'       => $invalid_name,
						'expression' => 'test1',
					),
					array(
						'name'       => 'test2',
						'expression' => 'test2',
					),
				),
			);

			foreach ( $invalid_name_metrics_singular as $metrics ) {
				$data = $this->analytics->get_data(
					'report',
					array( 'metrics' => $metrics )
				);

				$this->assertWPErrorWithMessage( "Metric name should match the expression ^[a-zA-Z0-9_]+$: $invalid_name", $data, 'Should return error when metric name contains invalid characters.' );
				$this->assertEquals( 'invalid_analytics_4_report_metrics', $data->get_error_code(), 'Error code should be invalid_analytics_4_report_metrics for invalid metric names.' );
			}
		}
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_report__metric_validation_invalid_name_plural( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		// Test the invalid character cases.
		// Please note this is not a comprehensive list of invalid characters, as that would be a very long list. This is just a representative sample.
		$invalid_characters = ' !"#$%&\'()*+,-./:;<=>?@[\\]^`{|}~ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïð';

		$invalid_names = array_map(
			function ( $character ) {
				return "test$character";
			},
			str_split( $invalid_characters )
		);

		// Include the empty string as an invalid name.
		$invalid_name[] = '';

		foreach ( $invalid_names as $invalid_name ) {
			$invalid_name_metrics_plural = array(
				array( array( 'name' => $invalid_name ), array( 'name' => 'test' ), array( 'name' => $invalid_name ) ),
				array(
					array(
						'name'       => $invalid_name,
						'expression' => 'test1',
					),
					array(
						'name'       => 'test2',
						'expression' => 'test2',
					),
					array(
						'name'       => $invalid_name,
						'expression' => 'test3',
					),
				),
			);

			// Validate the string variant of metrics (which can be comma-separated) if $invalid_name does not include a comma.
			if ( false === strpos( $invalid_name, ',' ) ) {
				array_push(
					$invalid_name_metrics_plural,
					"$invalid_name,$invalid_name",
					"$invalid_name,test1,$invalid_name,test2",
					"test1,$invalid_name,test2,$invalid_name"
				);
			}

			foreach ( $invalid_name_metrics_plural as $metrics ) {
				$data = $this->analytics->get_data(
					'report',
					array( 'metrics' => $metrics )
				);

				$this->assertWPErrorWithMessage( "Metric names should match the expression ^[a-zA-Z0-9_]+$: $invalid_name, $invalid_name", $data, 'Should return error when metric name contains invalid characters.' );
				$this->assertEquals( 'invalid_analytics_4_report_metrics', $data->get_error_code(), 'Error code should be invalid_analytics_4_report_metrics for invalid metric names.' );
			}
		}
	}

	public function test_report__shared_metric_validation() {
		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		$this->set_shareable_metrics( 'sessions', 'totalUsers' );

		$this->enable_shared_credentials();
		$this->assertTrue( $this->analytics->is_shareable(), 'Analytics module should be shareable when shared credentials are enabled.' );

		$data = $this->analytics->get_data(
			'report',
			array(
				// Note, metrics is a required parameter.
				'metrics' => array(
					array( 'name' => 'sessions' ),
					array( 'name' => 'totalUsers' ),
					array( 'name' => 'invalidMetric' ),
					array( 'name' => 'anotherInvalidMetric' ),
				),
			)
		);

		$this->assertWPErrorWithMessage( 'Unsupported metrics requested: invalidMetric, anotherInvalidMetric', $data, 'Should return error when metric name contains invalid characters.' );
		$this->assertEquals( 'invalid_analytics_4_report_metrics', $data->get_error_code(), 'Error code should be invalid_analytics_4_report_metrics for invalid metric names.' );
	}

	public function test_validate_shared_dimensions__accepts_new_custom_event_dimensions() {
		$request_helpers = new \Google\Site_Kit\Modules\Analytics_4\Report\RequestHelpers( $this->context );

		$dimensions = array_map(
			function ( $name ) {
				$dimension = new \Google\Site_Kit_Dependencies\Google\Service\AnalyticsData\Dimension();
				$dimension->setName( $name );
				return $dimension;
			},
			array(
				'customEvent:googlesitekit_event_provider',
				'customEvent:googlesitekit_form_id',
			)
		);

		// Calling validate_shared_dimensions should not throw an exception when these
		// dimensions are part of the default shareable dimensions list.
		$request_helpers->validate_shared_dimensions( $dimensions );

		$this->addToAssertionCount( 1 );
	}

	public function test_validate_shared_dimensions__accepts_session_source() {
		$request_helpers = new \Google\Site_Kit\Modules\Analytics_4\Report\RequestHelpers( $this->context );

		$dimension = new \Google\Site_Kit_Dependencies\Google\Service\AnalyticsData\Dimension();
		$dimension->setName( 'sessionSource' );

		// Calling validate_shared_dimensions should not throw an exception when this
		// dimension is part of the default shareable dimensions list.
		$request_helpers->validate_shared_dimensions( array( $dimension ) );

		$this->addToAssertionCount( 1 );
	}

	public function test_report__shared_dimension_validation() {
		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		$this->set_shareable_metrics( 'sessions' );
		$this->set_shareable_dimensions( 'date', 'pageTitle' );

		$this->enable_shared_credentials();
		$this->assertTrue( $this->analytics->is_shareable(), 'Analytics module should be shareable when shared credentials are enabled.' );

		$data = $this->analytics->get_data(
			'report',
			array(
				// Note, metrics is a required parameter.
				'metrics'    => array(
					array( 'name' => 'sessions' ),
				),
				'dimensions' => array( 'date', 'pageTitle', 'invalidDimension', 'anotherInvalidDimension' ),
			)
		);

		$this->assertWPErrorWithMessage( 'Unsupported dimensions requested: invalidDimension, anotherInvalidDimension', $data, 'Should return error when dimension name contains invalid characters.' );
		$this->assertEquals( 'invalid_analytics_4_report_dimensions', $data->get_error_code(), 'Error code should be invalid_analytics_4_report_dimensions for invalid dimension names.' );
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_report__no_property_id( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$data = $this->analytics->get_data(
			'report',
			array(
				// Note, metrics is a required parameter.
				'metrics' => array(
					array( 'name' => 'sessions' ),
				),
			)
		);

		$this->assertWPErrorWithMessage( 'No connected Google Analytics property ID.', $data, 'Should return error when no property ID is configured.' );
		$this->assertEquals( 'missing_required_setting', $data->get_error_code(), 'Error code should be missing_required_setting when no property ID is configured.' );
		$this->assertEquals( array( 'status' => 500 ), $data->get_error_data( 'missing_required_setting' ), 'Error data should include status 500 for missing required setting.' );
	}

	/**
	 * @dataProvider data_access_token
	 *
	 * When an access token is provided, the user will be authenticated for the test.
	 *
	 * @param string $access_token Access token, or empty string if none.
	 */
	public function test_get_key_events( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '123456789';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		// Fetch key events.
		$data = $this->analytics->get_data(
			'key-events',
			array(
				'propertyID' => $property_id,
			)
		);

		$this->assertNotWPError( $data, 'Analytics report should be retrieved successfully when all required parameters are provided.' );

		// Verify the key events are returned by checking an event name.
		$this->assertEquals( 'some-event', $data[0]['eventName'], 'Key events should return expected event name.' );

		// Verify the request URL and params were correctly generated.
		$this->assertCount( 1, $this->request_handler_calls, 'Should have exactly one request handler call for Analytics report.' );

		$request_url = $this->request_handler_calls[0]['url'];

		$this->assertEquals( 'analyticsadmin.googleapis.com', $request_url['host'], 'Request host should be analyticsadmin.googleapis.com.' );
		$this->assertEquals( "/v1beta/properties/$property_id/keyEvents", $request_url['path'], 'Request path should match expected keyEvents endpoint.' );
	}

	public function test_set_enhanced_measurement_settings__requires_edit_scope() {
		$data = $this->analytics->set_data(
			'enhanced-measurement-settings',
			array(
				'propertyID'                  => '123456789',
				'webDataStreamID'             => '654321',
				'enhancedMeasurementSettings' => array(
					'streamEnabled' => true,
				),
			)
		);

		$this->assertWPErrorWithMessage( 'You’ll need to grant Site Kit permission to update enhanced measurement settings for this Analytics web data stream on your behalf.', $data );
		$this->assertEquals( 'missing_required_scopes', $data->get_error_code(), 'Error code should be missing_required_scopes when Analytics edit scope is not granted for enhanced measurement settings.' );
		$this->assertEquals(
			array(
				'scopes' => array(
					'https://www.googleapis.com/auth/analytics.edit',
				),
				'status' => 403,
			),
			$data->get_error_data( 'missing_required_scopes' ),
			'Error data should contain required scopes and status 403 when Analytics edit scope is not granted for enhanced measurement settings.'
		);
	}

	public function test_acknowledge_user_data_collection() {
		$this->enable_feature( 'serverSideEvents' );
		$this->analytics->get_settings()->merge( array( 'propertyID' => '123456789' ) );
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) {
				$this->request_handler_calls[] = $request;

				return new FulfilledPromise( new Response( 200, array(), '{}' ) );
			}
		);
		$this->analytics->register();
		$this->grant_scope( Analytics_4::EDIT_SCOPE );

		$response = $this->analytics->set_data( 'acknowledge-user-data-collection', array( 'propertyID' => '123456789' ) );

		$this->assertTrue( $response, 'Acknowledging user data collection should succeed.' );
		$this->assertCount( 1, $this->request_handler_calls, 'One request should be sent to acknowledge user data collection.' );
		$this->assertSame(
			'POST https://analyticsadmin.googleapis.com/v1beta/properties/123456789:acknowledgeUserDataCollection',
			$this->request_handler_calls[0]->getMethod() . ' ' . $this->request_handler_calls[0]->getUri(),
			'The acknowledgement should be sent for the given property.'
		);
		$this->assertSame(
			array( 'acknowledgement' => 'I acknowledge that I have the necessary privacy disclosures and rights from my end users for the collection and processing of their data, including the association of such data with the visitation information Google Analytics collects from my site and/or app property.' ),
			json_decode( (string) $this->request_handler_calls[0]->getBody(), true ),
			'The request should contain the exact acknowledgement text that the Admin API requires.'
		);
	}

	public function test_create_measurement_protocol_secret() {
		$this->enable_feature( 'serverSideEvents' );
		$this->analytics->get_settings()->merge(
			array(
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
			)
		);
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) {
				$this->request_handler_calls[] = $request;

				if ( 'POST' === $request->getMethod() ) {
					$secret = new GoogleAnalyticsAdminV1betaMeasurementProtocolSecret();
					$secret->setName( 'properties/123456789/dataStreams/987654321/measurementProtocolSecrets/new-secret-id' );
					$secret->setDisplayName( 'Site Kit by Google' );
					$secret->setSecretValue( 'new-secret-value' );

					return new FulfilledPromise( new Response( 200, array(), wp_json_encode( $secret ) ) );
				}

				return new FulfilledPromise( new Response( 200, array(), wp_json_encode( new GoogleAnalyticsAdminV1betaListMeasurementProtocolSecretsResponse() ) ) );
			}
		);
		$this->analytics->register();
		$this->grant_scope( Analytics_4::EDIT_SCOPE );
		$modules = new Modules( $this->context, $this->options, $this->user_options, $this->authentication );
		$this->force_set_property( $modules, 'modules', array( Analytics_4::MODULE_SLUG => $this->analytics ) );
		$this->options->set( Modules::OPTION_ACTIVE_MODULES, array( Analytics_4::MODULE_SLUG ) );
		$this->register_modules_rest_routes( $modules );

		$request = new WP_REST_Request( 'POST', '/' . REST_Routes::REST_ROOT . '/modules/analytics-4/data/create-measurement-protocol-secret' );
		$request->set_body_params(
			array(
				'data' => array(
					'propertyID'      => '123456789',
					'webDataStreamID' => '987654321',
				),
			)
		);
		$response = rest_get_server()->dispatch( $request );

		$this->assertSame( 200, $response->get_status(), 'The `POST:create-measurement-protocol-secret` request should succeed.' );
		$this->assertSame(
			array( 'measurementProtocolSecretID' => 'new-secret-id' ),
			$response->get_data(),
			'The response should contain only the secret ID, never the secret value.'
		);
		$this->assertSame(
			array( 'GET', 'POST' ),
			array_map(
				fn ( Request $request ) => $request->getMethod(),
				$this->request_handler_calls
			),
			'The secrets should be listed, then a secret should be created.'
		);
		$this->assertSame(
			'new-secret-value',
			$this->analytics->get_measurement_protocol_secret()->get_api_secret(),
			'The created secret should be stored.'
		);
	}

	/**
	 * @dataProvider data_server_side_events_datapoints__requires_edit_scope
	 *
	 * @param string $datapoint        Datapoint name.
	 * @param string $expected_message Message that asks for the edit scope.
	 */
	public function test_server_side_events_datapoints__requires_edit_scope( $datapoint, $expected_message ) {
		$this->enable_feature( 'serverSideEvents' );
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) {
				$this->request_handler_calls[] = $request;

				return new FulfilledPromise( new Response( 200, array(), '{}' ) );
			}
		);

		$response = $this->analytics->set_data(
			$datapoint,
			array(
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
			)
		);

		$this->assertWPErrorWithMessage( $expected_message, $response );
		$this->assertSame(
			'missing_required_scopes',
			$response->get_error_code(),
			'The error code should be `missing_required_scopes` when the Analytics edit scope is not granted.'
		);
		$this->assertSame(
			array(
				'status' => 403,
				'scopes' => array( 'https://www.googleapis.com/auth/analytics.edit' ),
			),
			$response->get_error_data( 'missing_required_scopes' ),
			'The error should ask for the `analytics.edit` scope with status 403.'
		);
		$this->assertCount( 0, $this->request_handler_calls, 'No request should be sent without the Analytics edit scope.' );
	}

	public function data_server_side_events_datapoints__requires_edit_scope() {
		return array(
			'acknowledge-user-data-collection'   => array(
				'acknowledge-user-data-collection',
				'You’ll need to grant Site Kit permission to acknowledge user data collection for this Analytics property on your behalf.',
			),
			'create-measurement-protocol-secret' => array(
				'create-measurement-protocol-secret',
				'You’ll need to grant Site Kit permission to create a Measurement Protocol secret on your behalf.',
			),
		);
	}

	/**
	 * @dataProvider data_server_side_events_datapoints__invalid_params
	 *
	 * @param string $datapoint        Datapoint name.
	 * @param array  $data             Request data.
	 * @param string $expected_code    Expected error code.
	 * @param string $expected_message Expected error message.
	 */
	public function test_server_side_events_datapoints__invalid_params( $datapoint, $data, $expected_code, $expected_message ) {
		$this->enable_feature( 'serverSideEvents' );
		$this->analytics->get_settings()->merge(
			array(
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
			)
		);
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) {
				$this->request_handler_calls[] = $request;

				return new FulfilledPromise( new Response( 200, array(), '{}' ) );
			}
		);
		$this->analytics->register();
		$this->grant_scope( Analytics_4::EDIT_SCOPE );

		$response = $this->analytics->set_data( $datapoint, $data );

		$this->assertWPErrorWithMessage( $expected_message, $response );
		$this->assertSame( $expected_code, $response->get_error_code(), "The error code should be `$expected_code`." );
		$this->assertCount( 0, $this->request_handler_calls, 'No request should be sent with an invalid parameter.' );
	}

	public function data_server_side_events_datapoints__invalid_params() {
		return array(
			'acknowledgement without propertyID'   => array(
				'acknowledge-user-data-collection',
				array(),
				'missing_required_param',
				'Request parameter is empty: propertyID.',
			),
			'acknowledgement for another property' => array(
				'acknowledge-user-data-collection',
				array( 'propertyID' => '111111111' ),
				'rest_invalid_param',
				'Invalid parameter: propertyID.',
			),
			'secret without propertyID'            => array(
				'create-measurement-protocol-secret',
				array( 'webDataStreamID' => '987654321' ),
				'missing_required_param',
				'Request parameter is empty: propertyID.',
			),
			'secret without webDataStreamID'       => array(
				'create-measurement-protocol-secret',
				array( 'propertyID' => '123456789' ),
				'missing_required_param',
				'Request parameter is empty: webDataStreamID.',
			),
			'secret for another property'          => array(
				'create-measurement-protocol-secret',
				array(
					'propertyID'      => '111111111',
					'webDataStreamID' => '987654321',
				),
				'rest_invalid_param',
				'Invalid parameter: propertyID.',
			),
			'secret for another web data stream'   => array(
				'create-measurement-protocol-secret',
				array(
					'propertyID'      => '123456789',
					'webDataStreamID' => '222222222',
				),
				'rest_invalid_param',
				'Invalid parameter: webDataStreamID.',
			),
		);
	}

	/**
	 * @dataProvider data_server_side_events_datapoints__editor_access_required
	 *
	 * @param string $datapoint Datapoint name.
	 */
	public function test_server_side_events_datapoints__editor_access_required( $datapoint ) {
		$this->enable_feature( 'serverSideEvents' );
		$this->analytics->get_settings()->merge(
			array(
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
			)
		);
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) {
				// Google answers the request that lists the secrets, and refuses the `POST` request of each datapoint.
				if ( 'GET' === $request->getMethod() ) {
					return new FulfilledPromise( new Response( 200, array(), wp_json_encode( new GoogleAnalyticsAdminV1betaListMeasurementProtocolSecretsResponse() ) ) );
				}

				return new FulfilledPromise(
					new Response(
						403,
						array(),
						wp_json_encode(
							array(
								'error' => array(
									'code'    => 403,
									'message' => 'The caller does not have permission',
									'status'  => 'PERMISSION_DENIED',
								),
							)
						)
					)
				);
			}
		);
		$this->analytics->register();
		$this->grant_scope( Analytics_4::EDIT_SCOPE );

		$response = $this->analytics->set_data(
			$datapoint,
			array(
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
			)
		);

		$this->assertWPErrorWithMessage( 'You need Editor access to this Google Analytics property to complete this step.', $response );
		$this->assertSame(
			'analytics_editor_access_required',
			$response->get_error_code(),
			'The error code should be `analytics_editor_access_required` when Google refuses the request for lack of Editor access.'
		);
		$this->assertSame(
			array(
				'status' => 403,
				'reason' => 'PERMISSION_DENIED',
			),
			$response->get_error_data(),
			'The error data should contain the 403 status and the `PERMISSION_DENIED` reason.'
		);
	}

	public function data_server_side_events_datapoints__editor_access_required() {
		return array(
			'acknowledge-user-data-collection'   => array( 'acknowledge-user-data-collection' ),
			'create-measurement-protocol-secret' => array( 'create-measurement-protocol-secret' ),
		);
	}

	/**
	 * @dataProvider data_server_side_events_datapoints__editor_access_required
	 *
	 * @param string $datapoint Datapoint name.
	 */
	public function test_server_side_events_datapoints__view_only_user( $datapoint ) {
		$this->enable_feature( 'serverSideEvents' );
		$this->analytics->get_settings()->merge(
			array(
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
			)
		);
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) {
				$this->request_handler_calls[] = $request;

				return new FulfilledPromise( new Response( 200, array(), '{}' ) );
			}
		);
		$this->analytics->register();
		$this->grant_scope( Analytics_4::EDIT_SCOPE );
		$modules = new Modules( $this->context, $this->options, $this->user_options, $this->authentication );
		$this->force_set_property( $modules, 'modules', array( Analytics_4::MODULE_SLUG => $this->analytics ) );
		$this->options->set( Modules::OPTION_ACTIVE_MODULES, array( Analytics_4::MODULE_SLUG ) );
		$this->register_modules_rest_routes( $modules );
		$this->share_modules_with_editors( array( Analytics_4::MODULE_SLUG ) );
		$reader_id = $this->create_view_only_reader();
		$this->register_permissions_for_user( $reader_id, $modules );
		wp_set_current_user( $reader_id );

		$request = new WP_REST_Request( 'POST', '/' . REST_Routes::REST_ROOT . "/modules/analytics-4/data/$datapoint" );
		$request->set_body_params(
			array(
				'data' => array(
					'propertyID'      => '123456789',
					'webDataStreamID' => '987654321',
				),
			)
		);
		$response = rest_get_server()->dispatch( $request );

		$this->assertSame( 403, $response->get_status(), 'The request of a view-only user should be refused.' );
		$this->assertSame( 'rest_forbidden', $response->get_data()['code'], 'The error code should be `rest_forbidden` for a view-only user.' );
		$this->assertCount( 0, $this->request_handler_calls, 'No request should be sent to Google for a view-only user.' );
	}

	public function test_create_custom_dimension() {
		$property_id = '123456789';

		$this->fake_handler_and_invoke_register_method( $property_id );

		$this->grant_scope( Analytics_4::EDIT_SCOPE );

		$custom_dimension = array(
			'description'                => 'Test Custom Dimension Description',
			'disallowAdsPersonalization' => false,
			'displayName'                => 'Test Custom Dimension',
			'parameterName'              => 'googlesitekit_post_author',
			'scope'                      => 'EVENT',
		);

		$response = $this->analytics->set_data(
			'create-custom-dimension',
			array(
				'propertyID'      => $property_id,
				'customDimension' => $custom_dimension,
			)
		);

		$this->assertNotWPError( $response, 'Custom dimension creation should succeed when all required parameters are provided.' );

		$response_array = (array) $response;

		// Assert that the keys exist.
		$keys = array_keys( $custom_dimension );

		foreach ( $keys as $key ) {
			$this->assertArrayHasKey( $key, $response_array, "Custom dimension response should contain $key key." );
		}

		// Validate the response against the expected mock value.
		foreach ( $custom_dimension as $key => $value ) {
			$this->assertEquals( $value, $response_array[ $key ], "Custom dimension $key should match expected value." );
		}

		// Verify the request URL and params were correctly generated.
		$this->assertCount( 1, $this->request_handler_calls, 'Should have exactly one request handler call for Analytics report.' );

		$request_url = $this->request_handler_calls[0]['url'];

		$this->assertEquals( 'analyticsadmin.googleapis.com', $request_url['host'], 'Custom dimension request host should be analyticsadmin.googleapis.com.' );
		$this->assertEquals( "/v1beta/properties/$property_id/customDimensions", $request_url['path'], 'Custom dimension request path should match expected endpoint.' );
	}

	public function test_sync_custom_dimensions() {
		$property_id = 'sync-custom-dimension-property-id';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			$this->create_sync_custom_dimensions_fake_http_handler( $property_id )
		);
		$this->analytics->register();
		$this->grant_scope( Analytics_4::READONLY_SCOPE );

		$response = $this->analytics->set_data(
			'sync-custom-dimensions',
			array()
		);

		$this->assertNotWPError( $response, 'Custom dimension synchronization should not return a WP_Error.' );

		// Verify the response is an array of custom dimension names.
		$this->assertEquals( array( 'googlesitekit_dimension1', 'googlesitekit_dimension2' ), $response, 'Sync custom dimensions should return expected dimension names.' );

		// Verify the request URL and params were correctly generated.
		$this->assertCount( 1, $this->request_handler_calls, 'Should have exactly one request handler call for Analytics report.' );

		$request_url = $this->request_handler_calls[0]['url'];

		$this->assertEquals( 'analyticsadmin.googleapis.com', $request_url['host'], 'Sync custom dimensions request host should be analyticsadmin.googleapis.com.' );
		$this->assertEquals( "/v1beta/properties/$property_id/customDimensions", $request_url['path'], 'Sync custom dimensions request path should match expected endpoint.' );
	}

	/**
	 * Returns a date string for the given number of days ago.
	 *
	 * @param int $days_ago The number of days ago.
	 * @return string The date string, formatted as YYYY-MM-DD.
	 */
	protected function days_ago_date_string( $days_ago ) {
		return gmdate( 'Y-m-d', strtotime( $days_ago . ' days ago' ) );
	}

	/**
	 * Sets the shareable metrics for the Analytics_4 module.
	 *
	 * @param string[] $metrics The metrics to set.
	 */
	protected function set_shareable_metrics( ...$metrics ) {
		add_filter(
			'googlesitekit_shareable_analytics_4_metrics',
			function () use ( $metrics ) {
				return $metrics;
			}
		);
	}

	/**
	 * Sets the shareable dimensions for the Analytics_4 module.
	 *
	 * @param string[] $dimensions The dimensions to set.
	 */
	protected function set_shareable_dimensions( ...$dimensions ) {
		add_filter(
			'googlesitekit_shareable_analytics_4_dimensions',
			function () use ( $dimensions ) {
				return $dimensions;
			}
		);
	}

	/**
	 * Creates a fake HTTP handler with call tracking.
	 *
	 * @param string $property_id The GA4 property ID to use.
	 * @param Closure $local_request_handler [optional] A handler to use for local requests.
	 * @return Closure The fake HTTP client.
	 */
	protected function create_fake_http_handler( $property_id, $local_request_handler = null ) {
		$this->request_handler_calls = array();

		return function ( Request $request ) use ( $property_id, $local_request_handler ) {
			$url    = parse_url( $request->getUri() );
			$params = json_decode( (string) $request->getBody(), true );

			$this->request_handler_calls[] = array(
				'url'    => $url,
				'params' => $params,
			);

			if (
				! in_array(
					$url['host'],
					array( 'analyticsdata.googleapis.com', 'analyticsadmin.googleapis.com' ),
					true
				)
			) {
				return new FulfilledPromise( new Response( 200 ) );
			}

			if ( is_callable( $local_request_handler ) ) {
				return $local_request_handler( $request );
			}

			switch ( $url['path'] ) {
				case "/v1beta/properties/$property_id:runReport":
					// Return a mock report.
					return new FulfilledPromise(
						new Response(
							200,
							array(),
							json_encode(
								array(
									'kind' => 'analyticsData#runReport',
									array(
										'rows' => array(
											array(
												'metricValues' => array(
													array(
														'value' => 'some-value',
													),
												),
											),
										),
									),
								)
							)
						)
					);

				case "/v1beta/properties/$property_id/keyEvents":
					$key_event = new GoogleAnalyticsAdminV1betaKeyEvent();
					$key_event->setName( "properties/$property_id/keyEvents/some-name" );
					$key_event->setEventName( 'some-event' );

					$key_events = new GoogleAnalyticsAdminV1betaListKeyEventsResponse();
					$key_events->setKeyEvents( array( $key_event ) );

					return new FulfilledPromise(
						new Response(
							200,
							array(),
							json_encode( $key_events )
						)
					);

				case "/v1beta/properties/$property_id/customDimensions":
					$custom_dimension = new GoogleAnalyticsAdminV1betaCustomDimension();
					$custom_dimension->setParameterName( 'googlesitekit_post_author' );
					$custom_dimension->setDisplayName( 'Test Custom Dimension' );
					$custom_dimension->setDescription( 'Test Custom Dimension Description' );
					$custom_dimension->setScope( 'EVENT' );
					$custom_dimension->setDisallowAdsPersonalization( false );

					return new FulfilledPromise(
						new Response(
							200,
							array(),
							json_encode( $custom_dimension )
						)
					);

				case "/v1alpha/properties/$property_id/audiences":
					$fixture = json_decode(
						file_get_contents( GOOGLESITEKIT_PLUGIN_DIR_PATH . 'assets/js/modules/analytics-4/datastore/__fixtures__/audiences.json' ),
						true
					);

					$audiences = new GoogleAnalyticsAdminV1alphaListAudiencesResponse();
					$audiences->setAudiences( $fixture );

					return new FulfilledPromise(
						new Response(
							200,
							array(),
							json_encode( $audiences )
						)
					);

				default:
					return new FulfilledPromise( new Response( 200 ) );
			}
		};
	}

	/**
	 * Creates a fake HTTP handler with call tracking for sync custom dimensions.
	 *
	 * @param string $property_id The GA4 property ID to use.
	 * @return Closure The fake HTTP client.
	 */
	protected function create_sync_custom_dimensions_fake_http_handler( $property_id ) {
		$this->request_handler_calls = array();

		return function ( Request $request ) use ( $property_id ) {
			$url    = parse_url( $request->getUri() );
			$params = json_decode( (string) $request->getBody(), true );

			$this->request_handler_calls[] = array(
				'url'    => $url,
				'params' => $params,
			);

			if (
				! in_array(
					$url['host'],
					array( 'analyticsdata.googleapis.com', 'analyticsadmin.googleapis.com' ),
					true
				)
			) {
				return new FulfilledPromise( new Response( 200 ) );
			}

			switch ( $url['path'] ) {
				case "/v1beta/properties/$property_id/customDimensions":
					$custom_dimension1 = new GoogleAnalyticsAdminV1betaCustomDimension();
					$custom_dimension1->setParameterName( 'googlesitekit_dimension1' );
					$custom_dimension1->setDisplayName( 'Test Custom Dimension' );
					$custom_dimension1->setDescription( 'Test Custom Dimension Description' );
					$custom_dimension1->setScope( 'EVENT' );
					$custom_dimension1->setDisallowAdsPersonalization( false );

					$custom_dimension2 = new GoogleAnalyticsAdminV1betaCustomDimension();
					$custom_dimension2->setParameterName( 'googlesitekit_dimension2' );
					$custom_dimension2->setDisplayName( 'Test Custom Dimension 2' );
					$custom_dimension2->setDescription( 'Test Custom Dimension Description 2' );
					$custom_dimension2->setScope( 'EVENT' );
					$custom_dimension2->setDisallowAdsPersonalization( false );

					$custom_dimensions = new GoogleAnalyticsAdminV1betaListCustomDimensionsResponse();
					$custom_dimensions->setCustomDimensions( array( $custom_dimension1, $custom_dimension2 ) );

					return new FulfilledPromise(
						new Response(
							200,
							array(),
							json_encode( $custom_dimensions )
						)
					);

				default:
					return new FulfilledPromise( new Response( 200 ) );
			}
		};
	}

	/**
	 * Metrics and dimensions are only validated when using shared credentials. This helper method sets up the shared credentials scenario.
	 */
	protected function enable_shared_credentials() {
		// Create a user to set as the Analytics 4 module owner.
		$admin = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );

		$this->set_user_access_token( $admin->ID, 'valid-auth-token' );

		// Ensure the new user has the necessary scopes to make the request.
		$restore_user = $this->user_options->switch_user( $admin->ID );
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);
		$restore_user();

		// Ensure admin user has Permissions::MANAGE_OPTIONS cap regardless of authentication.
		$permssions_callback = function ( $caps, $cap ) {
			if ( Permissions::MANAGE_OPTIONS === $cap ) {
				return array( 'manage_options' );
			}
			return $caps;
		};

		add_filter( 'map_meta_cap', $permssions_callback, 99, 2 );
		wp_set_current_user( $admin->ID );

		// Ensure the Analytics 4 module is connected and the owner ID is set.
		delete_option( Settings::OPTION );

		$analytics_4_settings = new Settings( $this->options );
		$analytics_4_settings->register();
		$analytics_4_settings->merge(
			array(
				'accountID'       => '100',
				'propertyID'      => '123',
				'webDataStreamID' => '456',
				'measurementID'   => 'G-789',
				'ownerID'         => $admin->ID,
			)
		);

		remove_filter( 'map_meta_cap', $permssions_callback, 99, 2 );
		wp_set_current_user( $this->user->ID );

		// Ensure sharing is enabled for the Analytics 4 module.
		add_option(
			Module_Sharing_Settings::OPTION,
			array(
				'analytics-4' => array(
					'sharedRoles' => $this->user->roles,
					'management'  => 'owner',
				),
			)
		);
	}

	/**
	 * Provides data for testing access states.
	 *
	 * @return array
	 */
	public function data_access_token() {
		return array(
			'unauthenticated user' => array( '' ),
			'authenticated user'   => array( 'valid-auth-token' ),
		);
	}

	/**
	 * Sets up user authentication if an access token is provided.
	 *
	 * @param string $access_token The access token to use.
	 * @param int    [$user_id] The user ID to set up authentication for. Will default to the current user.
	 */
	protected function setup_user_authentication( $access_token, $user_id = null ) {
		if ( empty( $access_token ) ) {
			return;
		}

		if ( empty( $user_id ) ) {
			$user_id = $this->user->ID;
		}

		$this->set_user_access_token( $user_id, $access_token );
	}

	/**
	 * @dataProvider tracking_disabled_provider
	 *
	 * @param array $settings
	 * @param bool $logged_in
	 * @param \Closure $assert_opt_out_presence
	 * @param bool $is_content_creator
	 */
	public function test_tracking_opt_out_snippet( $settings, $logged_in, $is_tracking_active, $is_content_creator = false ) {
		wp_styles(); // Prevent potential ->queue of non-object error.

		// Remove irrelevant script from throwing errors in CI from readfile().
		remove_action( 'wp_head', 'print_emoji_detection_script', 7 );

		// Prevent test from failing in CI with deprecation notice.
		remove_action( 'wp_print_styles', 'print_emoji_styles' );

		// Set the current user (can be 0 for no user).
		$role = $is_content_creator ? 'administrator' : 'subscriber';
		$user = $logged_in ?
			$this->factory()->user->create( array( 'role' => $role ) )
			: 0;
		wp_set_current_user( $user );

		$this->analytics->get_settings()->set( $settings );

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'googlesitekit_setup_gtag' );
		$this->analytics->register();
		do_action( 'template_redirect' );

		$head_html = $this->capture_action( 'wp_head' );
		// Confidence check.
		$this->assertNotEmpty( $head_html, 'Head HTML should not be empty when wp_head action is triggered.' );

		// Whether or not tracking is disabled should not affect the output of the GA4 snippet.
		if ( $settings['measurementID'] && $settings['googleTagID'] && $settings['useSnippet'] ) {
			$this->assertStringContainsString( "id={$settings['googleTagID']}", $head_html, 'Head HTML should contain Google Tag ID when both measurement ID and Google Tag ID are configured.' );
		} elseif ( $settings['measurementID'] && ! $settings['googleTagID'] && $settings['useSnippet'] ) {
			$this->assertStringContainsString( "id={$settings['measurementID']}", $head_html, 'Head HTML should contain measurement ID when only measurement ID is configured.' );
		} else {
			$this->assertStringNotContainsString( "id={$settings['googleTagID']}", $head_html, 'Head HTML should not contain Google Tag ID when snippet is not used.' );
		}

		if ( ! $settings['measurementID'] ) {
			$this->assertStringNotContainsString( 'ga-disable', $head_html, 'Head HTML should not contain tracking opt-out snippet when measurement ID is not set.' );
		}

		if ( $is_tracking_active ) {
			// When tracking is active, the opt out snippet should not be present.
			$this->assertStringNotContainsString( 'ga-disable', $head_html, 'Head HTML should not contain tracking opt-out snippet when tracking is active.' );

			// When tracking is active, the `googlesitekit_analytics_tracking_opt_out` action should not be called.
			$this->assertEquals( 0, did_action( 'googlesitekit_analytics_tracking_opt_out' ), 'Analytics tracking opt-out action should not be triggered initially.' );
		} else {
			if ( empty( $settings['measurementID'] ) ) {
				// When measurementID is not set, the opt out snippet should not be present.
				$this->assertStringNotContainsString( 'ga-disable', $head_html, 'Head HTML should not contain tracking opt-out snippet when measurement ID is not set.' );
			} else {
				// When tracking is disabled and measurementID is set, the opt out snippet should be present.
				// Ensure the opt-out snippet contains the configured measurement ID (not GT tag) when it is set.
				$this->assertStringContainsString( 'window["ga-disable-' . $settings['measurementID'] . '"] = true', $head_html, 'Head HTML should contain tracking opt-out snippet when tracking is disabled and measurement ID is set.' );
			}

			// When tracking is disabled, the `googlesitekit_analytics_tracking_opt_out` action should be called.
			$this->assertEquals( 1, did_action( 'googlesitekit_analytics_tracking_opt_out' ), 'Analytics tracking opt-out action should be triggered when tracking is disabled.' );
		}
	}

	public function tracking_disabled_provider() {
		$base_settings = array(
			'accountID'        => '12345678',
			'propertyID'       => '987654321',
			'webDataStreamID'  => '1234567890',
			'measurementID'    => 'G-12345678',
			'googleTagID'      => 'GT-12345678',
			'useSnippet'       => true,
			'trackingDisabled' => array( 'loggedinUsers' ),
		);

		return array(
			// Tracking should be active by default for non-logged-in users.
			array(
				$base_settings,
				false,
				true,
			),
			// Tracking is not active for non-logged-in users if snippet is disabled,
			// but opt-out is not added because tracking is not disabled.
			array(
				array_merge( $base_settings, array( 'useSnippet' => false ) ),
				false,
				true,
			),
			// Tracking is not active for logged-in users by default (opt-out expected).
			array(
				$base_settings,
				true,
				false,
			),
			// Tracking is active for logged-in users if enabled via settings.
			array(
				array_merge( $base_settings, array( 'trackingDisabled' => array() ) ),
				true,
				true,
			),
			// Tracking is not active for content creators if disabled via settings.
			array(
				array_merge( $base_settings, array( 'trackingDisabled' => array( 'contentCreators' ) ) ),
				true,
				false,
				true,
			),
			// Tracking is still active for guests if disabled for logged in users.
			array(
				array_merge( $base_settings, array( 'trackingDisabled' => array( 'loggedinUsers' ) ) ),
				false,
				true,
			),
			// Tracking is not active for content creators if disabled for logged-in users (logged-in users setting overrides content creators setting).
			array(
				array_merge( $base_settings, array( 'trackingDisabled' => array( 'loggedinUsers' ) ) ),
				true,
				false,
				true,
			),
			// Analytics is enabled and tracking is disabled for logged-in users but property is not configured.
			array(
				array_merge(
					$base_settings,
					array(
						'trackingDisabled' => array( 'loggedinUsers' ),
						'measurementID'    => '',
					)
				),
				true,
				false,
				true,
			),
			// Analytics is enabled but not configured.
			array(
				array_merge( $base_settings, array( 'measurementID' => '' ) ),
				false,
				true,
			),
			// Ensure the opt-out snippet contains the configured measurement ID when it is set and the google tag ID is empty.
			array(
				array_merge( $base_settings, array( 'googleTagID' => '' ) ),
				false,
				true,
			),
		);
	}

	public function test_register_allow_tracking_disabled() {
		remove_all_filters( 'googlesitekit_allow_tracking_disabled' );
		$this->assertFalse( has_filter( 'googlesitekit_allow_tracking_disabled' ), 'Allow tracking disabled filter should not be hooked initially.' );

		$this->analytics->register();

		$this->assertTrue( has_filter( 'googlesitekit_allow_tracking_disabled' ), 'Allow tracking disabled filter should be hooked after module registration.' );
	}

	public function test_allow_tracking_disabled() {
		remove_all_filters( 'googlesitekit_allow_tracking_disabled' );
		$this->analytics->register();

		// Ensure disabling tracking is allowed when the snippet is used.
		$this->assertTrue( $this->analytics->get_settings()->get()['useSnippet'], 'Analytics snippet should be enabled by default.' );
		$this->assertTrue( apply_filters( 'googlesitekit_allow_tracking_disabled', false ), 'Tracking should be allowed to be disabled when snippet is used.' );

		$settings = array(
			'useSnippet' => false,
		);

		$this->analytics->get_settings()->merge( $settings );

		// Ensure disabling tracking is disallowed when the snippet is not used.
		$this->assertFalse( apply_filters( 'googlesitekit_allow_tracking_disabled', false ), 'Tracking should not be allowed to be disabled when snippet is not used.' );

		// Ensure disabling tracking does not change if its already allowed.
		$this->assertTrue( apply_filters( 'googlesitekit_allow_tracking_disabled', true ), 'Tracking should remain allowed when already allowed.' );
	}

	public function test_get_custom_dimensions_data() {
		global $wp_query;

		$settings = array(
			'availableCustomDimensions' => array(
				'googlesitekit_post_author',
				'googlesitekit_post_type',
				'googlesitekit_post_categories',
				'googlesitekit_post_date',
			),
		);

		$method = $this->get_accessible_method( Analytics_4::class, 'get_custom_dimensions_data' );

		// Returns an empty array if the current page type is not singular.
		$wp_query = new WP_Query();
		$data     = $method->invoke( $this->analytics );
		$this->assertEmpty( $data, 'Custom dimension data should be empty when page type is not singular.' );

		// Ensure the `'googlesitekit_post_categories'` key is not present
		// if the page does not return categories or encounters an error
		// retrieving categories.
		$this->assertFalse( array_key_exists( 'googlesitekit_post_categories', $data ), 'Post categories key should not exist when page type is not singular.' );

		// Change the current page to be singular.
		$category1_id = $this->factory()->category->create( array( 'name' => 'Category 1' ) );
		$category3_id = $this->factory()->category->create( array( 'name' => 'Category 3' ) );

		$post_type = 'test-post-type';
		$post_id   = $this->factory()->post->create( array( 'post_type' => $post_type ) );
		wp_set_post_categories( $post_id, array( $category1_id, $category3_id ) );

		$wp_query->is_singular    = true;
		$wp_query->queried_object = get_post( $post_id );

		$hook = function ( $post_types ) use ( $post_type ) {
			return array_merge( $post_types, array( $post_type ) );
		};

		// Returns an empty array if no custom dimensions are added to settings.
		$data = $method->invoke( $this->analytics );
		$this->assertEmpty( $data, 'Custom dimension data should be empty when no custom dimensions are configured.' );

		// Returns only post type if the queried object is not in the allowed post types list.
		$this->analytics->get_settings()->merge( $settings );
		$data = $method->invoke( $this->analytics );
		$this->assertEquals( array( 'googlesitekit_post_type' => $post_type ), $data, 'Custom dimension data should contain post type for the given post.' );

		// Returns correct data when all conditions are met.
		add_filter( 'googlesitekit_custom_dimension_valid_post_types', $hook );
		$data = $method->invoke( $this->analytics );

		$author = wp_get_current_user();

		$this->assertEquals(
			array(
				'googlesitekit_post_author'     => $author->display_name,
				'googlesitekit_post_type'       => $post_type,
				'googlesitekit_post_date'       => get_the_date( 'Ymd', $wp_query->queried_object ),
				'googlesitekit_post_categories' => 'Category 1; Category 3',
			),
			$data,
			'Custom dimension data should contain all expected fields when all conditions are met.'
		);
	}

	public function test_inline_custom_dimension_data_initial_state__module_not_connected() {
		$this->analytics->register();

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertSame( array(), $inline_module_data, 'Analytics module should not have inline data when not connected.' );
	}

	public function test_inline_custom_dimension_data_initial_state__module_connected() {
		$this->analytics->register();

		// Ensure the module is connected.
		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => '12345678',
				'propertyID'      => '987654321',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
			)
		);

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertArrayHasKey( 'customDimensionsDataAvailable', $inline_module_data, 'Analytics inline module data should contain customDimensionsDataAvailable key when module is connected.' );

		$this->assertEquals(
			array(
				'googlesitekit_post_author'     => false,
				'googlesitekit_post_type'       => false,
				'googlesitekit_post_date'       => false,
				'googlesitekit_post_categories' => false,
				'googlesitekit_event_provider'  => false,
				'googlesitekit_form_id'         => false,
			),
			$inline_module_data['customDimensionsDataAvailable'],
			'Custom dimensions data available should be initialized with all dimensions set to false when module is connected but no data is available.'
		);
	}

	public function test_inline_module_data__audience_segmentation() {
		// Ensure the module is connected.
		$this->analytics->get_settings()->merge(
			array(
				'accountID'       => '12345678',
				'webDataStreamID' => '1234567890',
				'propertyID'      => '12345678',
				'measurementID'   => 'A1B2C3D4E5',
			)
		);

		$this->analytics->register();

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertArrayHasKey( 'resourceAvailabilityDates', $inline_module_data, 'Analytics inline module data should contain resourceAvailabilityDates key.' );

		$this->assertEquals(
			array(
				'audience'        => array(),
				'customDimension' => array(),
				'property'        => array(),
			),
			$inline_module_data['resourceAvailabilityDates'],
			'Resource availability dates should be initialized with empty arrays when no resources are available.'
		);

		list(
			$test_resource_slug_audience,
			$test_resource_slug_custom_dimension,
			$test_resource_slug_property,
		) = $this->set_test_resource_data_availability_dates();

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertEquals(
			array(
				'audience'        => array(
					$test_resource_slug_audience => 20201231,
				),
				'customDimension' => array(
					$test_resource_slug_custom_dimension => 20201231,
				),
				'property'        => array(
					$test_resource_slug_property => 20201231,
				),
			),
			$inline_module_data['resourceAvailabilityDates'],
			'Resource availability dates should contain the expected test resource slugs with their availability dates.'
		);
	}

	public function test_set_custom_dimension_data_available() {
		$user = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user->ID );
		do_action( 'wp_login', $user->user_login, $user );

		$this->analytics->register();

		// Ensure the module is connected.
		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => '12345678',
				'propertyID'      => '987654321',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
			)
		);

		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->authentication->get_oauth_client()->get_required_scopes()
		);

		$response = $this->analytics->set_data(
			'custom-dimension-data-available',
			array(
				'customDimension' => 'googlesitekit_post_author',
			)
		);

		$this->assertEquals( true, $response, 'Custom dimension data available should be set to true.' );

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertArrayHasKey( 'customDimensionsDataAvailable', $inline_module_data, 'Analytics inline module data should contain customDimensionsDataAvailable key when custom dimension data is available.' );

		$this->assertEquals(
			array(
				'googlesitekit_post_author'     => true,
				'googlesitekit_post_type'       => false,
				'googlesitekit_post_date'       => false,
				'googlesitekit_post_categories' => false,
				'googlesitekit_event_provider'  => false,
				'googlesitekit_form_id'         => false,
			),
			$inline_module_data['customDimensionsDataAvailable'],
			'Custom dimensions data available should show post_author as true and others as false after setting custom dimension data available.'
		);
	}

	public function test_custom_dimension_data_available_reset_on_measurement_id_change() {
		$user = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user->ID );
		do_action( 'wp_login', $user->user_login, $user );

		$this->analytics->register();

		// Ensure the module is connected.
		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => '12345678',
				'propertyID'      => '987654321',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
			)
		);

		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->authentication->get_oauth_client()->get_required_scopes()
		);

		$this->analytics->set_data(
			'custom-dimension-data-available',
			array(
				'customDimension' => 'googlesitekit_post_author',
			)
		);

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertArrayHasKey( 'customDimensionsDataAvailable', $inline_module_data, 'Analytics inline module data should contain customDimensionsDataAvailable key when custom dimension data is available after measurement ID change.' );

		$this->assertEquals(
			array(
				'googlesitekit_post_author'     => true,
				'googlesitekit_post_type'       => false,
				'googlesitekit_post_date'       => false,
				'googlesitekit_post_categories' => false,
				'googlesitekit_event_provider'  => false,
				'googlesitekit_form_id'         => false,
			),
			$inline_module_data['customDimensionsDataAvailable'],
			'Custom dimensions data available should remain unchanged after measurement ID change.'
		);

		$this->analytics->get_settings()->merge(
			array(
				'measurementID' => 'F6G7H8I9J0',
			)
		);

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertArrayHasKey( 'customDimensionsDataAvailable', $inline_module_data, 'Analytics inline module data should contain customDimensionsDataAvailable key when custom dimension data is available after measurement ID change.' );
		$this->assertEquals(
			array(
				'googlesitekit_post_author'     => false,
				'googlesitekit_post_type'       => false,
				'googlesitekit_post_date'       => false,
				'googlesitekit_post_categories' => false,
				'googlesitekit_event_provider'  => false,
				'googlesitekit_form_id'         => false,
			),
			$inline_module_data['customDimensionsDataAvailable'],
			'Custom dimensions data available should remain unchanged after measurement ID change when module is still connected.'
		);
	}

	public function test_custom_dimension_data_available_reset_on_deactivation() {
		$user = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user->ID );
		do_action( 'wp_login', $user->user_login, $user );

		$this->analytics->register();

		// Ensure the module is connected.
		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => '12345678',
				'propertyID'      => '987654321',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
			)
		);

		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->authentication->get_oauth_client()->get_required_scopes()
		);

		$this->analytics->set_data(
			'custom-dimension-data-available',
			array(
				'customDimension' => 'googlesitekit_post_author',
			)
		);

		// In this test, as the inline data won't be available when the module is deactivated,
		// we use a local instance of Custom_Dimensions_Data_Available to verify the state.
		$custom_dimensions_data_available = new Custom_Dimensions_Data_Available( new Transients( $this->context ) );

		$this->assertEquals(
			array(
				'googlesitekit_post_author'     => true,
				'googlesitekit_post_type'       => false,
				'googlesitekit_post_date'       => false,
				'googlesitekit_post_categories' => false,
				'googlesitekit_event_provider'  => false,
				'googlesitekit_form_id'         => false,
			),
			$custom_dimensions_data_available->get_data_availability(),
			'Custom dimensions data available should show post_author as true and others as false before module deactivation.'
		);

		$this->analytics->on_deactivation();

		$this->assertEquals(
			array(
				'googlesitekit_post_author'     => false,
				'googlesitekit_post_type'       => false,
				'googlesitekit_post_date'       => false,
				'googlesitekit_post_categories' => false,
				'googlesitekit_event_provider'  => false,
				'googlesitekit_form_id'         => false,
			),
			$custom_dimensions_data_available->get_data_availability(),
			'Custom dimensions data available should be reset to all false after module deactivation.'
		);
	}

	public function test_inline_tag_id_mismatch() {
		$this->analytics->register();

		// Ensure the module is connected.
		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => '12345678',
				'propertyID'      => '987654321',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
			)
		);

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertEquals( false, $inline_module_data['tagIDMismatch'], 'Tag ID mismatch should be false when no mismatch exists.' );
	}

	public function test_inline_tag_id_mismatch__source_correct_value_from_transient() {
		$this->analytics->register();

		// Ensure the module is connected.
		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => '12345678',
				'propertyID'      => '987654321',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
			)
		);

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertEquals( false, $inline_module_data['tagIDMismatch'], 'Tag ID mismatch should be false when no transient is set.' );

		$transients = new Transients( $this->context );
		$transients->set( 'googlesitekit_inline_tag_id_mismatch', true );

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertEquals( true, $inline_module_data['tagIDMismatch'], 'Tag ID mismatch should be true when transient is set.' );
	}

	public function test_inline_conversion_reporting_events_detection_not_connected() {
		$this->analytics->register();

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertSame( array(), $inline_module_data, 'Analytics module should not have inline data when not connected for conversion reporting events.' );
	}

	public function test_inline_conversion_reporting_events_detection_connected() {
		$this->analytics->register();

		// Ensure the module is connected.
		$options = new Options( $this->context );
		$options->set(
			Settings::OPTION,
			array(
				'accountID'       => '12345678',
				'propertyID'      => '987654321',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
			)
		);

		$transients = new Transients( $this->context );

		$transients->set( Conversion_Reporting_Events_Sync::DETECTED_EVENTS_TRANSIENT, array( 'detect_event_1', 'detect_event_2' ) );
		$transients->set( Conversion_Reporting_Events_Sync::LOST_EVENTS_TRANSIENT, array( 'lost_event' ) );
		$transients->set( Conversion_Reporting_New_Badge_Events_Sync::NEW_EVENTS_BADGE_TRANSIENT, array( 'events' => array( 'new_badge_event_1', 'new_badge_event_2', 'new_badge_event_3' ) ) );

		$inline_module_data = $this->analytics->get_inline_data();

		$this->assertEquals( array( 'detect_event_1', 'detect_event_2' ), $inline_module_data['newEvents'], 'New events should be included in inline module data from detected events transient.' );
		$this->assertEquals( array( 'lost_event' ), $inline_module_data['lostEvents'], 'Lost events should be included in inline module data.' );
		$this->assertEquals( array( 'new_badge_event_1', 'new_badge_event_2', 'new_badge_event_3' ), $inline_module_data['newBadgeEvents'], 'New badge events should be included in inline module data from new badge events transient.' );
	}

	public function test_get_data__adsense_links() {
		$user = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user->ID );
		do_action( 'wp_login', $user->user_login, $user );

		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function () {
				$mock_adSenseLink = new GoogleAnalyticsAdminV1alphaAdSenseLink();
				$mock_adSenseLink->setName( 'properties/12345/adSenseLinks/12345' );
				$mock_adSenseLink->setAdClientCode( 'ca-pub-12345' );

				$response = new GoogleAnalyticsAdminV1alphaListAdSenseLinksResponse();
				$response->setAdsenseLinks( array( $mock_adSenseLink ) );

				return new FulfilledPromise( new Response( 200, array(), json_encode( $response ) ) );
			}
		);

		// Request without `propertyID` parameter.
		$result = $this->analytics->get_data( 'adsense-links', array() );

		// Should return WP error when `propertyID` is not supplied.
		$this->assertWPErrorWithMessage( 'Request parameter is empty: propertyID.', $result );

		// Request with `propertyID` parameter.
		$result = $this->analytics->get_data( 'adsense-links', array( 'propertyID' => '12345' ) );

		// Should return array with `GoogleAnalyticsAdminV1alphaAdSenseLink` as defined in the mock response.
		$this->assertNotWPError( $result, 'AdSense links request should succeed when propertyID is provided.' );
		$this->assertContainsOnlyInstancesOf( GoogleAnalyticsAdminV1alphaAdSenseLink::class, $result, 'AdSense links result should contain only GoogleAnalyticsAdminV1alphaAdSenseLink instances.' );
		$adsense_link = $result[0];
		$this->assertEquals( 'properties/12345/adSenseLinks/12345', $adsense_link->getName(), 'AdSense link name should match expected value.' );
		$this->assertEquals( 'ca-pub-12345', $adsense_link->getAdClientCode(), 'AdSense link client code should match expected value.' );
	}

	public function test_set_data__save_resource_data_availability_date() {
		list(
			$test_resource_slug_audience,
			,
			,
			$test_resource_data_availability_transient_audience,
			$test_resource_data_availability_transient_custom_dimension,
			$test_resource_data_availability_transient_property,
		) = $this->set_test_resource_data_availability_dates();

		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_audience ), 'Audience transient should be set.' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_custom_dimension ), 'Custom dimension transient should be set.' );
		$this->assertNotFalse( get_transient( $test_resource_data_availability_transient_property ), 'Property transient should be set.' );

		// Test missing required parameters.
		$data = $this->analytics->set_data(
			'save-resource-data-availability-date',
			array()
		);

		$this->assertWPErrorWithMessage( 'Request parameter is empty: resourceType.', $data, 'Should return error when resourceType parameter is missing.' );

		$data = $this->analytics->set_data(
			'save-resource-data-availability-date',
			array(
				'resourceType' => Resource_Data_Availability_Date::RESOURCE_TYPE_AUDIENCE,
			)
		);

		$this->assertWPErrorWithMessage( 'Request parameter is empty: resourceSlug.', $data, 'Should return error when resourceSlug parameter is missing.' );

		$data = $this->analytics->set_data(
			'save-resource-data-availability-date',
			array(
				'resourceType' => Resource_Data_Availability_Date::RESOURCE_TYPE_AUDIENCE,
				'resourceSlug' => $test_resource_slug_audience,
			)
		);

		$this->assertWPErrorWithMessage( 'Request parameter is empty: date.', $data, 'Should return error when date parameter is missing.' );

		// Test invalid resource type.
		$data = $this->analytics->set_data(
			'save-resource-data-availability-date',
			array(
				'resourceType' => 'invalid-resource-type',
				'resourceSlug' => $test_resource_slug_audience,
				'date'         => 20201231,
			)
		);

		$this->assertWPErrorWithMessage( 'Invalid parameter: resourceType.', $data, 'Should return error when resourceType is invalid.' );

		// Test invalid resource slug.
		$data = $this->analytics->set_data(
			'save-resource-data-availability-date',
			array(
				'resourceType' => Resource_Data_Availability_Date::RESOURCE_TYPE_AUDIENCE,
				'resourceSlug' => 'invalid-resource-slug',
				'date'         => 20201231,
			)
		);

		$this->assertWPErrorWithMessage( 'Invalid parameter: resourceSlug.', $data, 'Should return error when resourceSlug is invalid.' );

		// Test invalid date.
		$data = $this->analytics->set_data(
			'save-resource-data-availability-date',
			array(
				'resourceType' => Resource_Data_Availability_Date::RESOURCE_TYPE_AUDIENCE,
				'resourceSlug' => $test_resource_slug_audience,
				'date'         => '20201231',
			)
		);

		$this->assertWPErrorWithMessage( 'Invalid parameter: date.', $data, 'Should return error when date parameter is invalid.' );
	}

	public function test_create_audience__required_scope() {
		$property_id = '123456789';

		$this->fake_handler_and_invoke_register_method( $property_id );

		// Call set_data without EDIT_SCOPE.
		$data = $this->analytics->set_data(
			'create-audience',
			array( 'audience' => $this->get_audience() )
		);

		// Verify that the EDIT_SCOPE is required.
		$this->assertWPErrorWithMessage( 'You’ll need to grant Site Kit permission to create new audiences for your Analytics property on your behalf.', $data );
		$this->assertEquals( 'missing_required_scopes', $data->get_error_code(), 'Error code should be missing_required_scopes when Analytics edit scope is not granted for audience creation.' );
		$this->assertEquals(
			array(
				'scopes' => array(
					'https://www.googleapis.com/auth/analytics.edit',
				),
				'status' => 403,
			),
			$data->get_error_data( 'missing_required_scopes' ),
			'Error data should include required scopes and status 403 for missing required scopes.'
		);
	}

	public function test_create_audience__required_params() {
		$property_id = '123456789';

		$this->fake_handler_and_invoke_register_method( $property_id );

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant EDIT_SCOPE so request doesn't fail.
		$this->grant_scope( Analytics_4::EDIT_SCOPE );

		// Call set_data with no parameters.
		$data = $this->analytics->set_data(
			'create-audience',
			array()
		);

		// Verify that the audience object is required.
		$this->assertWPErrorWithMessage( 'Request parameter is empty: audience.', $data );
		$this->assertEquals( 'missing_required_param', $data->get_error_code(), 'Error code should be missing_required_param when audience parameter is empty.' );
		$this->assertEquals( array( 'status' => 400 ), $data->get_error_data( 'missing_required_param' ), 'Error data should include status 400 for missing audience parameter.' );
	}

	public function test_create_audience__valid_audience_keys() {
		$property_id = '123456789';

		$this->fake_handler_and_invoke_register_method( $property_id );

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant EDIT_SCOPE so request doesn't fail.
		$this->grant_scope( Analytics_4::EDIT_SCOPE );

		$audience                             = array( 'audience' => $this->get_audience() );
		$audience['audience']['invalidField'] = 'invalidValue';

		// Call set_data with invalid audience field.
		$data = $this->analytics->set_data(
			'create-audience',
			$audience
		);

		// Verify that the keys are valid for the audience object.
		$this->assertWPErrorWithMessage( 'Invalid properties in audience: invalidField.', $data );
		$this->assertEquals( 'invalid_property_name', $data->get_error_code(), 'Error code should be invalid_property_name when audience contains invalid properties.' );
		$this->assertEquals( array( 'status' => 400 ), $data->get_error_data( 'invalid_property_name' ), 'Error data should include status 400 for invalid property names in audience.' );
	}

	public function get_audience() {
		return array(
			'displayName'            => 'Recently active users',
			'description'            => 'Users that have been active in a recent period',
			'membershipDurationDays' => 30,
			'filterClauses'          => array(
				array(
					'clauseType'   => 'INCLUDE',
					'simpleFilter' => array(
						'scope'            => 'AUDIENCE_FILTER_SCOPE_ACROSS_ALL_SESSIONS',
						'filterExpression' => array(
							'andGroup' => array(
								'filterExpressions' => array(
									array(
										'orGroup' => array(
											'filterExpressions' => array(
												array(
													'dimensionOrMetricFilter' => array(
														'atAnyPointInTime' => null,
														'fieldName' => 'newVsReturning',
														'inAnyNDayPeriod' => null,
														'stringFilter' => array(
															'caseSensitive' => null,
															'matchType' => 'EXACT',
															'value' => 'new',
														),
													),
												),
											),
										),
									),
								),
							),
						),
					),
				),
			),
		);
	}

	/**
	 * @dataProvider data_access_token
	 */
	public function data_available_audiences( $access_token ) {
		$raw_audiences = json_decode(
			file_get_contents( GOOGLESITEKIT_PLUGIN_DIR_PATH . 'assets/js/modules/analytics-4/datastore/__fixtures__/audiences.json' ),
			true
		);

		$available_audiences = json_decode(
			file_get_contents( GOOGLESITEKIT_PLUGIN_DIR_PATH . 'assets/js/modules/analytics-4/datastore/__fixtures__/available-audiences.json' ),
			true
		);

		$raw_audience_default_all_users           = $raw_audiences[0];
		$raw_audience_default_purchasers          = $raw_audiences[1];
		$raw_audience_site_kit_new_visitors       = $raw_audiences[2];
		$raw_audience_site_kit_returning_visitors = $raw_audiences[3];
		$raw_audience_user_test                   = $raw_audiences[4];

		$available_audience_default_all_users           = $available_audiences[0];
		$available_audience_default_purchasers          = $available_audiences[1];
		$available_audience_site_kit_new_visitors       = $available_audiences[2];
		$available_audience_site_kit_returning_visitors = $available_audiences[3];
		$available_audience_user_test                   = $available_audiences[4];

		return array(
			'Site Kit audiences in correct order'   => array(
				$access_token,
				array(
					'raw_audiences'                => array(
						$raw_audience_site_kit_new_visitors,
						$raw_audience_site_kit_returning_visitors,
					),
					'expected_available_audiences' => array(
						$available_audience_site_kit_new_visitors,
						$available_audience_site_kit_returning_visitors,
					),
				),
			),
			'Site Kit audiences in incorrect order' => array(
				$access_token,
				array(
					'raw_audiences'                => array(
						$raw_audience_site_kit_returning_visitors,
						$raw_audience_site_kit_new_visitors,
					),
					'expected_available_audiences' => array(
						$available_audience_site_kit_new_visitors,
						$available_audience_site_kit_returning_visitors,
					),
				),
			),
			'default audiences, case 1'             => array(
				$access_token,
				array(
					'raw_audiences'                => array(
						$raw_audience_default_all_users,
						$raw_audience_default_purchasers,
					),
					// As the audiences are of the same type, and not Site Kit-created audiences, they should be returned in the order returned by the API.
					'expected_available_audiences' => array(
						$available_audience_default_all_users,
						$available_audience_default_purchasers,
					),
				),
			),
			'default audiences, case 2'             => array(
				$access_token,
				array(
					'raw_audiences'                => array(
						$raw_audience_default_purchasers,
						$raw_audience_default_all_users,
					),
					'expected_available_audiences' => array(
						$available_audience_default_purchasers,
						$available_audience_default_all_users,
					),
				),
			),
			'all audiences, case 1'                 => array(
				$access_token,
				array(
					'raw_audiences'                => array(
						$raw_audience_user_test,
						$raw_audience_site_kit_new_visitors,
						$raw_audience_site_kit_returning_visitors,
						$raw_audience_default_all_users,
						$raw_audience_default_purchasers,
					),
					'expected_available_audiences' => array(
						$available_audience_user_test,
						$available_audience_site_kit_new_visitors,
						$available_audience_site_kit_returning_visitors,
						$available_audience_default_all_users,
						$available_audience_default_purchasers,
					),
				),
			),
			'all audiences, case 2'                 => array(
				$access_token,
				array(
					'raw_audiences'                => array(
						$raw_audience_site_kit_returning_visitors,
						$raw_audience_user_test,
						$raw_audience_default_purchasers,
						$raw_audience_site_kit_new_visitors,
						$raw_audience_default_all_users,
					),
					'expected_available_audiences' => array(
						$available_audience_user_test,
						$available_audience_site_kit_new_visitors,
						$available_audience_site_kit_returning_visitors,
						$available_audience_default_purchasers,
						$available_audience_default_all_users,
					),
				),
			),
			'all audiences, case 3'                 => array(
				$access_token,
				array(
					'raw_audiences'                => array(
						$raw_audience_default_purchasers,
						$raw_audience_default_all_users,
						$raw_audience_site_kit_returning_visitors,
						$raw_audience_site_kit_new_visitors,
						$raw_audience_user_test,
					),
					'expected_available_audiences' => array(
						$available_audience_user_test,
						$available_audience_site_kit_new_visitors,
						$available_audience_site_kit_returning_visitors,
						$available_audience_default_purchasers,
						$available_audience_default_all_users,
					),
				),
			),
		);
	}

	public function test_sync_audiences_unauthenticated() {
		$property_id = '12345';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail with `missing_required_scopes` error.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		$data = $this->analytics->set_data( 'sync-audiences', array() );
		$this->assertWPError( $data, 'Should return error when user is not authenticated for audience sync.' );
		$this->assertEquals( 'forbidden', $data->get_error_code(), 'Error code should be forbidden when user is not authenticated.' );
		$this->assertEquals( 'User must be authenticated to sync audiences.', $data->get_error_message(), 'Error message should indicate authentication requirement.' );
		$this->assertEquals( array( 'status' => 403 ), $data->get_error_data(), 'Error data should include status 403 for forbidden access.' );
	}

	/**
	 * @dataProvider data_available_audiences
	 */
	public function test_sync_audiences( $access_token, $available_audiences ) {
		$raw_audiences                = $available_audiences['raw_audiences'];
		$expected_available_audiences = $available_audiences['expected_available_audiences'];

		$this->setup_user_authentication( $access_token );

		$property_id = '12345';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method(
			$property_id,
			function ( Request $request ) use ( $raw_audiences, $property_id ) {
				$url = parse_url( $request->getUri() );

				if ( "/v1alpha/properties/$property_id/audiences" === $url['path'] ) {
					$audiences = new GoogleAnalyticsAdminV1alphaListAudiencesResponse();
					$audiences->setAudiences( $raw_audiences );

					return new FulfilledPromise(
						new Response(
							200,
							array(),
							json_encode( $audiences )
						)
					);
				}

				return new FulfilledPromise( new Response( 200 ) );
			}
		);

		// Verify that the module setting is not set yet.
		$this->assertEquals(
			$this->audience_settings->get()['availableAudiences'],
			null,
			'Available audiences should be null before sync.'
		);

		// Verify that a sync timestamp has not been set yet.
		$this->assertEquals(
			$this->audience_settings->get()['availableAudiencesLastSyncedAt'],
			0,
			'Sync timestamp should be 0 before sync.'
		);

		$data = $this->analytics->set_data( 'sync-audiences', array() );

		$this->assertNotWPError( $data, 'Audience synchronization should not return a WP_Error.' );

		// Verify that the response has the correct structure.
		$this->assertEqualSets(
			array(
				'name',
				'displayName',
				'description',
				'audienceType',
				'audienceSlug',
			),
			array_keys( $data[0] ),
			'Sync audiences response should contain expected audience structure keys.'
		);

		// Verify that the module setting is updated with correct values
		// including various audience types and slugs.
		$this->assertEquals(
			$this->audience_settings->get()['availableAudiences'],
			$expected_available_audiences,
			'Available audiences should be updated with expected audience data.'
		);

		// Verify that a sync timestamp has been set.
		$this->assertGreaterThan(
			0,
			$this->audience_settings->get()['availableAudiencesLastSyncedAt'],
			'Sync timestamp should be set after successful audience sync.'
		);
	}

	/**
	 * @dataProvider data_access_token
	 */
	public function test_site_kit_audiences_returned_in_debug_fields( $access_token ) {
		$this->setup_user_authentication( $access_token );

		$property_id = '12345';

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => $property_id,
			)
		);

		// Grant scopes so request doesn't fail.
		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);

		$this->fake_handler_and_invoke_register_method( $property_id );

		$this->analytics->set_data( 'sync-audiences', array() );
		$debug_fields = $this->analytics->get_debug_fields();

		$this->assertArrayHasKey( 'analytics_4_site_kit_audiences', $debug_fields, 'Debug fields should contain analytics_4_site_kit_audiences key.' );

		$audience_field = $debug_fields['analytics_4_site_kit_audiences'];

		$this->assertEquals( 'Analytics: Site created audiences', $audience_field['label'], 'Audience field label should match expected value.' );

		if ( $this->authentication->is_authenticated() ) {
			$this->assertEquals( 'New visitors, Returning visitors', $audience_field['value'], 'Audience field value should show available audiences when authenticated.' );
			$this->assertEquals( 'New visitors, Returning visitors', $audience_field['debug'], 'Audience field debug should show available audiences when authenticated.' );
		} else {
					$this->assertEquals( 'None', $audience_field['value'], 'Audience field value should be None when no audiences exist.' );
			$this->assertEquals( 'none', $audience_field['debug'], 'Audience field debug should be none when no audiences exist.' );
		}
	}

	public function test_register_template_redirect_amp() {
		$context   = $this->get_amp_primary_context();
		$analytics = new Analytics_4( $context );

		remove_all_actions( 'template_redirect' );
		$analytics->register();

		remove_all_actions( 'amp_print_analytics' );
		remove_all_actions( 'wp_footer' );
		remove_all_actions( 'amp_post_template_footer' );
		remove_all_actions( 'web_stories_print_analytics' );
		remove_all_filters( 'amp_post_template_data' );

		do_action( 'template_redirect' );
		$this->assertFalse( has_action( 'amp_print_analytics' ), 'AMP analytics action should not be hooked when module is not connected.' );
		$this->assertFalse( has_action( 'wp_footer' ), 'WP footer action should not be hooked when module is not connected.' );
		$this->assertFalse( has_action( 'amp_post_template_footer' ), 'AMP post template footer action should not be hooked when module is not connected.' );
		$this->assertFalse( has_action( 'web_stories_print_analytics' ), 'Web stories analytics action should not be hooked when module is not connected.' );
		$this->assertFalse( has_filter( 'amp_post_template_data' ), 'AMP post template data filter should not be hooked when module is not connected.' );

		$analytics->get_settings()->merge(
			array(
				'propertyID'      => '12345678',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
				'useSnippet'      => true,
			)
		);

		do_action( 'template_redirect' );
		$this->assertTrue( has_action( 'amp_print_analytics' ), 'AMP analytics action should be hooked when module is connected.' );
		$this->assertTrue( has_action( 'wp_footer' ), 'WP footer action should be hooked when module is connected.' );
		$this->assertTrue( has_action( 'amp_post_template_footer' ), 'AMP post template footer action should be hooked when module is connected.' );
		$this->assertTrue( has_action( 'web_stories_print_analytics' ), 'Web stories analytics action should be hooked when module is connected.' );
		$this->assertTrue( has_filter( 'amp_post_template_data' ), 'AMP post template data filter should be hooked when module is connected.' );

		remove_all_actions( 'amp_print_analytics' );
		remove_all_actions( 'wp_footer' );
		remove_all_actions( 'amp_post_template_footer' );
		remove_all_actions( 'web_stories_print_analytics' );
		remove_all_filters( 'amp_post_template_data' );

		// Tag not hooked when blocked.
		add_filter( 'googlesitekit_analytics-4_tag_amp_blocked', '__return_true' );
		do_action( 'template_redirect' );
		$this->assertFalse( has_action( 'amp_print_analytics' ), 'AMP analytics action should not be hooked when tag is blocked.' );
		$this->assertFalse( has_action( 'wp_footer' ), 'WP footer action should not be hooked when tag is blocked.' );
		$this->assertFalse( has_action( 'amp_post_template_footer' ), 'AMP post template footer action should not be hooked when tag is blocked.' );
		$this->assertFalse( has_action( 'web_stories_print_analytics' ), 'Web stories analytics action should not be hooked when tag is blocked.' );
		$this->assertFalse( has_filter( 'amp_post_template_data' ), 'AMP post template data filter should not be hooked when tag is blocked.' );

		// Tag not hooked when only AMP blocked.
		add_filter( 'googlesitekit_analytics-4_tag_blocked', '__return_false' );
		add_filter( 'googlesitekit_analytics-4_tag_amp_blocked', '__return_true' );
		do_action( 'template_redirect' );
		$this->assertFalse( has_action( 'amp_print_analytics' ), 'AMP analytics action should not be hooked when only AMP is blocked.' );
		$this->assertFalse( has_action( 'wp_footer' ), 'WP footer action should not be hooked when only AMP is blocked.' );
		$this->assertFalse( has_action( 'amp_post_template_footer' ), 'AMP post template footer action should not be hooked when only AMP is blocked.' );
		$this->assertFalse( has_action( 'web_stories_print_analytics' ), 'Web stories analytics action should not be hooked when only AMP is blocked.' );
		$this->assertFalse( has_filter( 'amp_post_template_data' ), 'AMP post template data filter should not be hooked when only AMP is blocked.' );
	}

	public function test_register_template_redirect_non_amp() {
		$context   = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$analytics = new Analytics_4( $context );

		remove_all_actions( 'template_redirect' );
		$analytics->register();

		remove_all_actions( 'googlesitekit_setup_gtag' );

		do_action( 'template_redirect' );
		$this->assertFalse( has_action( 'googlesitekit_setup_gtag' ), 'GTag setup action should not be hooked when module is not connected.' );

		$analytics->get_settings()->merge(
			array(
				'propertyID'      => '12345678',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
				'useSnippet'      => true,
			)
		);

		do_action( 'template_redirect' );
		$this->assertTrue( has_action( 'googlesitekit_setup_gtag' ), 'GTag setup action should be hooked when module is connected.' );

		// Tag not hooked when blocked.
		remove_all_actions( 'googlesitekit_setup_gtag' );
		add_filter( 'googlesitekit_analytics-4_tag_blocked', '__return_true' );
		do_action( 'template_redirect' );
		$this->assertFalse( has_action( 'googlesitekit_setup_gtag' ), 'GTag setup action should not be hooked when tag is blocked.' );

		// Tag hooked when only AMP blocked.
		add_filter( 'googlesitekit_analytics-4_tag_blocked', '__return_false' );
		add_filter( 'googlesitekit_analytics-4_tag_amp_blocked', '__return_true' );
		do_action( 'template_redirect' );
		$this->assertTrue( has_action( 'googlesitekit_setup_gtag' ), 'GTag setup action should be hooked when only AMP is blocked.' );
	}

	public function test_register__googlesitekit_ads_measurement_connection_checks() {
		remove_all_filters( 'googlesitekit_ads_measurement_connection_checks' );

		$this->analytics->register();

		$this->assertEquals(
			array(
				array( $this->analytics, 'check_ads_measurement_connection' ),
			),
			apply_filters( 'googlesitekit_ads_measurement_connection_checks', array() ),
			'Analytics 4 should register its ads measurement connection check function.'
		);
	}

	/**
	 * @dataProvider data_ads_measurement_connection
	 */
	public function test_check_ads_measurement_connection( $settings, $expected ) {
		$this->analytics->get_settings()->merge( $settings );

		$this->assertEquals(
			$expected,
			$this->analytics->check_ads_measurement_connection(),
			'Ads measurement connection check should return expected result based on settings.'
		);
	}

	public function data_ads_measurement_connection() {
		yield 'not connected' => array(
			array(),
			false,
		);
		yield 'connected, no google tag IDs set' => array(
			array(
				'accountID'       => '123',
				'propertyID'      => '55555',
				'webDataStreamID' => '9999',
				'measurementID'   => 'G-12345',
			),
			false,
		);
		yield 'connected, empty google tag IDs' => array(
			array(
				'accountID'                        => '123',
				'propertyID'                       => '55555',
				'webDataStreamID'                  => '9999',
				'measurementID'                    => 'G-12345',
				'googleTagContainerDestinationIDs' => array(),
			),
			false,
		);
		yield 'connected, google tag IDs with Ads' => array(
			array(
				'accountID'                        => '123',
				'propertyID'                       => '55555',
				'webDataStreamID'                  => '9999',
				'measurementID'                    => 'G-12345',
				'googleTagContainerDestinationIDs' => array(
					'GT-12345',
					'AW-99999',
				),
			),
			true,
		);
	}

	/**
	 * @dataProvider block_on_consent_provider_non_amp
	 * @param array $test_parameters {
	 *     Parameters for the test.
	 *
	 *     @type bool $block_on_consent_filter_enabled Whether the block on consent filter is enabled.
	 *     @type bool $expected_block_on_consent Whether the block on consent attributes are expected to be present.
	 * }
	 */
	public function test_block_on_consent_non_amp( $test_parameters ) {
		$analytics = new Analytics_4( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$analytics->get_settings()->merge(
			array(
				'propertyID'      => '12345678',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
				'useSnippet'      => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		$analytics->register();

		// Hook `wp_print_head_scripts` on placeholder action for capturing.
		add_action( '__test_print_scripts', 'wp_print_head_scripts' );

		if ( $test_parameters['block_on_consent_filter_enabled'] ) {
			$this->setExpectedDeprecated( 'googlesitekit_analytics-4_tag_block_on_consent' );
			add_filter( 'googlesitekit_analytics-4_tag_block_on_consent', '__return_true' );
		}

		do_action( 'template_redirect' );
		do_action( 'wp_enqueue_scripts' );

		$output = $this->capture_action( '__test_print_scripts' );

		$this->assertStringContainsString( 'https://www.googletagmanager.com/gtag/js?id=A1B2C3D4E5', $output, 'Output should contain the Google Tag Manager script URL with measurement ID.' );

		if ( $test_parameters['expected_block_on_consent'] ) {
			$this->assertMatchesRegularExpression( '/\sdata-block-on-consent\b/', $output, 'Output should contain block-on-consent attribute when enabled.' );
		} else {
			$this->assertDoesNotMatchRegularExpression( '/\sdata-block-on-consent\b/', $output, 'Output should not contain block-on-consent attribute when disabled.' );
		}
	}

	public function block_on_consent_provider_non_amp() {
		return array(
			'default (disabled)' => array(
				array(
					'block_on_consent_filter_enabled' => false,
					'expected_block_on_consent'       => false,
				),
			),
			'enabled'            => array(
				array(
					'block_on_consent_filter_enabled' => true,
					'expected_block_on_consent'       => true,
				),
			),
		);
	}

	public function test_block_on_consent_non_amp__script_text_in_the_config() {
		$analytics = new Analytics_4( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$analytics->get_settings()->merge(
			array(
				'propertyID'      => '12345678',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
				'useSnippet'      => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		$analytics->register();

		// Hook `wp_print_head_scripts` on placeholder action for capturing.
		add_action( '__test_print_scripts', 'wp_print_head_scripts' );

		$this->setExpectedDeprecated( 'googlesitekit_analytics-4_tag_block_on_consent' );
		add_filter( 'googlesitekit_analytics-4_tag_block_on_consent', '__return_true' );

		// phpcs:disable WordPress.WP.EnqueuedResources.NonEnqueuedScript -- A config value with script tag text.
		// Fails if the consent attributes land inside the inline script, whose quotes they then break.
		// WordPress 7.0 and later escape `<script` there, so the test checks where the attributes land, not the value.
		add_filter(
			'googlesitekit_gtag_opt',
			function ( $gtag_opt ) {
				$gtag_opt['page_title'] = 'x<script src=y';

				return $gtag_opt;
			}
		);

		do_action( 'template_redirect' );
		do_action( 'wp_enqueue_scripts' );

		$output = $this->capture_action( '__test_print_scripts' );

		$this->assertMatchesRegularExpression(
			'/<script\b[^>]*\sdata-block-on-consent\b[^>]*\ssrc=["\']https:\/\/www\.googletagmanager\.com\/gtag\/js/',
			$output,
			'The gtag.js script should have the block-on-consent attribute when a config value has script tag text.'
		);
		$this->assertSame( 1, preg_match_all( '/\sdata-block-on-consent\b/', $output ), 'Only the gtag.js script should have the block-on-consent attribute.' );
		// phpcs:enable WordPress.WP.EnqueuedResources.NonEnqueuedScript
	}

	public function test_block_on_consent_non_amp__with_ads() {
		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$ads     = new Ads( $context );
		$ads->get_settings()->merge( array( 'conversionID' => 'AW-123456789' ) );

		$analytics = new Analytics_4( $context );
		$analytics->get_settings()->merge(
			array(
				'propertyID'      => '12345678',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
				'useSnippet'      => true,
			)
		);

		// Fails if the consent attributes skip the script that the Ads comment comes before.
		remove_all_actions( 'template_redirect' );
		$ads->register();
		$analytics->register();

		// Hook `wp_print_head_scripts` on placeholder action for capturing.
		add_action( '__test_print_scripts', 'wp_print_head_scripts' );

		$this->setExpectedDeprecated( 'googlesitekit_analytics-4_tag_block_on_consent' );
		add_filter( 'googlesitekit_analytics-4_tag_block_on_consent', '__return_true' );

		do_action( 'template_redirect' );
		do_action( 'wp_enqueue_scripts' );

		$output = $this->capture_action( '__test_print_scripts' );

		$this->assertStringContainsString( "<!-- Google Ads snippet added by Site Kit -->\n<script", $output, 'The Ads comment should come before the gtag.js script.' );
		$this->assertMatchesRegularExpression( '/<script[^>]*\sdata-block-on-consent\b[^>]*\/gtag\/js\?id=/', $output, 'The gtag.js script after the Ads comment should have the block-on-consent attribute.' );
	}

	/**
	 * @dataProvider block_on_consent_provider_amp
	 * @param bool $enabled
	 */
	public function test_block_on_consent_amp( $enabled ) {
		$analytics = new Analytics_4( $this->get_amp_primary_context() );
		$analytics->get_settings()->merge(
			array(
				'propertyID'      => '12345678',
				'webDataStreamID' => '1234567890',
				'measurementID'   => 'A1B2C3D4E5',
				'useSnippet'      => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'wp_footer' );
		$analytics->register();

		if ( $enabled ) {
			add_filter( 'googlesitekit_analytics-4_tag_amp_block_on_consent', '__return_true' );
		}

		do_action( 'template_redirect' );

		$output = $this->capture_action( 'wp_footer' );

		$this->assertStringContainsString( '<amp-analytics', $output, 'Output should contain AMP analytics tag.' );

		if ( $enabled ) {
			$this->assertMatchesRegularExpression( '/\sdata-block-on-consent\b/', $output, 'Output should contain block-on-consent attribute when enabled.' );
		} else {
			$this->assertDoesNotMatchRegularExpression( '/\sdata-block-on-consent\b/', $output, 'Output should not contain block-on-consent attribute when disabled.' );
		}
	}

	public function test_module_level_audience_settings_reset__on_property_change() {
		$this->analytics->register();

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => 'UA-111111',
			),
		);

		$default_audience_segmentation_settings = array(
			'availableAudiences'                   => null,
			'availableAudiencesLastSyncedAt'       => 0,
			'audienceSegmentationSetupCompletedBy' => null,
		);

		$activated_audience_segmentation_settings = array(
			'availableAudiences'                   => array(
				array(
					'name' => 'properties/12345678/audiences/12345',
				),
				array(
					'name' => 'properties/12345678/audiences/67890',
				),
			),
			'availableAudiencesLastSyncedAt'       => time(),
			'audienceSegmentationSetupCompletedBy' => 1,
		);

		// Set module level audience settings.
		$this->audience_settings->merge(
			$activated_audience_segmentation_settings
		);

		$audience_settings = $this->audience_settings->get();
		foreach ( array_keys( $default_audience_segmentation_settings ) as $key ) {
			$this->assertEquals( $activated_audience_segmentation_settings[ $key ], $audience_settings[ $key ], "{$key} is not equal before property change" );
		}

		$this->analytics->get_settings()->merge(
			array(
				'propertyID' => 'UA-222222',
			)
		);

		$audience_settings = $this->audience_settings->get();

		foreach ( array_keys( $default_audience_segmentation_settings ) as $key ) {
			$this->assertEquals( $default_audience_segmentation_settings[ $key ], $audience_settings[ $key ], "{$key} is not equal after property change" );
		}
	}

	public function test_module_level_audience_settings_reset__on_deactivation() {
		$this->analytics->register();

		$default_audience_segmentation_settings = array(
			'availableAudiences'                   => null,
			'availableAudiencesLastSyncedAt'       => 0,
			'audienceSegmentationSetupCompletedBy' => null,
		);

		$activated_audience_segmentation_settings = array(
			'availableAudiences'                   => array(
				array(
					'name' => 'properties/12345678/audiences/12345',
				),
				array(
					'name' => 'properties/12345678/audiences/67890',
				),
			),
			'availableAudiencesLastSyncedAt'       => time(),
			'audienceSegmentationSetupCompletedBy' => 1,
		);

		// Set module level audience settings.
		$this->audience_settings->merge(
			$activated_audience_segmentation_settings
		);
		$analytics_settings = $this->audience_settings->get();
		foreach ( array_keys( $default_audience_segmentation_settings ) as $key ) {
			$this->assertEquals( $activated_audience_segmentation_settings[ $key ], $analytics_settings[ $key ], "{$key} should be set to activated value before deactivation." );
		}

		// Simulate deactivation effect.
		$this->analytics->on_deactivation();

		// Confirm the module level audience settings have been reset.
		$audience_settings = $this->audience_settings->get();

		foreach ( array_keys( $default_audience_segmentation_settings ) as $key ) {
			$this->assertEquals( $default_audience_segmentation_settings[ $key ], $audience_settings[ $key ], "{$key} should be reset to default value after deactivation." );
		}
	}

	public function block_on_consent_provider_amp() {
		return array(
			'default (disabled)' => array(
				false,
			),
			'enabled'            => array(
				true,
			),
		);
	}

	public function fake_handler_and_invoke_register_method( $property_id, $local_request_handler = null ) {
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			$this->create_fake_http_handler( $property_id, $local_request_handler )
		);
		$this->analytics->register();
	}

	public function grant_scope( $scope ) {
		$this->authentication->get_oauth_client()->set_granted_scopes(
			array_merge(
				$this->authentication->get_oauth_client()->get_required_scopes(),
				(array) $scope
			)
		);
	}

	protected function set_test_resource_data_availability_dates() {
		$test_resource_slug_audience         = 'properties/12345678/audiences/12345';
		$test_resource_slug_custom_dimension = 'googlesitekit_post_type';
		$test_resource_slug_property         = '12345678';

		$test_resource_data_availability_transient_audience         = 'googlesitekit_' . Resource_Data_Availability_Date::RESOURCE_TYPE_AUDIENCE . "_{$test_resource_slug_audience}_data_availability_date";
		$test_resource_data_availability_transient_custom_dimension = 'googlesitekit_' . Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION . "_{$test_resource_slug_custom_dimension}_data_availability_date";
		$test_resource_data_availability_transient_property         = 'googlesitekit_' . Resource_Data_Availability_Date::RESOURCE_TYPE_PROPERTY . "_{$test_resource_slug_property}_data_availability_date";

		$audience_settings = new Audience_Settings( $this->options );
		$audience_settings->set(
			array(
				'availableAudiences' => array(
					array(
						'name' => $test_resource_slug_audience,
					),
				),
			)
		);

		$this->analytics->get_settings()->merge(
			array(
				'propertyID'    => $test_resource_slug_property,
				'measurementID' => 'A1B2C3D4E5',
			)
		);

		$this->analytics->register();

		$this->grant_scope( Analytics_4::READONLY_SCOPE );

		$this->analytics->set_data(
			'save-resource-data-availability-date',
			array(
				'resourceType' => Resource_Data_Availability_Date::RESOURCE_TYPE_AUDIENCE,
				'resourceSlug' => $test_resource_slug_audience,
				'date'         => 20201231,
			)
		);

		$this->analytics->set_data(
			'save-resource-data-availability-date',
			array(
				'resourceType' => Resource_Data_Availability_Date::RESOURCE_TYPE_CUSTOM_DIMENSION,
				'resourceSlug' => $test_resource_slug_custom_dimension,
				'date'         => 20201231,
			)
		);

		$this->analytics->set_data(
			'save-resource-data-availability-date',
			array(
				'resourceType' => Resource_Data_Availability_Date::RESOURCE_TYPE_PROPERTY,
				'resourceSlug' => $test_resource_slug_property,
				'date'         => 20201231,
			)
		);

		// Return the resource slugs and transient names for testing.
		return array(
			$test_resource_slug_audience,
			$test_resource_slug_custom_dimension,
			$test_resource_slug_property,
			$test_resource_data_availability_transient_audience,
			$test_resource_data_availability_transient_custom_dimension,
			$test_resource_data_availability_transient_property,
		);
	}

	public function test_get_inline_data() {
		// Test when module is not connected.
		$analytics = new Analytics_4( $this->context );
		$analytics->register();

		$inline_module_data = $analytics->get_inline_data();
		$this->assertSame( array(), $inline_module_data, 'Inline data should be empty when module is not connected.' );

		// Test when module is connected.
		$this->analytics->get_settings()->merge(
			array(
				'accountID'       => 'abc',
				'propertyID'      => '123456789',
				'webDataStreamID' => '1',
				'measurementID'   => 'G-AAAABBBBCC',
			)
		);

		// Set up test data in transients.
		$transients = new Transients( $this->context );
		$transients->set( 'googlesitekit_inline_tag_id_mismatch', 'test-mismatch' );
		$transients->set( 'googlesitekit_web_data_stream_unavailable_1', true );
		$transients->set(
			Conversion_Reporting_Events_Sync::DETECTED_EVENTS_TRANSIENT,
			array( 'event1', 'event2' )
		);
		$transients->set(
			Conversion_Reporting_Events_Sync::LOST_EVENTS_TRANSIENT,
			array( 'lost_event1' )
		);
		$transients->set(
			Conversion_Reporting_New_Badge_Events_Sync::NEW_EVENTS_BADGE_TRANSIENT,
			array( 'events' => array( 'badge_event1' ) )
		);

		$analytics->register();

		$analytics_data = $analytics->get_inline_data();

		// Verify the structure exists and contains expected keys.
		$this->assertArrayHasKey( 'customDimensionsDataAvailable', $analytics_data, 'Inline data should contain customDimensionsDataAvailable key.' );
		$this->assertArrayHasKey( 'resourceAvailabilityDates', $analytics_data, 'Inline data should contain resourceAvailabilityDates key.' );
		$this->assertArrayHasKey( 'tagIDMismatch', $analytics_data, 'Inline data should contain tagIDMismatch key.' );
		$this->assertArrayHasKey( 'newEvents', $analytics_data, 'Inline data should contain newEvents key.' );
		$this->assertArrayHasKey( 'lostEvents', $analytics_data, 'Inline data should contain lostEvents key.' );
		$this->assertArrayHasKey( 'newBadgeEvents', $analytics_data, 'Inline data should contain newBadgeEvents key.' );
		$this->assertArrayHasKey( 'isWebDataStreamUnavailable', $analytics_data, 'Inline data should contain isWebDataStreamUnavailable key.' );

		// Verify the transient data.
		$this->assertSame( 'test-mismatch', $analytics_data['tagIDMismatch'], 'Inline data should contain tagIDMismatch value.' );
		$this->assertSame( array( 'event1', 'event2' ), $analytics_data['newEvents'], 'Inline data should contain newEvents value.' );
		$this->assertSame( array( 'lost_event1' ), $analytics_data['lostEvents'], 'Inline data should contain lostEvents value.' );
		$this->assertSame( array( 'badge_event1' ), $analytics_data['newBadgeEvents'], 'Inline data should contain newBadgeEvents value.' );
		$this->assertSame( true, $analytics_data['isWebDataStreamUnavailable'], 'Inline data should contain isWebDataStreamUnavailable value.' );
	}

	/**
	 * @return Module_With_Scopes
	 */
	protected function get_module_with_scopes() {
		return $this->analytics;
	}

	/**
	 * @return Module_With_Settings
	 */
	protected function get_module_with_settings() {
		return $this->analytics;
	}

	/**
	 * @return Module_With_Owner
	 */
	protected function get_module_with_owner() {
		return $this->analytics;
	}

	/**
	 * @return Module_With_Service_Entity
	 */
	protected function get_module_with_service_entity() {
		return $this->analytics;
	}

	protected function set_up_check_service_entity_access( Module_With_Settings $module ) {
		$module->get_settings()->merge(
			array(
				'propertyID' => '123456789',
			)
		);

		$this->authentication->get_oauth_client()->set_granted_scopes(
			$this->analytics->get_scopes()
		);
	}

	/**
	 * @return Module_With_Data_Available_State
	 */
	protected function get_module_with_data_available_state() {
		return $this->analytics;
	}
}
