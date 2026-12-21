<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4
 *
 * @package   Google\Site_Kit
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 *
 * phpcs:disable PHPCS.Commenting.RequireDocTagDescription -- Pre-existing violations; tracked for follow-up cleanup.
 */

namespace Google\Site_Kit\Modules;

use Exception;
use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Asset;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Core\Assets\Script;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Authentication\Clients\Google_Site_Kit_Client;
use Google\Site_Kit\Core\Authentication\Google_Proxy;
use Google\Site_Kit\Core\Conversion_Tracking\Conversion_Tracking_Settings;
use Google\Site_Kit\Core\Dismissals\Dismissed_Items;
use Google\Site_Kit\Core\Key_Metrics\Key_Metrics_Setup_Is_Widget_Area_Hidden;
use Google\Site_Kit\Modules\Analytics_4\Tag_Matchers;
use Google\Site_Kit\Core\Modules\Module;
use Google\Site_Kit\Core\Modules\Module_Settings;
use Google\Site_Kit\Core\Modules\Module_With_Activation;
use Google\Site_Kit\Core\Modules\Module_With_Deactivation;
use Google\Site_Kit\Core\Modules\Module_With_Debug_Fields;
use Google\Site_Kit\Core\Modules\Module_With_Assets;
use Google\Site_Kit\Core\Modules\Module_With_Assets_Trait;
use Google\Site_Kit\Core\Modules\Module_With_Data_Available_State;
use Google\Site_Kit\Core\Modules\Module_With_Data_Available_State_Trait;
use Google\Site_Kit\Core\Modules\Module_With_Inline_Data;
use Google\Site_Kit\Core\Modules\Module_With_Scopes;
use Google\Site_Kit\Core\Modules\Module_With_Scopes_Trait;
use Google\Site_Kit\Core\Modules\Module_With_Settings;
use Google\Site_Kit\Core\Modules\Module_With_Settings_Trait;
use Google\Site_Kit\Core\Modules\Module_With_Owner;
use Google\Site_Kit\Core\Modules\Module_With_Owner_Trait;
use Google\Site_Kit\Core\Modules\Module_With_Service_Entity;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\Modules\Module_With_Tag;
use Google\Site_Kit\Core\Modules\Module_With_Tag_Trait;
use Google\Site_Kit\Core\Modules\Tags\Module_Tag_Matchers;
use Google\Site_Kit\Core\Site_Health\Debug_Data;
use Google\Site_Kit\Core\Storage\Encrypted_Options;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Core\Tags\Guards\Tag_Environment_Type_Guard;
use Google\Site_Kit\Core\Tags\Guards\Tag_Verify_Guard;
use Google\Site_Kit\Core\Util\BC_Functions;
use Google\Site_Kit\Core\Util\Method_Proxy_Trait;
use Google\Site_Kit\Core\Util\URL;
use Google\Site_Kit\Modules\AdSense\Settings as AdSense_Settings;
use Google\Site_Kit\Modules\Analytics_4\Account_Ticket;
use Google\Site_Kit\Modules\Analytics_4\Advanced_Tracking;
use Google\Site_Kit\Modules\Analytics_4\AMP_Tag;
use Google\Site_Kit\Modules\Analytics_4\Audience_Utilities;
use Google\Site_Kit\Modules\Analytics_4\Custom_Dimensions_Data_Available;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Acknowledge_User_Data_Collection;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Benchmarking_Insight_Reader;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Conversion_Insight_Reader;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_Account_Ticket;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_Audience;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_AI_Insight_Feedback;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_Benchmarking_Insight;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_Conversion_Insight;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_Custom_Dimension;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_Measurement_Protocol_Secret;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_Property;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_Webdatastream;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Account_Summaries;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Accounts;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Advanced_Data_Breakdowns_Settings;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_AI_Insight_Operation;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Ads_Links;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Adsense_Links;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Audience_Settings;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Batch_Report;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Benchmarking_Data;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Container_Lookup;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Container_Destinations;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Custom_Dimensions;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Enhanced_Measurement_Settings;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Form_Metadata;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Google_Tag_Settings;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Properties;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Property;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Has_Property_Access;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Key_Events;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Plain_Permalink_Top_Posts;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Report;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Site_Goals_Settings;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Webdatastreams;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_Webdatastreams_Batch;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Remove_Site_Goals_Widget;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Save_Advanced_Data_Breakdowns_Settings;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Save_Audience_Settings;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Sync_Audiences;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Save_Custom_Dimension_Data_Available;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Save_Resource_Data_Availability_Date;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Save_Site_Goals_Settings;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Set_Google_Tag_ID_Mismatch;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Set_Is_Web_Data_Stream_Unavailable;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Sync_Custom_Dimensions;
use Google\Site_Kit\Modules\Analytics_4\Datapoints\Update_Enhanced_Measurement_Settings;
use Google\Site_Kit\Modules\Analytics_4\Synchronize_Property;
use Google\Site_Kit\Modules\Analytics_4\Synchronize_AdSenseLinked;
use Google\Site_Kit\Modules\Analytics_4\GoogleAnalyticsAdmin\AccountProvisioningService;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Measurement_Protocol_Client;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Measurement_Protocol_Secret;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Measurement_Protocol_Settings;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Server_Events_Providers;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Server_Events_Guard;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Sync_Measurement_Protocol_Secret;
use Google\Site_Kit\Modules\Analytics_4\Plain_Permalink_Top_Posts;
use Google\Site_Kit\Modules\Analytics_4\Resource_Data_Availability_Date;
use Google\Site_Kit\Modules\Analytics_4\Settings;
use Google\Site_Kit\Modules\Analytics_4\Site_Goals_Settings;
use Google\Site_Kit\Modules\Analytics_4\Site_Goals_Site_Settings;
use Google\Site_Kit\Modules\Analytics_4\Synchronize_AdsLinked;
use Google\Site_Kit\Modules\Analytics_4\Tag_Guard;
use Google\Site_Kit\Modules\Analytics_4\Tag_Interface;
use Google\Site_Kit\Modules\Analytics_4\Tracking_Exclusions;
use Google\Site_Kit\Modules\Analytics_4\Web_Tag;
use Google\Site_Kit_Dependencies\Google\Model as Google_Model;
use Google\Site_Kit_Dependencies\Google\Service\AnalyticsData as Google_Service_AnalyticsData;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin as Google_Service_GoogleAnalyticsAdmin;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaDataStream;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaDataStreamWebStreamData;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaProperty as Google_Service_GoogleAnalyticsAdmin_GoogleAnalyticsAdminV1betaProperty;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdminV1alpha;
use Google\Site_Kit_Dependencies\Google\Service\TagManager as Google_Service_TagManager;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use Google\Site_Kit\Core\Tracking\Feature_Metrics_Trait;
use Google\Site_Kit\Core\Tracking\Provides_Feature_Metrics;
use Google\Site_Kit\Core\Util\Feature_Flags;
use Google\Site_Kit\Modules\Analytics_4\Advanced_Data_Breakdowns_Settings;
use Google\Site_Kit\Modules\Analytics_4\Audience_Settings;
use Google\Site_Kit\Modules\Analytics_4\Conversion_Reporting\Conversion_Reporting_Cron;
use Google\Site_Kit\Modules\Analytics_4\Conversion_Reporting\Conversion_Reporting_Events_Sync;
use Google\Site_Kit\Modules\Analytics_4\Conversion_Reporting\Conversion_Reporting_New_Badge_Events_Sync;
use Google\Site_Kit\Modules\Analytics_4\Conversion_Reporting\Conversion_Reporting_Provider;
use Google\Site_Kit\Modules\Analytics_4\Reset_Audiences;
use Google\Site_Kit\Core\Modules\Datapoint;
use stdClass;
use WP_Error;
use WP_Post;

/**
 * Class representing the Analytics 4 module.
 *
 * @since 1.30.0
 * @access private
 * @ignore
 */
final class Analytics_4 extends Module implements Module_With_Inline_Data, Module_With_Scopes, Module_With_Settings, Module_With_Debug_Fields, Module_With_Owner, Module_With_Assets, Module_With_Service_Entity, Module_With_Activation, Module_With_Deactivation, Module_With_Data_Available_State, Module_With_Tag, Provides_Feature_Metrics {

	use Method_Proxy_Trait;
	use Module_With_Assets_Trait;
	use Module_With_Owner_Trait;
	use Module_With_Scopes_Trait;
	use Module_With_Settings_Trait;
	use Module_With_Data_Available_State_Trait;
	use Module_With_Tag_Trait;
	use Feature_Metrics_Trait;

	const PROVISION_ACCOUNT_TICKET_ID = 'googlesitekit_analytics_provision_account_ticket_id';

	const PROVISION_ACCOUNT_TICKET_NONCE_ACTION = 'googlesitekit_analytics_provision_account_ticket';

	const READONLY_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
	const EDIT_SCOPE     = 'https://www.googleapis.com/auth/analytics.edit';

	/**
	 * Module slug name.
	 */
	const MODULE_SLUG = 'analytics-4';

	/**
	 * Prefix used to fetch custom dimensions in reports.
	 */
	const CUSTOM_EVENT_PREFIX = 'customEvent:';

	/**
	 * Custom dimensions tracked by Site Kit.
	 */
	const CUSTOM_DIMENSION_POST_AUTHOR     = 'googlesitekit_post_author';
	const CUSTOM_DIMENSION_POST_CATEGORIES = 'googlesitekit_post_categories';
	const CUSTOM_DIMENSION_POST_DATE       = 'googlesitekit_post_date';
	const CUSTOM_DIMENSION_EVENT_PROVIDER  = 'googlesitekit_event_provider';
	const CUSTOM_DIMENSION_FORM_ID         = 'googlesitekit_form_id';

	/**
	 * Custom_Dimensions_Data_Available instance.
	 *
	 * @since 1.113.0
	 * @var Custom_Dimensions_Data_Available
	 */
	protected $custom_dimensions_data_available;

	/**
	 * Reset_Audiences instance.
	 *
	 * @since 1.137.0
	 * @var Reset_Audiences
	 */
	protected $reset_audiences;

	/**
	 * Resource_Data_Availability_Date instance.
	 *
	 * @since 1.127.0
	 * @var Resource_Data_Availability_Date
	 */
	protected $resource_data_availability_date;

	/**
	 * Audience_Settings instance.
	 *
	 * @since 1.148.0
	 *
	 * @var Audience_Settings
	 */
	protected $audience_settings;

	/**
	 * Per-user Site_Goals_Settings instance.
	 *
	 * @since 1.181.0
	 *
	 * @var Site_Goals_Settings
	 */
	protected $site_goals_settings;

	/**
	 * Site-wide Site_Goals_Site_Settings instance.
	 *
	 * @since 1.182.0
	 *
	 * @var Site_Goals_Site_Settings
	 */
	protected $site_goals_site_settings;

	/**
	 * Audience_Utilities instance.
	 *
	 * @since 1.172.0
	 *
	 * @var Audience_Utilities
	 */
	protected $audience_utilities;

	/**
	 * Map of datapoint definitions.
	 *
	 * @since 1.181.0
	 *
	 * @var array
	 */
	private $datapoints;

	/**
	 * Advanced_Data_Breakdowns_Settings instance.
	 *
	 * @since 1.181.0
	 *
	 * @var Advanced_Data_Breakdowns_Settings
	 */
	protected Advanced_Data_Breakdowns_Settings $advanced_data_breakdowns_settings;

	/**
	 * Measurement_Protocol_Settings instance.
	 *
	 * @since 1.193.0
	 *
	 * @var Measurement_Protocol_Settings
	 */
	protected $measurement_protocol_settings;

	/**
	 * Measurement_Protocol_Secret instance.
	 *
	 * @since 1.193.0
	 *
	 * @var Measurement_Protocol_Secret
	 */
	protected $measurement_protocol_secret;

	/**
	 * Tracking_Exclusions instance.
	 *
	 * @since 1.194.0
	 *
	 * @var Tracking_Exclusions
	 */
	protected $tracking_exclusions;

	/**
	 * Server_Events_Guard instance, or null while the `serverSideEvents` feature flag is off.
	 *
	 * @since 1.194.0
	 *
	 * @var Server_Events_Guard|null
	 */
	protected $server_events_guard;

	/**
	 * Event_Collector instance, or null while the `serverSideEvents` feature flag is off.
	 *
	 * @since 1.194.0
	 *
	 * @var Event_Collector|null
	 */
	protected $event_collector;

	/**
	 * Server_Events_Providers instance, or null while the `serverSideEvents` feature flag is off.
	 *
	 * @since n.e.x.t
	 *
	 * @var Server_Events_Providers|null
	 */
	protected $server_events_providers;

	/**
	 * Constructor.
	 *
	 * @since 1.113.0
	 *
	 * @param Context        $context        Plugin context.
	 * @param Options        $options        Optional. Option API instance. Default is a new instance.
	 * @param User_Options   $user_options   Optional. User Option API instance. Default is a new instance.
	 * @param Authentication $authentication Optional. Authentication instance. Default is a new instance.
	 * @param Assets         $assets  Optional. Assets API instance. Default is a new instance.
	 */
	public function __construct(
		Context $context,
		?Options $options = null,
		?User_Options $user_options = null,
		?Authentication $authentication = null,
		?Assets $assets = null
	) {
		parent::__construct( $context, $options, $user_options, $authentication, $assets );
		$this->custom_dimensions_data_available  = new Custom_Dimensions_Data_Available( $this->transients );
		$this->reset_audiences                   = new Reset_Audiences( $this->user_options );
		$this->audience_settings                 = new Audience_Settings( $this->options );
		$this->site_goals_settings               = new Site_Goals_Settings( $this->user_options );
		$this->site_goals_site_settings          = new Site_Goals_Site_Settings( $this->options );
		$this->audience_utilities                = new Audience_Utilities( $this->audience_settings );
		$this->resource_data_availability_date   = new Resource_Data_Availability_Date( $this->transients, $this->get_settings(), $this->audience_settings );
		$this->advanced_data_breakdowns_settings = new Advanced_Data_Breakdowns_Settings( $this->options );
		$this->measurement_protocol_settings     = new Measurement_Protocol_Settings( new Encrypted_Options( $this->options ) );
		$this->measurement_protocol_secret       = new Measurement_Protocol_Secret(
			$this->get_settings(),
			$this->measurement_protocol_settings,
			function () {
				return $this->get_service( 'analyticsadmin' );
			}
		);
		$this->tracking_exclusions               = new Tracking_Exclusions( $this->get_settings() );
	}

	/**
	 * Registers functionality through WordPress hooks.
	 *
	 * @since 1.30.0
	 * @since 1.101.0 Added a filter hook to add the required `https://www.googleapis.com/auth/tagmanager.readonly` scope for GTE support.
	 * @since 1.190.0 The `googlesitekit_proxy_setup_mode` callback no longer overrides a mode that is already set.
	 * @since 1.193.0 Registers the Measurement Protocol secret setting, which the settings change callback deletes when the property, web data stream or measurement ID changes.
	 * @since 1.194.0 Registers `Server_Events_Guard` and the daily check of the Measurement Protocol secret with the `serverSideEvents` feature flag on, and hooks `Event_Collector::flush()` to `shutdown`.
	 * @since n.e.x.t Registers `Server_Events_Guard`, the server-side event providers, and the daily check of the Measurement Protocol secret with the `serverSideEvents` feature flag on, and hooks `Event_Collector::flush()` to `shutdown`.
	 */
	public function register() {
		$this->register_scopes_hook();
		$this->register_feature_metrics();

		$synchronize_property = new Synchronize_Property(
			$this,
			$this->user_options
		);
		$synchronize_property->register();

		$synchronize_adsense_linked = new Synchronize_AdSenseLinked(
			$this,
			$this->user_options,
			$this->options
		);
		$synchronize_adsense_linked->register();

		$synchronize_ads_linked = new Synchronize_AdsLinked(
			$this,
			$this->user_options
		);
		$synchronize_ads_linked->register();

		$conversion_reporting_provider = new Conversion_Reporting_Provider(
			$this->context,
			$this->settings,
			$this->user_options,
			$this
		);
		$conversion_reporting_provider->register();

		$this->audience_settings->register();
		$this->site_goals_settings->register();
		$this->site_goals_site_settings->register();
		$this->advanced_data_breakdowns_settings->register();
		$this->measurement_protocol_settings->register();

		$sync_measurement_protocol_secret = null;

		if ( Feature_Flags::enabled( 'serverSideEvents' ) ) {
			$conversion_tracking_settings = new Conversion_Tracking_Settings( $this->options );

			$this->server_events_guard = new Server_Events_Guard(
				$this->context,
				$this,
				$conversion_tracking_settings,
				$this->measurement_protocol_secret,
				$this->tracking_exclusions
			);
			$this->server_events_guard->register();

			$sync_measurement_protocol_secret = new Sync_Measurement_Protocol_Secret(
				$this,
				$this->user_options,
				$conversion_tracking_settings,
				$this->measurement_protocol_secret
			);
			$sync_measurement_protocol_secret->register();
			add_action( 'admin_init', array( $sync_measurement_protocol_secret, 'maybe_schedule' ) );

			$this->event_collector = new Event_Collector(
				$this->context,
				$this->get_settings(),
				$this->measurement_protocol_secret,
				new Measurement_Protocol_Client( $this->get_settings(), $this->measurement_protocol_secret ),
				$this->server_events_guard
			);
			// `flush()` can finish the visitor's response, so it runs last: after core ends the output buffers at priority 1, and after other callbacks that print at the end of the page.
			add_action( 'shutdown', array( $this->event_collector, 'flush' ), PHP_INT_MAX );

			$this->server_events_providers = new Server_Events_Providers( $this->context );
			$this->server_events_providers->register( $this->event_collector );
		}

		( new Advanced_Tracking( $this->context ) )->register();

		add_action( 'admin_init', array( $synchronize_property, 'maybe_schedule_synchronize_property' ) );
		add_action( 'admin_init', array( $synchronize_adsense_linked, 'maybe_schedule_synchronize_adsense_linked' ) );
		add_action( 'load-toplevel_page_googlesitekit-dashboard', array( $synchronize_ads_linked, 'maybe_schedule_synchronize_ads_linked' ) );
		add_action( 'admin_init', $this->get_method_proxy( 'handle_provisioning_callback' ) );

		// For non-AMP and AMP.
		add_action( 'wp_head', $this->get_method_proxy( 'print_tracking_opt_out' ), 0 );
		// For Web Stories plugin.
		add_action( 'web_stories_story_head', $this->get_method_proxy( 'print_tracking_opt_out' ), 0 );

		// Analytics 4 tag placement logic.
		add_action( 'template_redirect', array( $this, 'register_tag' ) );

		// Increase the steps parameter in the proxy setup URL query params.
		add_filter( 'googlesitekit_proxy_setup_url_params', $this->get_method_proxy( 'set_setup_url_steps_param' ) );

		$this->audience_settings->on_change(
			function ( $old_value, $new_value ) {
				// Ensure that the resource data availability dates for `availableAudiences` that no longer exist are reset.
				$old_available_audiences = $old_value['availableAudiences'];
				if ( $old_available_audiences ) {
					$old_available_audience_names = array_map(
						function ( $audience ) {
							return $audience['name'];
						},
						$old_available_audiences
					);

					$new_available_audiences      = $new_value['availableAudiences'] ?? array();
					$new_available_audience_names = array_map(
						function ( $audience ) {
							return $audience['name'];
						},
						$new_available_audiences
					);

					$unavailable_audience_names = array_diff( $old_available_audience_names, $new_available_audience_names );

					foreach ( $unavailable_audience_names as $unavailable_audience_name ) {
						$this->resource_data_availability_date->reset_resource_date( $unavailable_audience_name, Resource_Data_Availability_Date::RESOURCE_TYPE_AUDIENCE );
					}
				}
			}
		);

		$this->get_settings()->on_change(
			function ( $old_value, $new_value ) use ( $sync_measurement_protocol_secret ) {
				// Ensure that the data available state is reset when the property ID or measurement ID changes.
				if ( $old_value['propertyID'] !== $new_value['propertyID'] || $old_value['measurementID'] !== $new_value['measurementID'] ) {
					$this->reset_data_available();
					$this->custom_dimensions_data_available->reset_data_available();

					$audience_settings   = $this->audience_settings->get();
					$available_audiences = $audience_settings['availableAudiences'] ?? array();

					$available_audience_names = array_map(
						function ( $audience ) {
							return $audience['name'];
						},
						$available_audiences
					);

					$this->resource_data_availability_date->reset_all_resource_dates( $available_audience_names, $old_value['propertyID'] );
				}

				// Reset property specific settings when propertyID changes.
				if ( $old_value['propertyID'] !== $new_value['propertyID'] ) {
					$this->get_settings()->merge(
						array(
							'adSenseLinked'             => false,
							'adSenseLinkedLastSyncedAt' => 0,
							'adsLinked'                 => false,
							'adsLinkedLastSyncedAt'     => 0,
							'detectedEvents'            => array(),
						)
					);

					$this->audience_settings->delete();

					if ( ! empty( $new_value['propertyID'] ) ) {
						do_action( Synchronize_AdSenseLinked::CRON_SYNCHRONIZE_ADSENSE_LINKED );

						// Reset event detection and new badge events.
						$this->transients->delete( Conversion_Reporting_Events_Sync::DETECTED_EVENTS_TRANSIENT );
						$this->transients->delete( Conversion_Reporting_Events_Sync::LOST_EVENTS_TRANSIENT );
						$this->transients->delete( Conversion_Reporting_New_Badge_Events_Sync::NEW_EVENTS_BADGE_TRANSIENT );

						$this->transients->set( Conversion_Reporting_New_Badge_Events_Sync::SKIP_NEW_BADGE_TRANSIENT, 1 );

						do_action( Conversion_Reporting_Cron::CRON_ACTION );
					}

					// Reset audience specific settings.
					$this->reset_audiences->reset_audience_data();
				}

				// A stored Measurement Protocol secret only works for the web data stream it was created on.
				// So clear it, and schedule the check of the secret to run now.
				if (
					$old_value['propertyID'] !== $new_value['propertyID'] ||
					$old_value['webDataStreamID'] !== $new_value['webDataStreamID'] ||
					$old_value['measurementID'] !== $new_value['measurementID']
				) {
					$this->measurement_protocol_secret->clear();

					if ( $sync_measurement_protocol_secret ) {
						$sync_measurement_protocol_secret->reschedule();
					}
				}

				if ( $this->is_connected() ) {
					$key_metrics_setup_is_widget_area_hidden = new Key_Metrics_Setup_Is_Widget_Area_Hidden( $this->options );
					$key_metrics_setup_is_widget_area_hidden->delete();
				}
			}
		);

		// Reset settings that don't belong to the property or measurement ID being saved.
		//
		// This is not done using the `get_settings()->merge` method because
		// `Module_Settings::merge` doesn't support setting a value to `null`.
		add_filter(
			'pre_update_option_googlesitekit_analytics-4_settings',
			function ( $new_value, $old_value ) {
				if ( $new_value['propertyID'] !== $old_value['propertyID'] ) {
					$new_value['availableCustomDimensions'] = null;
				}

				return $this->reset_stale_google_tag_settings( $new_value, $old_value );
			},
			10,
			2
		);

		add_filter(
			'googlesitekit_auth_scopes',
			function ( array $scopes ) {
				$oauth_client = $this->authentication->get_oauth_client();

				$needs_tagmanager_scope = false;

				$refined_scopes = $this->get_refined_scopes( $scopes );

				if ( $oauth_client->has_sufficient_scopes(
					array_merge(
						$refined_scopes,
						array(
							'https://www.googleapis.com/auth/tagmanager.readonly',
						),
					)
				) ) {
					$needs_tagmanager_scope = true;

					// Ensure the Tag Manager scope is not added as a required scope in the case where the user has
					// granted the Analytics scope but not the Tag Manager scope, in order to allow the GTE-specific
					// Unsatisfied Scopes notification to be displayed without the Additional Permissions Required
					// modal also appearing.
				} elseif ( ! $oauth_client->has_sufficient_scopes(
					$refined_scopes
				) ) {
					$needs_tagmanager_scope = true;
				}

				if ( $needs_tagmanager_scope ) {
					$refined_scopes[] = 'https://www.googleapis.com/auth/tagmanager.readonly';
				}

				return $refined_scopes;
			}
		);

		add_filter( 'googlesitekit_allow_tracking_disabled', $this->get_method_proxy( 'filter_analytics_allow_tracking_disabled' ) );

		// This hook adds the "Set up Google Analytics" step to the Site Kit
		// setup flow, unless the mode is already set.
		//
		// This filter is documented in
		// Core\Authentication\Google_Proxy::get_metadata_fields.
		add_filter(
			'googlesitekit_proxy_setup_mode',
			function ( $original_mode ) {
				return empty( $original_mode ) && ! $this->is_connected()
					? Google_Proxy::SETUP_MODE_ANALYTICS_STEP
					: $original_mode;
			}
		);

		// Preload the path to avoid layout shift for audience setup CTA banner.
		add_filter(
			'googlesitekit_apifetch_preload_paths',
			function ( $routes ) {
				return array_merge(
					$routes,
					array(
						'/' . REST_Routes::REST_ROOT . '/modules/analytics-4/data/audience-settings',
						'/' . REST_Routes::REST_ROOT . '/modules/analytics-4/data/site-goals-settings',
					)
				);
			}
		);

		add_filter(
			'googlesitekit_ads_measurement_connection_checks',
			function ( $checks ) {
				$checks[] = array( $this, 'check_ads_measurement_connection' );
				return $checks;
			},
			20
		);
	}

	/**
	 * Checks if the Analytics 4 module is connected and contributing to Ads measurement.
	 *
	 * Verifies connection status and settings to determine if Ads-related configurations
	 * (AdSense linked or Google Tag Container with AW- destination IDs) exist.
	 *
	 * @since 1.151.0
	 *
	 * @return bool True if Analytics 4 is connected and configured for Ads measurement; false otherwise.
	 */
	public function check_ads_measurement_connection() {
		if ( ! $this->is_connected() ) {
			return false;
		}
		$settings = $this->get_settings()->get();

		if ( $settings['adsLinked'] ) {
			return true;
		}

		foreach ( (array) $settings['googleTagContainerDestinationIDs'] as $destination_id ) {
			if ( 0 === stripos( $destination_id, 'AW-' ) ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * Gets required Google OAuth scopes for the module.
	 *
	 * @since 1.30.0
	 *
	 * @return array List of Google OAuth scopes.
	 */
	public function get_scopes() {
		return array( self::READONLY_SCOPE );
	}

	/**
	 * Checks whether the module is connected.
	 *
	 * A module being connected means that all steps required as part of its activation are completed.
	 *
	 * @since 1.30.0
	 *
	 * @return bool True if module is connected, false otherwise.
	 */
	public function is_connected() {
		$required_keys = array(
			'accountID',
			'propertyID',
			'webDataStreamID',
			'measurementID',
		);

		$options = $this->get_settings()->get();
		foreach ( $required_keys as $required_key ) {
			if ( empty( $options[ $required_key ] ) ) {
				return false;
			}
		}

		return parent::is_connected();
	}

	/**
	 * Sets the steps query parameter for the proxy setup URL.
	 *
	 * @since 1.184.0
	 *
	 * @param array $query_params Query parameters.
	 * @return array
	 */
	protected function set_setup_url_steps_param( $query_params ) {
		$query_params['steps'] = 6;

		return $query_params;
	}

	/**
	 * Cleans up when the module is activated.
	 *
	 * @since 1.107.0
	 */
	public function on_activation() {
		$dismissed_items = new Dismissed_Items( $this->user_options );
		$dismissed_items->remove( 'key-metrics-connect-ga4-cta-widget' );
	}

	/**
	 * Cleans up when the module is deactivated.
	 *
	 * @since 1.30.0
	 * @since 1.193.0 Deletes the stored Measurement Protocol secret.
	 * @since 1.194.0 Clears the daily check of the Measurement Protocol secret.
	 */
	public function on_deactivation() {
		// We need to reset the resource data availability dates before deleting the settings.
		// This is because the property ID and the audience resource names are pulled from settings.
		$this->resource_data_availability_date->reset_all_resource_dates();
		$this->get_settings()->delete();
		$this->reset_data_available();
		$this->custom_dimensions_data_available->reset_data_available();
		$this->reset_audiences->reset_audience_data();
		$this->audience_settings->delete();
		$this->site_goals_settings->delete();
		$this->advanced_data_breakdowns_settings->delete();
		$this->measurement_protocol_settings->delete();
		wp_clear_scheduled_hook( Sync_Measurement_Protocol_Secret::CRON_ACTION );
	}

	/**
	 * Gets the Measurement_Protocol_Secret instance.
	 *
	 * @since 1.193.0
	 *
	 * @return Measurement_Protocol_Secret Measurement_Protocol_Secret instance.
	 */
	public function get_measurement_protocol_secret() {
		return $this->measurement_protocol_secret;
	}

	/**
	 * Gets the Tracking_Exclusions instance.
	 *
	 * @since 1.194.0
	 *
	 * @return Tracking_Exclusions Tracking_Exclusions instance.
	 */
	public function get_tracking_exclusions() {
		return $this->tracking_exclusions;
	}

	/**
	 * Gets the Server_Events_Guard instance.
	 *
	 * @since 1.194.0
	 *
	 * @return Server_Events_Guard|null Server_Events_Guard instance, or null while the `serverSideEvents` feature flag is off.
	 */
	public function get_server_events_guard() {
		return $this->server_events_guard;
	}

	/**
	 * Gets the Event_Collector instance.
	 *
	 * @since 1.194.0
	 *
	 * @return Event_Collector|null Event_Collector instance, or null while the `serverSideEvents` feature flag is off.
	 */
	public function get_event_collector() {
		return $this->event_collector;
	}

	/**
	 * Gets the Server_Events_Providers instance.
	 *
	 * @since n.e.x.t
	 *
	 * @return Server_Events_Providers|null Server_Events_Providers instance, or null while the `serverSideEvents` feature flag is off.
	 */
	public function get_server_events_providers() {
		return $this->server_events_providers;
	}

	/**
	 * Checks whether the AdSense module is connected.
	 *
	 * @since 1.121.0
	 *
	 * @return bool True if AdSense is connected, false otherwise.
	 */
	private function is_adsense_connected() {
		$adsense_settings = ( new AdSense_Settings( $this->options ) )->get();

		if ( empty( $adsense_settings['accountSetupComplete'] ) || empty( $adsense_settings['siteSetupComplete'] ) ) {
			return false;
		}

		return true;
	}

	/**
	 * Gets an array of debug field definitions.
	 *
	 * @since 1.30.0
	 * @since n.e.x.t Adds the Measurement Protocol secret and server event provider fields with the `serverSideEvents` feature flag on.
	 *
	 * @return array
	 */
	public function get_debug_fields() {
		$settings = $this->get_settings()->get();

		$debug_fields = array(
			'analytics_4_account_id'                  => array(
				'label' => __( 'Analytics: Account ID', 'google-site-kit' ),
				'value' => $settings['accountID'],
				'debug' => Debug_Data::redact_debug_value( $settings['accountID'] ),
			),
			'analytics_4_property_id'                 => array(
				'label' => __( 'Analytics: Property ID', 'google-site-kit' ),
				'value' => $settings['propertyID'],
				'debug' => Debug_Data::redact_debug_value( $settings['propertyID'], 7 ),
			),
			'analytics_4_web_data_stream_id'          => array(
				'label' => __( 'Analytics: Web data stream ID', 'google-site-kit' ),
				'value' => $settings['webDataStreamID'],
				'debug' => Debug_Data::redact_debug_value( $settings['webDataStreamID'] ),
			),
			'analytics_4_measurement_id'              => array(
				'label' => __( 'Analytics: Measurement ID', 'google-site-kit' ),
				'value' => $settings['measurementID'],
				'debug' => Debug_Data::redact_debug_value( $settings['measurementID'] ),
			),
			'analytics_4_use_snippet'                 => array(
				'label' => __( 'Analytics: Snippet placed', 'google-site-kit' ),
				'value' => $settings['useSnippet'] ? __( 'Yes', 'google-site-kit' ) : __( 'No', 'google-site-kit' ),
				'debug' => $settings['useSnippet'] ? 'yes' : 'no',
			),
			'analytics_4_available_custom_dimensions' => array(
				'label' => __( 'Analytics: Available Custom Dimensions', 'google-site-kit' ),
				'value' => empty( $settings['availableCustomDimensions'] )
					? __( 'None', 'google-site-kit' )
					: join(
						/* translators: used between list items, there is a space after the comma */
						__( ', ', 'google-site-kit' ),
						$settings['availableCustomDimensions']
					),
				'debug' => empty( $settings['availableCustomDimensions'] )
					? 'none'
					: join( ', ', $settings['availableCustomDimensions'] ),
			),
			'analytics_4_ads_linked'                  => array(
				'label' => __( 'Analytics: Ads Linked', 'google-site-kit' ),
				'value' => $settings['adsLinked'] ? __( 'Connected', 'google-site-kit' ) : __( 'Not connected', 'google-site-kit' ),
				'debug' => $settings['adsLinked'],
			),
			'analytics_4_ads_linked_last_synced_at'   => array(
				'label' => __( 'Analytics: Ads Linked Last Synced At', 'google-site-kit' ),
				'value' => $settings['adsLinkedLastSyncedAt'] ? gmdate( 'Y-m-d H:i:s', $settings['adsLinkedLastSyncedAt'] ) : __( 'Never synced', 'google-site-kit' ),
				'debug' => $settings['adsLinkedLastSyncedAt'],
			),
		);

		if ( $this->is_adsense_connected() ) {
			$debug_fields['analytics_4_adsense_linked'] = array(
				'label' => __( 'Analytics: AdSense Linked', 'google-site-kit' ),
				'value' => $settings['adSenseLinked'] ? __( 'Connected', 'google-site-kit' ) : __( 'Not connected', 'google-site-kit' ),
				'debug' => Debug_Data::redact_debug_value( $settings['adSenseLinked'] ),
			);

			$debug_fields['analytics_4_adsense_linked_last_synced_at'] = array(
				'label' => __( 'Analytics: AdSense Linked Last Synced At', 'google-site-kit' ),
				'value' => $settings['adSenseLinkedLastSyncedAt'] ? gmdate( 'Y-m-d H:i:s', $settings['adSenseLinkedLastSyncedAt'] ) : __( 'Never synced', 'google-site-kit' ),
				'debug' => Debug_Data::redact_debug_value( $settings['adSenseLinkedLastSyncedAt'] ),
			);
		}

		// Return the SITE_KIT_AUDIENCE audiences.
		$available_audiences = $this->audience_settings->get()['availableAudiences'] ?? array();
		$site_kit_audiences  = $this->audience_utilities->get_site_kit_audiences( $available_audiences );

		$debug_fields['analytics_4_site_kit_audiences'] = array(
			'label' => __( 'Analytics: Site created audiences', 'google-site-kit' ),
			'value' => empty( $site_kit_audiences )
				? __( 'None', 'google-site-kit' )
				: join(
					/* translators: used between list items, there is a space after the comma */
					__( ', ', 'google-site-kit' ),
					$site_kit_audiences
				),
			'debug' => empty( $site_kit_audiences )
				? 'none'
				: join( ', ', $site_kit_audiences ),
		);

		$active_widget_slugs = $this->site_goals_site_settings->get()['activeWidgets'] ?? array();
		$widget_names        = array(
			'ecommerce' => __( 'Online store performance', 'google-site-kit' ),
			'lead'      => __( 'Lead generation performance', 'google-site-kit' ),
		);
		$widget_labels       = array();
		foreach ( $active_widget_slugs as $slug ) {
			if ( isset( $widget_names[ $slug ] ) ) {
				$widget_labels[] = $widget_names[ $slug ];
			}
		}

		$debug_fields['analytics_4_site_goals_widgets'] = array(
			'label' => __( 'Analytics: Site Goal Widgets', 'google-site-kit' ),
			'value' => empty( $widget_labels )
				? __( 'None', 'google-site-kit' )
				: join(
					/* translators: used between list items, there is a space after the comma */
					__( ', ', 'google-site-kit' ),
					$widget_labels
				),
			'debug' => empty( $active_widget_slugs )
				? 'none'
				: join( ', ', $active_widget_slugs ),
		);

		if ( Feature_Flags::enabled( 'serverSideEvents' ) ) {
			$secret_status        = $this->measurement_protocol_secret->get_status();
			$secret_status_labels = array(
				'set'          => __( 'Set', 'google-site-kit' ),
				'other-stream' => __( 'Set for a different property or web data stream', 'google-site-kit' ),
				'not-set'      => __( 'Not set', 'google-site-kit' ),
			);

			$debug_fields['analytics_4_measurement_protocol_secret'] = array(
				'label' => __( 'Analytics: Measurement Protocol secret', 'google-site-kit' ),
				'value' => $secret_status_labels[ $secret_status ],
				'debug' => $secret_status,
			);

			$provider_event_names = array();
			foreach ( $this->server_events_providers->get_active_providers() as $slug => $provider ) {
				$provider_event_names[ $slug ] = $provider->get_debug_data();
			}

			$debug_fields['analytics_4_server_event_providers'] = array(
				'label' => __( 'Analytics: Server event providers', 'google-site-kit' ),
				'value' => $provider_event_names,
			);
		}

		return $debug_fields;
	}

	/**
	 * Gets an array of internal feature metrics.
	 *
	 * @since 1.163.0
	 * @since n.e.x.t Adds the Measurement Protocol secret and server event provider metrics with the `serverSideEvents` feature flag on.
	 *
	 * @return array
	 */
	public function get_feature_metrics() {
		$settings = $this->get_settings()->get();

		$feature_metrics = array(
			'audseg_setup_completed'              => (bool) $this->audience_settings->get()['audienceSegmentationSetupCompletedBy'],
			'audseg_audience_count'               => count( $this->audience_settings->get()['availableAudiences'] ?? array() ),
			'analytics_adsense_linked'            => $this->is_adsense_connected() && $settings['adSenseLinked'],
			'conversion_tracking_detected_events' => $settings['detectedEvents'] ?? array(),
			'site_goals_widgets'                  => $this->site_goals_site_settings->get()['activeWidgets'] ?? array(),
			'custom_dimensions'                   => $settings['availableCustomDimensions'] ?: array(),
		);

		if ( Feature_Flags::enabled( 'serverSideEvents' ) ) {
			$feature_metrics['mp_secret_configured']    = 'set' === $this->measurement_protocol_secret->get_status();
			$feature_metrics['mp_secret_source']        = $this->measurement_protocol_secret->get_source();
			$feature_metrics['server_events_providers'] = array_keys( $this->server_events_providers->get_active_providers() );
		}

		return $feature_metrics;
	}

	/**
	 * Gets map of datapoint to definition data for each.
	 *
	 * @since 1.30.0
	 * @since 1.191.0 Registers `GET:plain-permalink-top-posts` with the `freshData` feature flag on.
	 * @since 1.192.0 Always registers `GET:plain-permalink-top-posts`.
	 * @since 1.193.0 Registers `POST:conversion-insights` and `GET:conversion-insights` with the `siteGoalsInsights` feature flag on.
	 * @since 1.194.0 Registers `POST:acknowledge-user-data-collection` and `POST:create-measurement-protocol-secret` with the `serverSideEvents` feature flag on, `POST:conversion-insights-feedback` with the `siteGoalsInsights` feature flag on, and `POST:benchmarking-insight-feedback` with the `typicalTraffic` feature flag on.
	 *
	 * @return array Map of datapoints to their definitions.
	 */
	protected function get_datapoint_definitions() {
		if ( $this->datapoints ) {
			return $this->datapoints;
		}

		$this->datapoints = array(
			'GET:account-summaries'                       => new Get_Account_Summaries(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin' );
					},
				)
			),
			'GET:accounts'                                => new Get_Accounts(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin' );
					},
				)
			),
			'GET:ads-links'                               => new Get_Ads_Links(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin' );
					},
				)
			),
			'GET:adsense-links'                           => new Get_Adsense_Links(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin-v1alpha' );
					},
				)
			),
			'GET:container-lookup'                        => new Get_Container_Lookup(
				array(
					'service' => function () {
						return $this->get_service( 'tagmanager' );
					},
					'scopes'  => array(
						'https://www.googleapis.com/auth/tagmanager.readonly',
					),
				)
			),
			'GET:container-destinations'                  => new Get_Container_Destinations(
				array(
					'service' => function () {
						return $this->get_service( 'tagmanager' );
					},
					'scopes'  => array(
						'https://www.googleapis.com/auth/tagmanager.readonly',
					),
				)
			),
			'GET:key-events'                              => new Get_Key_Events(
				array(
					'service'  => function () {
						return $this->get_service( 'analyticsadmin' );
					},
					'settings' => $this->get_settings(),
				)
			),
			'POST:create-account-ticket'                  => new Create_Account_Ticket(
				array(
					'credentials'               => $this->authentication->credentials()->get(),
					'provisioning_redirect_uri' => $this->get_provisioning_redirect_uri(),
					'service'                   => function () {
						return $this->get_service( 'analyticsprovisioning' );
					},
					'scopes'                    => array( self::EDIT_SCOPE ),
					'request_scopes_message'    => __( 'You’ll need to grant Site Kit permission to create a new Analytics account on your behalf.', 'google-site-kit' ),
				),
			),
			'GET:google-tag-settings'                     => new Get_Google_Tag_Settings(
				array(
					'service' => function () {
						return $this->get_service( 'tagmanager' );
					},
					'scopes'  => array(
						'https://www.googleapis.com/auth/tagmanager.readonly',
					),
				)
			),
			'POST:create-property'                        => new Create_Property(
				array(
					'reference_site_url'     => $this->context->get_reference_site_url(),
					'service'                => function () {
						return $this->get_service( 'analyticsadmin' );
					},
					'scopes'                 => array( self::EDIT_SCOPE ),
					'request_scopes_message' => __( 'You’ll need to grant Site Kit permission to create a new Analytics property on your behalf.', 'google-site-kit' ),
				)
			),
			'POST:create-webdatastream'                   => new Create_Webdatastream(
				array(
					'reference_site_url'     => $this->context->get_reference_site_url(),
					'service'                => function () {
						return $this->get_service( 'analyticsadmin' );
					},
					'scopes'                 => array( self::EDIT_SCOPE ),
					'request_scopes_message' => __( 'You’ll need to grant Site Kit permission to create a new Analytics web data stream for this site on your behalf.', 'google-site-kit' ),
				)
			),
			'GET:properties'                              => new Get_Properties(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin' );
					},
				)
			),
			'GET:property'                                => new Get_Property(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin' );
					},
				)
			),
			'GET:has-property-access'                     => new Get_Has_Property_Access(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsdata' );
					},
				)
			),
			'GET:report'                                  => new Get_Report(
				array(
					'service'           => function () {
						return $this->get_service( 'analyticsdata' );
					},
					'settings'          => $this->get_settings(),
					'context'           => $this->context,
					'is_shared_request' => function ( Datapoint $datapoint ) {
						return $this->is_shared_datapoint_request( $datapoint );
					},
				),
			),
			'GET:batch-report'                            => new Get_Batch_Report(
				array(
					'service'           => function () {
						return $this->get_service( 'analyticsdata' );
					},
					'settings'          => $this->get_settings(),
					'context'           => $this->context,
					'is_shared_request' => function ( Datapoint $datapoint ) {
						return $this->is_shared_datapoint_request( $datapoint );
					},
				),
			),
			'GET:webdatastreams'                          => new Get_Webdatastreams(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin' );
					},
				)
			),
			'GET:webdatastreams-batch'                    => new Get_Webdatastreams_Batch(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin' );
					},
				)
			),
			'GET:enhanced-measurement-settings'           => new Get_Enhanced_Measurement_Settings(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin-v1alpha' );
					},
				)
			),
			'POST:enhanced-measurement-settings'          => new Update_Enhanced_Measurement_Settings(
				array(
					'service'                => function () {
						return $this->get_service( 'analyticsadmin-v1alpha' );
					},
					'scopes'                 => array( self::EDIT_SCOPE ),
					'request_scopes_message' => __( 'You’ll need to grant Site Kit permission to update enhanced measurement settings for this Analytics web data stream on your behalf.', 'google-site-kit' ),
				)
			),
			'POST:create-custom-dimension'                => new Create_Custom_Dimension(
				array(
					'service'                => function () {
						return $this->get_service( 'analyticsadmin' );
					},
					'scopes'                 => array( self::EDIT_SCOPE ),
					'request_scopes_message' => __( 'You’ll need to grant Site Kit permission to create a new Analytics custom dimension on your behalf.', 'google-site-kit' ),
				)
			),
			'GET:custom-dimensions'                       => new Get_Custom_Dimensions(
				array(
					'service' => function () {
						return $this->get_service( 'analyticsadmin' );
					},
				)
			),
			'POST:sync-custom-dimensions'                 => new Sync_Custom_Dimensions(
				array(
					'service'                          => function () {
						return $this->get_service( 'analyticsadmin' );
					},
					'settings'                         => $this->get_settings(),
					'custom_dimensions_data_available' => $this->custom_dimensions_data_available,
				)
			),
			'POST:custom-dimension-data-available'        => new Save_Custom_Dimension_Data_Available(
				array(
					'custom_dimensions_data_available' => $this->custom_dimensions_data_available,
				)
			),
			'POST:set-google-tag-id-mismatch'             => new Set_Google_Tag_ID_Mismatch(
				array(
					'transients' => $this->transients,
				)
			),
			'POST:set-is-web-data-stream-unavailable'     => new Set_Is_Web_Data_Stream_Unavailable(
				array(
					'transients' => $this->transients,
					'settings'   => $this->get_settings(),
				)
			),
			'POST:create-audience'                        => new Create_Audience(
				array(
					'settings'               => $this->get_settings(),
					'service'                => function () {
						return $this->get_analyticsadminv1alpha_service();
					},
					'scopes'                 => array( self::EDIT_SCOPE ),
					'request_scopes_message' => __( 'You’ll need to grant Site Kit permission to create new audiences for your Analytics property on your behalf.', 'google-site-kit' ),
				)
			),
			'POST:save-resource-data-availability-date'   => new Save_Resource_Data_Availability_Date(
				array(
					'resource_data_availability_date' => $this->resource_data_availability_date,
				)
			),
			'POST:sync-audiences'                         => new Sync_Audiences(
				array(
					'authentication'     => $this->authentication,
					'settings'           => $this->get_settings(),
					'audience_utilities' => $this->audience_utilities,
					'service'            => function () {
						return $this->get_analyticsadminv1alpha_service();
					},
				)
			),
			'GET:audience-settings'                       => new Get_Audience_Settings(
				array(
					'audience_settings' => $this->audience_settings,
					'service'           => '',
				)
			),
			'POST:save-audience-settings'                 => new Save_Audience_Settings(
				array(
					'audience_settings' => $this->audience_settings,
					'service'           => '',
				)
			),
			'GET:site-goals-settings'                     => new Get_Site_Goals_Settings(
				array(
					'site_goals_settings'      => $this->site_goals_settings,
					'site_goals_site_settings' => $this->site_goals_site_settings,
					'service'                  => '',
				)
			),
			'POST:save-site-goals-settings'               => new Save_Site_Goals_Settings(
				array(
					'site_goals_settings' => $this->site_goals_settings,
					'service'             => '',
				)
			),
			'POST:remove-site-goals-widget'               => new Remove_Site_Goals_Widget(
				array(
					'site_goals_settings'      => $this->site_goals_settings,
					'site_goals_site_settings' => $this->site_goals_site_settings,
					'context'                  => $this->context,
				)
			),
			'GET:advanced-data-breakdowns-settings'       => new Get_Advanced_Data_Breakdowns_Settings(
				array(
					'advanced_data_breakdowns_settings' => $this->advanced_data_breakdowns_settings,
					'service'                           => '',
				)
			),
			'POST:save-advanced-data-breakdowns-settings' => new Save_Advanced_Data_Breakdowns_Settings(
				array(
					'advanced_data_breakdowns_settings' => $this->advanced_data_breakdowns_settings,
					'service'                           => '',
				)
			),
			'GET:form-metadata'                           => new Get_Form_Metadata(
				array(
					'service' => '',
				)
			),
			'GET:benchmarking-data'                       => new Get_Benchmarking_Data(
				array(
					'module'                           => $this,
					'custom_dimensions_data_available' => $this->custom_dimensions_data_available,
				)
			),
		);

		$insight_definition = array(
			'google_proxy' => $this->authentication->get_google_proxy(),
			'credentials'  => $this->authentication->credentials(),
		);

		if ( Feature_Flags::enabled( 'typicalTraffic' ) ) {
			$benchmarking_insight_definition = array_merge( $insight_definition, array( 'insight_reader' => new Benchmarking_Insight_Reader() ) );

			$this->datapoints['POST:benchmarking-insight']          = new Create_Benchmarking_Insight( $benchmarking_insight_definition );
			$this->datapoints['GET:benchmarking-insight']           = new Get_AI_Insight_Operation( $benchmarking_insight_definition );
			$this->datapoints['POST:benchmarking-insight-feedback'] = new Create_AI_Insight_Feedback(
				array_merge(
					$insight_definition,
					array(
						'feature'       => 'benchmarking',
						'insight_parts' => array( 'analysis', 'driver' ),
					)
				)
			);
		}

		if ( Feature_Flags::enabled( 'siteGoalsInsights' ) ) {
			$conversion_insight_definition = array_merge( $insight_definition, array( 'insight_reader' => new Conversion_Insight_Reader() ) );

			$this->datapoints['GET:conversion-insights']           = new Get_AI_Insight_Operation( $conversion_insight_definition );
			$this->datapoints['POST:conversion-insights-feedback'] = new Create_AI_Insight_Feedback( array_merge( $insight_definition, array( 'feature' => 'conversion' ) ) );
			$this->datapoints['POST:conversion-insights']          = new Create_Conversion_Insight(
				array_merge(
					$conversion_insight_definition,
					array(
						'module'  => $this,
						'context' => $this->context,
					)
				)
			);
		}

		if ( Feature_Flags::enabled( 'serverSideEvents' ) ) {
			$this->datapoints['POST:acknowledge-user-data-collection'] = new Acknowledge_User_Data_Collection(
				array(
					'settings'               => $this->get_settings(),
					'service'                => function () {
						return $this->get_service( 'analyticsadmin' );
					},
					'scopes'                 => array( self::EDIT_SCOPE ),
					'request_scopes_message' => __( 'You’ll need to grant Site Kit permission to acknowledge user data collection for this Analytics property on your behalf.', 'google-site-kit' ),
				)
			);

			$this->datapoints['POST:create-measurement-protocol-secret'] = new Create_Measurement_Protocol_Secret(
				array(
					'settings'                    => $this->get_settings(),
					'measurement_protocol_secret' => $this->measurement_protocol_secret,
					'service'                     => '',
					'scopes'                      => array( self::EDIT_SCOPE ),
					'request_scopes_message'      => __( 'You’ll need to grant Site Kit permission to create a Measurement Protocol secret on your behalf.', 'google-site-kit' ),
				)
			);
		}

		$this->datapoints['GET:plain-permalink-top-posts'] = new Get_Plain_Permalink_Top_Posts(
			array(
				'service'           => function () {
					return $this->get_service( 'analyticsdata' );
				},
				'settings'          => $this->get_settings(),
				'context'           => $this->context,
				'is_shared_request' => function ( Datapoint $datapoint ) {
					return $this->is_shared_datapoint_request( $datapoint );
				},
				'top_posts'         => new Plain_Permalink_Top_Posts( $this->context ),
			)
		);

		return $this->datapoints;
	}

	/**
	 * Creates a new property for provided account.
	 *
	 * @since 1.35.0
	 * @since 1.98.0 Added `$options` parameter.
	 *
	 * @param string $account_id Account ID.
	 * @param array  $options {
	 *     Property options.
	 *
	 *     @type string $displayName Display name.
	 *     @type string $timezone    Timezone.
	 * }
	 * @return Google_Service_GoogleAnalyticsAdmin_GoogleAnalyticsAdminV1betaProperty A new property.
	 */
	private function create_property( $account_id, $options = array() ) {
		if ( ! empty( $options['displayName'] ) ) {
			$display_name = sanitize_text_field( $options['displayName'] );
		} else {
			$display_name = URL::parse( $this->context->get_reference_site_url(), PHP_URL_HOST );
		}

		if ( ! empty( $options['timezone'] ) ) {
			$timezone = $options['timezone'];
		} else {
			$timezone = get_option( 'timezone_string' ) ?: 'UTC';
		}

		$property = new Google_Service_GoogleAnalyticsAdmin_GoogleAnalyticsAdminV1betaProperty();
		$property->setParent( self::normalize_account_id( $account_id ) );
		$property->setDisplayName( $display_name );
		$property->setTimeZone( $timezone );

		return $this->get_service( 'analyticsadmin' )->properties->create( $property );
	}

	/**
	 * Creates a new web data stream for provided property.
	 *
	 * @since 1.35.0
	 * @since 1.98.0 Added `$options` parameter.
	 *
	 * @param string $property_id Property ID.
	 * @param array  $options {
	 *     Web data stream options.
	 *
	 *     @type string $displayName Display name.
	 * }
	 * @return GoogleAnalyticsAdminV1betaDataStream A new web data stream.
	 */
	private function create_webdatastream( $property_id, $options = array() ) {
		$site_url = $this->context->get_reference_site_url();

		if ( ! empty( $options['displayName'] ) ) {
			$display_name = sanitize_text_field( $options['displayName'] );
		} else {
			$display_name = URL::parse( $site_url, PHP_URL_HOST );
		}

		$data = new GoogleAnalyticsAdminV1betaDataStreamWebStreamData();
		$data->setDefaultUri( $site_url );

		$datastream = new GoogleAnalyticsAdminV1betaDataStream();
		$datastream->setDisplayName( $display_name );
		$datastream->setType( 'WEB_DATA_STREAM' );
		$datastream->setWebStreamData( $data );

		/* @var Google_Service_GoogleAnalyticsAdmin $analyticsadmin phpcs:ignore Squiz.PHP.CommentedOutCode.Found */
		$analyticsadmin = $this->get_service( 'analyticsadmin' );

		return $analyticsadmin
			->properties_dataStreams // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
			->create(
				self::normalize_property_id( $property_id ),
				$datastream
			);
	}

	/**
	 * Outputs the user tracking opt-out script.
	 *
	 * This script opts out of all Google Analytics tracking, for all measurement IDs, regardless of implementation.
	 * E.g. via Tag Manager, etc.
	 *
	 * @since 1.5.0
	 * @since 1.121.0 Migrated from the Analytics (UA) class and adapted to only work for GA4 properties.
	 * @link https://developers.google.com/analytics/devguides/collection/analyticsjs/user-opt-out
	 */
	private function print_tracking_opt_out() {
		$settings    = $this->get_settings()->get();
		$account_id  = $settings['accountID'];
		$property_id = $settings['propertyID'];

		if ( ! $this->get_tracking_exclusions()->is_disabled() ) {
			return;
		}

		if ( $this->context->is_amp() ) : ?>
<!-- <?php esc_html_e( 'Google Analytics AMP opt-out snippet added by Site Kit', 'google-site-kit' ); ?> -->
<meta name="ga-opt-out" content="" id="__gaOptOutExtension">
<!-- <?php esc_html_e( 'End Google Analytics AMP opt-out snippet added by Site Kit', 'google-site-kit' ); ?> -->
<?php else : ?>
<!-- <?php esc_html_e( 'Google Analytics opt-out snippet added by Site Kit', 'google-site-kit' ); ?> -->
	<?php
			// Opt-out should always use the measurement ID, even when using a GT tag.
			$tag_id = $this->get_measurement_id();
	if ( ! empty( $tag_id ) ) {
		BC_Functions::wp_print_inline_script_tag( sprintf( 'window["ga-disable-%s"] = true;', esc_attr( $tag_id ) ) );
	}
	?>
	<?php do_action( 'googlesitekit_analytics_tracking_opt_out', $property_id, $account_id ); ?>
<!-- <?php esc_html_e( 'End Google Analytics opt-out snippet added by Site Kit', 'google-site-kit' ); ?> -->
	<?php
		endif;
	}

	/**
	 * Handles the provisioning callback after the user completes the terms of service.
	 *
	 * @since 1.9.0
	 * @since 1.98.0 Extended to handle callback from Admin API (no UA entities).
	 * @since 1.121.0 Migrated method from original Analytics class to Analytics_4 class.
	 * @since 1.187.0 Added nonce verification and required a stored account ticket ID.
	 * @since n.e.x.t Kept the `featureDiscoverySetup` query parameter on the redirect URLs.
	 */
	protected function handle_provisioning_callback() {
		if ( defined( 'WP_CLI' ) && WP_CLI ) {
			return;
		}

		if ( ! current_user_can( Permissions::MANAGE_OPTIONS ) ) {
			return;
		}

		$input = $this->context->input();

		if ( ! $input->filter( INPUT_GET, 'gatoscallback' ) ) {
			return;
		}

		// `show_progress` is set on the provisioning redirect URI by `Create_Account_Ticket`
		// when the user is in the initial setup flow, and is therefore present on the callback
		// URL when applicable.
		$show_progress = (bool) $input->filter( INPUT_GET, 'show_progress' );

		// `feature_discovery_setup` is set on the provisioning redirect URI by `Create_Account_Ticket`
		// when the Feature Discovery hub launched the setup, and names the feature being set up.
		$feature_discovery_setup = sanitize_key( $input->filter( INPUT_GET, 'feature_discovery_setup' ) ?? '' );

		// Verify the nonce added to the provisioning redirect URI by
		// `Create_Account_Ticket`, which confirms this user started the flow.
		$nonce = $input->filter( INPUT_GET, 'nonce' ) ?? '';

		if ( ! wp_verify_nonce( $nonce, self::PROVISION_ACCOUNT_TICKET_NONCE_ACTION ) ) {
			wp_safe_redirect(
				$this->get_provisioning_callback_error_redirect_url( 'invalid_nonce', $show_progress, $feature_discovery_setup )
			);
			exit;
		}

		// Next check that the accountTicketId matches one stored for the user.
		// This is always provided, even in the event of an error.
		$account_ticket_id = htmlspecialchars( $input->filter( INPUT_GET, 'accountTicketId' ) ?? '', ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401 );
		// The create-account-ticket request stores the created account ticket in a transient before
		// sending the user off to the terms of service page.
		$account_ticket_transient_key = self::PROVISION_ACCOUNT_TICKET_ID . '::' . get_current_user_id();
		$account_ticket_params        = $this->transients->get( $account_ticket_transient_key );
		$account_ticket               = new Account_Ticket( $account_ticket_params );

		// Backwards compat for previous storage type which stored ID only.
		// Only a non-empty scalar value represents a stored ticket ID.
		if ( is_scalar( $account_ticket_params ) && ! empty( $account_ticket_params ) ) {
			$account_ticket->set_id( $account_ticket_params );
		}

		// The user must have a ticket in progress, and the given ID must match it.
		if (
			empty( $account_ticket_id )
			|| empty( $account_ticket->get_id() )
			|| $account_ticket->get_id() !== $account_ticket_id
		) {
			wp_safe_redirect(
				$this->get_provisioning_callback_error_redirect_url( 'account_ticket_id_mismatch', $show_progress, $feature_discovery_setup )
			);
			exit;
		}

		// Next, check for a returned error.
		$error = $input->filter( INPUT_GET, 'error' );
		if ( ! empty( $error ) ) {
			wp_safe_redirect(
				$this->get_provisioning_callback_error_redirect_url( htmlspecialchars( $error, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401 ), $show_progress, $feature_discovery_setup )
			);
			exit;
		}

		// As the account has been created without an error, we can safely delete the transient.
		$this->transients->delete( $account_ticket_transient_key );

		$account_id = htmlspecialchars( $input->filter( INPUT_GET, 'accountId' ) ?? '', ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401 );

		if ( empty( $account_id ) ) {
			wp_safe_redirect(
				$this->get_provisioning_callback_error_redirect_url( 'callback_missing_parameter', $show_progress, $feature_discovery_setup )
			);
			exit;
		}

		$new_settings = array();

		// At this point, account creation was successful.
		$new_settings['accountID'] = $account_id;

		$this->get_settings()->merge( $new_settings );

		$this->provision_property_webdatastream( $account_id, $account_ticket );

		wp_safe_redirect(
			$this->context->admin_url(
				'key-metrics-setup',
				array(
					'showProgress'          => $show_progress ? 'true' : null,
					'featureDiscoverySetup' => $feature_discovery_setup ? $feature_discovery_setup : null,
				)
			)
		);
		exit;
	}

	/**
	 * Builds the redirect URL for an error encountered during the Analytics
	 * account provisioning callback.
	 *
	 * The user is redirected back to the Analytics setup screen so the error can
	 * be surfaced inline.
	 *
	 * @since 1.180.0
	 * @since n.e.x.t Added the `$feature_discovery_setup` parameter.
	 *
	 * @param string $error_code              The error code to surface.
	 * @param bool   $show_progress           Whether the initial setup flow's progress
	 *                                        bar should be retained on the redirect URL.
	 * @param string $feature_discovery_setup Optional. Slug of the feature the Feature Discovery
	 *                                        hub launched the setup for. Default empty string.
	 * @return string The URL to redirect to.
	 */
	private function get_provisioning_callback_error_redirect_url( $error_code, $show_progress, $feature_discovery_setup = '' ) {
		// If the account creation was triggered from the settings edit screen,
		// redirect back to the settings edit screen with the error code.
		if ( $this->is_connected() ) {
			return add_query_arg(
				array(
					'accountCreationErrorCode' => $error_code,
				),
				$this->context->admin_url( 'settings' )
			) . '#connected-services/analytics-4/edit';
		}

		$args = array(
			'slug'                     => 'analytics-4',
			'reAuth'                   => 'true',
			'accountCreationErrorCode' => $error_code,
		);

		if ( $show_progress ) {
			$args['showProgress'] = 'true';
		}

		if ( $feature_discovery_setup ) {
			$args['featureDiscoverySetup'] = $feature_discovery_setup;
		}

		return $this->context->admin_url( 'dashboard', $args );
	}

	/**
	 * Provisions new GA4 property and web data stream for provided account.
	 *
	 * @since 1.35.0
	 * @since 1.98.0 Added $account_ticket.
	 *
	 * @param string         $account_id     Account ID.
	 * @param Account_Ticket $account_ticket Account ticket instance.
	 */
	private function provision_property_webdatastream( $account_id, $account_ticket ) {
		// Reset the current GA4 settings.
		$this->get_settings()->merge(
			array(
				'propertyID'      => '',
				'webDataStreamID' => '',
				'measurementID'   => '',
			)
		);

		$property = $this->create_property(
			$account_id,
			array(
				'displayName' => $account_ticket->get_property_name(),
				'timezone'    => $account_ticket->get_timezone(),
			)
		);
		$property = self::filter_property_with_ids( $property );

		if ( empty( $property->_id ) ) {
			return;
		}

		$create_time    = isset( $property->createTime ) ? $property->createTime : ''; // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
		$create_time_ms = 0;
		if ( $create_time ) {
			$create_time_ms = Synchronize_Property::convert_time_to_unix_ms( $create_time );
		}

		$this->get_settings()->merge(
			array(
				'propertyID'         => $property->_id,
				'propertyCreateTime' => $create_time_ms,
			)
		);

		$web_datastream = $this->create_webdatastream(
			$property->_id,
			array(
				'displayName' => $account_ticket->get_data_stream_name(),
			)
		);
		$web_datastream = self::filter_webdatastream_with_ids( $web_datastream );

		if ( empty( $web_datastream->_id ) ) {
			return;
		}

		$measurement_id = $web_datastream->webStreamData->measurementId; // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase

		$this->get_settings()->merge(
			array(
				'webDataStreamID' => $web_datastream->_id,
				'measurementID'   => $measurement_id,
			)
		);

		if ( $account_ticket->get_enhanced_measurement_stream_enabled() ) {
			$this->set_data(
				'enhanced-measurement-settings',
				array(
					'propertyID'                  => $property->_id,
					'webDataStreamID'             => $web_datastream->_id,
					'enhancedMeasurementSettings' => array(
						// We can hardcode this to `true` here due to the conditional invocation.
						'streamEnabled' => true,
					),
				)
			);
		}

		$this->sync_google_tag_settings();
	}

	/**
	 * Syncs Google tag settings for the currently configured measurementID.
	 *
	 * @since 1.102.0
	 */
	protected function sync_google_tag_settings() {
		$settings       = $this->get_settings();
		$measurement_id = $settings->get()['measurementID'];

		if ( ! $measurement_id ) {
			return;
		}

		$google_tag_settings = $this->get_data( 'google-tag-settings', array( 'measurementID' => $measurement_id ) );

		if ( is_wp_error( $google_tag_settings ) ) {
			return;
		}

		$settings->merge( $google_tag_settings );
	}

	/**
	 * Resets Google tag settings that don't belong to the measurement ID being saved.
	 *
	 * @since 1.194.0
	 *
	 * @param array $new_value New settings being saved.
	 * @param array $old_value Previously saved settings.
	 * @return array Settings to save.
	 */
	private function reset_stale_google_tag_settings( array $new_value, array $old_value ) {
		// The Google tag is looked up by the measurement ID as one of its destinations, so a list
		// without the measurement ID belongs to another Google tag, e.g. the previous one when the
		// lookup failed and the dashboard sync fetched the destinations of the saved container.
		if ( ! in_array( $new_value['measurementID'], (array) ( $new_value['googleTagContainerDestinationIDs'] ?? null ), true ) ) {
			$new_value['googleTagContainerDestinationIDs'] = null;
		}

		if ( $new_value['measurementID'] !== $old_value['measurementID'] ) {
			// Force the next Google tag sync to run, so its destination IDs are refreshed for the new measurement ID.
			$new_value['googleTagLastSyncedAtMs'] = 0;
		}

		return $new_value;
	}

	/**
	 * Gets the configured TagManager service instance.
	 *
	 * @since 1.92.0
	 *
	 * @return Google_Service_TagManager instance.
	 * @throws Exception Thrown if the module did not correctly set up the service.
	 */
	private function get_tagmanager_service() {
		return $this->get_service( 'tagmanager' );
	}

	/**
	 * Sets up information about the module.
	 *
	 * @since 1.30.0
	 * @since 1.123.0 Updated to include in the module setup.
	 *
	 * @return array Associative array of module info.
	 */
	protected function setup_info() {
		return array(
			'slug'        => self::MODULE_SLUG,
			'name'        => _x( 'Analytics', 'Service name', 'google-site-kit' ),
			'description' => __( 'Get a deeper understanding of your customers. Google Analytics gives you the free tools you need to analyze data for your business in one place.', 'google-site-kit' ),
			'homepage'    => __( 'https://analytics.google.com/analytics/web', 'google-site-kit' ),
		);
	}

	/**
	 * Gets the configured Analytics Admin v1alpha service instance.
	 *
	 * @since 1.171.0
	 *
	 * @return GoogleAnalyticsAdminV1alpha
	 */
	protected function get_analyticsadminv1alpha_service(): GoogleAnalyticsAdminV1alpha {
		return $this->get_service( 'analyticsadmin-v1alpha' );
	}

	/**
	 * Gets the configured Analytics Data service object instance.
	 *
	 * @since 1.93.0
	 *
	 * @return Google_Service_AnalyticsData The Analytics Data API service.
	 */
	protected function get_analyticsdata_service() {
		return $this->get_service( 'analyticsdata' );
	}

	/**
	 * Sets up the Google services the module should use.
	 *
	 * This method is invoked once by {@see Module::get_service()} to lazily set up the services when one is requested
	 * for the first time.
	 *
	 * @since 1.30.0
	 *
	 * @param Google_Site_Kit_Client $client Google client instance.
	 * @return array Google services as $identifier => $service_instance pairs. Every $service_instance must be an
	 *               instance of Google_Service.
	 */
	protected function setup_services( Google_Site_Kit_Client $client ) {
		$google_proxy = $this->authentication->get_google_proxy();

		return array(
			'analyticsadmin'         => new Google_Service_GoogleAnalyticsAdmin( $client ),
			'analyticsadmin-v1alpha' => new GoogleAnalyticsAdminV1alpha( $client ),
			'analyticsdata'          => new Google_Service_AnalyticsData( $client ),
			'analyticsprovisioning'  => new AccountProvisioningService( $client, $google_proxy->url() ),
			'tagmanager'             => new Google_Service_TagManager( $client ),
		);
	}

	/**
	 * Sets up the module's settings instance.
	 *
	 * @since 1.30.0
	 *
	 * @return Module_Settings
	 */
	protected function setup_settings() {
		return new Settings( $this->options );
	}

	/**
	 * Sets up the module's assets to register.
	 *
	 * @since 1.31.0
	 *
	 * @return Asset[] List of Asset objects.
	 */
	protected function setup_assets() {
		$base_url = $this->context->url( 'dist/assets/' );

		return array(
			new Script(
				'googlesitekit-modules-analytics-4',
				array(
					'src'          => $base_url . 'js/googlesitekit-modules-analytics-4.js',
					'dependencies' => array(
						'googlesitekit-vendor',
						'googlesitekit-api',
						'googlesitekit-data',
						'googlesitekit-feature-discovery',
						'googlesitekit-modules',
						'googlesitekit-notifications',
						'googlesitekit-datastore-site',
						'googlesitekit-datastore-user',
						'googlesitekit-datastore-forms',
						'googlesitekit-components',
						'googlesitekit-modules-data',
					),
				)
			),
		);
	}

	/**
	 * Gets the provisioning redirect URI that listens for the Terms of Service redirect.
	 *
	 * @since 1.98.0
	 *
	 * @return string Provisioning redirect URI.
	 */
	private function get_provisioning_redirect_uri() {
		return $this->authentication->get_google_proxy()
			->get_site_fields()['analytics_redirect_uri'];
	}

	/**
	 * Registers the Analytics 4 tag.
	 *
	 * @since 1.31.0
	 * @since 1.104.0 Added support for AMP tag.
	 * @since 1.119.0 Made method public.
	 */
	public function register_tag() {
		$tag = $this->context->is_amp()
			? new AMP_Tag( $this->get_measurement_id(), self::MODULE_SLUG ) // AMP currently only works with the measurement ID.
			: new Web_Tag( $this->get_tag_id(), self::MODULE_SLUG );

		if ( $tag->is_tag_blocked() ) {
			return;
		}

		$tag->use_guard( new Tag_Verify_Guard( $this->context->input() ) );
		$tag->use_guard( new Tag_Guard( $this->get_settings() ) );
		$tag->use_guard( new Tag_Environment_Type_Guard() );

		if ( ! $tag->can_register() ) {
			return;
		}

		$home_domain = URL::parse( $this->context->get_canonical_home_url(), PHP_URL_HOST );
		$tag->set_home_domain( $home_domain );

		$custom_dimensions_data = $this->get_custom_dimensions_data();
		if ( ! empty( $custom_dimensions_data ) && $tag instanceof Tag_Interface ) {
			$tag->set_custom_dimensions( $custom_dimensions_data );
		}

		$tag->register();
	}

	/**
	 * Returns the Module_Tag_Matchers instance.
	 *
	 * @since 1.119.0
	 *
	 * @return Module_Tag_Matchers Module_Tag_Matchers instance.
	 */
	public function get_tag_matchers() {
		return new Tag_Matchers();
	}

	/**
	 * Gets the tag IDs that the module's elements can have in their tag ID attribute.
	 *
	 * @since n.e.x.t
	 *
	 * @return string[] The measurement ID, which the AMP tag uses.
	 */
	protected function get_tag_attribute_ids() {
		return array( $this->get_measurement_id() );
	}

	/**
	 * Gets the tag IDs that the module adds to Site Kit's Google tag.
	 *
	 * @since n.e.x.t
	 *
	 * @return string[] The Google tag ID, or the measurement ID where that is empty.
	 */
	protected function get_google_tag_ids() {
		return array( $this->get_tag_id() );
	}

	/**
	 * Gets custom dimensions data based on available custom dimensions.
	 *
	 * @since 1.113.0
	 *
	 * @return array An associated array of custom dimensions data.
	 */
	private function get_custom_dimensions_data() {
		if ( ! is_singular() ) {
			return array();
		}

		$settings = $this->get_settings()->get();
		if ( empty( $settings['availableCustomDimensions'] ) ) {
			return array();
		}

		/**
		 * Filters the allowed post types for custom dimensions tracking.
		 *
		 * @since 1.113.0
		 *
		 * @param array $allowed_post_types The array of allowed post types.
		 */
		$allowed_post_types = apply_filters( 'googlesitekit_custom_dimension_valid_post_types', array( 'post' ) );

		$data = array();
		$post = get_queried_object();

		if ( ! $post instanceof WP_Post ) {
			return $data;
		}

		if ( in_array( 'googlesitekit_post_type', $settings['availableCustomDimensions'], true ) ) {
			$data['googlesitekit_post_type'] = $post->post_type;
		}

		if ( is_singular( $allowed_post_types ) ) {
			foreach ( $settings['availableCustomDimensions'] as $custom_dimension ) {
				switch ( $custom_dimension ) {
					case 'googlesitekit_post_author':
						$author = get_userdata( $post->post_author );

						if ( $author ) {
							$data[ $custom_dimension ] = $author->display_name ? $author->display_name : $author->user_login;
						}

						break;
					case 'googlesitekit_post_categories':
						$categories = get_the_category( $post->ID );

						if ( ! empty( $categories ) ) {
							$category_names = wp_list_pluck( $categories, 'name' );

							$data[ $custom_dimension ] = implode( '; ', $category_names );
						}

						break;
					case 'googlesitekit_post_date':
						$data[ $custom_dimension ] = get_the_date( 'Ymd', $post );
						break;
				}
			}
		}

		return $data;
	}

	/**
	 * Parses account ID, adds it to the model object and returns updated model.
	 *
	 * @since 1.31.0
	 *
	 * @param Google_Model $account Account model.
	 * @param string       $id_key   Attribute name that contains account id.
	 * @return stdClass Updated model with _id attribute.
	 */
	public static function filter_account_with_ids( $account, $id_key = 'name' ) {
		$obj = $account->toSimpleObject();

		$matches = array();
		if ( preg_match( '#accounts/([^/]+)#', $account[ $id_key ], $matches ) ) {
			$obj->_id = $matches[1];
		}

		return $obj;
	}

	/**
	 * Parses account and property IDs, adds it to the model object and returns updated model.
	 *
	 * @since 1.31.0
	 *
	 * @param Google_Model $property Property model.
	 * @param string       $id_key   Attribute name that contains property id.
	 * @return stdClass Updated model with _id and _accountID attributes.
	 */
	public static function filter_property_with_ids( $property, $id_key = 'name' ) {
		$obj = $property->toSimpleObject();

		$matches = array();
		if ( preg_match( '#properties/([^/]+)#', $property[ $id_key ] ?? '', $matches ) ) {
			$obj->_id = $matches[1];
		}

		$matches = array();
		if ( preg_match( '#accounts/([^/]+)#', $property['parent'] ?? '', $matches ) ) {
			$obj->_accountID = $matches[1]; // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
		}

		return $obj;
	}

	/**
	 * Parses property and web datastream IDs, adds it to the model object and returns updated model.
	 *
	 * @since 1.31.0
	 *
	 * @param Google_Model $webdatastream Web datastream model.
	 * @return stdClass Updated model with _id and _propertyID attributes.
	 */
	public static function filter_webdatastream_with_ids( $webdatastream ) {
		$obj = $webdatastream->toSimpleObject();

		$matches = array();
		if ( preg_match( '#properties/([^/]+)/dataStreams/([^/]+)#', $webdatastream['name'], $matches ) ) {
			$obj->_id         = $matches[2];
			$obj->_propertyID = $matches[1]; // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
		}

		return $obj;
	}

	/**
	 * Filters a list of data stream objects and returns only web data streams.
	 *
	 * @since 1.49.1
	 *
	 * @param GoogleAnalyticsAdminV1betaDataStream[] $datastreams Data streams to filter.
	 * @return GoogleAnalyticsAdminV1betaDataStream[] Web data streams.
	 */
	public static function filter_web_datastreams( array $datastreams ) {
		return array_filter(
			$datastreams,
			function ( GoogleAnalyticsAdminV1betaDataStream $datastream ) {
				return $datastream->getType() === 'WEB_DATA_STREAM';
			}
		);
	}

	/**
	 * Parses a response, adding the _id and _propertyID params and converting to an array keyed by the propertyID and web datastream IDs.
	 *
	 * @since 1.39.0
	 *
	 * @param \Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaListDataStreamsResponse[] $batch_response Array of GoogleAnalyticsAdminV1betaListWebDataStreamsResponse objects.
	 * @return stdClass[] Array of models containing _id and _propertyID attributes, keyed by the propertyID.
	 */
	public static function parse_webdatastreams_batch( $batch_response ) {
		$mapped = array();

		foreach ( $batch_response as $response ) {
			if ( $response instanceof Exception ) {
				continue;
			}

			$webdatastreams = self::filter_web_datastreams( $response->getDataStreams() );

			foreach ( $webdatastreams as $webdatastream ) {
				$value            = self::filter_webdatastream_with_ids( $webdatastream );
				$key              = $value->_propertyID; // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
				$mapped[ $key ]   = isset( $mapped[ $key ] ) ? $mapped[ $key ] : array();
				$mapped[ $key ][] = $value;
			}
		}

		return $mapped;
	}

	/**
	 * Normalizes account ID and returns it.
	 *
	 * @since 1.31.0
	 *
	 * @param string $account_id Account ID.
	 * @return string Updated account ID with "accounts/" prefix.
	 */
	public static function normalize_account_id( $account_id ) {
		return 'accounts/' . $account_id;
	}

	/**
	 * Normalizes property ID and returns it.
	 *
	 * @since 1.31.0
	 *
	 * @param string $property_id Property ID.
	 * @return string Updated property ID with "properties/" prefix.
	 */
	public static function normalize_property_id( $property_id ) {
		return 'properties/' . $property_id;
	}

	/**
	 * Gets the resource name of a web data stream.
	 *
	 * @since 1.193.0
	 *
	 * @param string $property_id        Property ID.
	 * @param string $web_data_stream_id Web data stream ID.
	 * @return string Web data stream resource name, in the format `properties/{propertyID}/dataStreams/{webDataStreamID}`.
	 */
	public static function get_web_data_stream_name( $property_id, $web_data_stream_id ) {
		return self::normalize_property_id( $property_id ) . '/dataStreams/' . $web_data_stream_id;
	}

	/**
	 * Checks if the current user has access to the current configured service entity.
	 *
	 * @since 1.70.0
	 *
	 * @return boolean|WP_Error
	 */
	public function check_service_entity_access() {
		$settings = $this->get_settings()->get();

		if ( empty( $settings['propertyID'] ) ) {
			return new WP_Error(
				'missing_required_setting',
				__( 'No connected Google Analytics property ID.', 'google-site-kit' ),
				array( 'status' => 500 )
			);
		}

		return $this->has_property_access( $settings['propertyID'] );
	}

	/**
	 * Checks if the current user has access to the given property ID.
	 *
	 * @since 1.163.0
	 *
	 * @param string $property_id Property ID to check access for.
	 * @return boolean|WP_Error True if the user has access, false if not, or WP_Error on any other error.
	 */
	public function has_property_access( $property_id ) {
		$request = $this->get_data( 'has-property-access', array( 'propertyID' => $property_id ) );

		if ( is_wp_error( $request ) ) {
			// A 403 error implies that the user does not have access to the service entity.
			if ( $request->get_error_code() === 403 ) {
				return false;
			}

			return $request;
		}

		return true;
	}

	/**
	 * Gets the Google Analytics 4 tag ID.
	 *
	 * @since 1.96.0
	 *
	 * @return string Google Analytics 4 tag ID.
	 */
	private function get_tag_id() {
		$settings = $this->get_settings()->get();

		if ( ! empty( $settings['googleTagID'] ) ) {
			return $settings['googleTagID'];
		}
		return $settings['measurementID'];
	}

	/**
	 * Gets the currently configured measurement ID.
	 *
	 * @since 1.104.0
	 *
	 * @return string Google Analytics 4 measurement ID.
	 */
	protected function get_measurement_id() {
		$settings = $this->get_settings()->get();

		return $settings['measurementID'];
	}

	/**
	 * Populates custom dimension data to pass to JS via _googlesitekitModulesData.
	 *
	 * @since 1.113.0
	 * @since 1.158.0 Renamed method to `get_inline_custom_dimensions_data()`, and modified it to return a new array rather than populating a passed filter value.
	 *
	 * @return array Inline modules data.
	 */
	private function get_inline_custom_dimensions_data() {
		if ( $this->is_connected() ) {
			return array(
				'customDimensionsDataAvailable' => $this->custom_dimensions_data_available->get_data_availability(),
			);
		}
		return array();
	}

	/**
	 * Populates tag ID mismatch value to pass to JS via _googlesitekitModulesData.
	 *
	 * @since 1.130.0
	 * @since 1.158.0 Renamed method to `get_inline_tag_id_mismatch()`, and modified it to return a new array rather than populating a passed filter value.
	 *
	 * @return array Inline modules data.
	 */
	private function get_inline_tag_id_mismatch() {
		if ( $this->is_connected() ) {
			$tag_id_mismatch = $this->transients->get( 'googlesitekit_inline_tag_id_mismatch' );

			return array(
				'tagIDMismatch' => $tag_id_mismatch,
			);
		}

		return array();
	}

	/**
	 * Populates resource availability dates data to pass to JS via _googlesitekitModulesData.
	 *
	 * @since 1.127.0
	 * @since 1.158.0 Renamed method to `get_inline_resource_availability_dates_data()`, and modified it to return a new array rather than populating a passed filter value.
	 *
	 * @return array Inline modules data.
	 */
	private function get_inline_resource_availability_dates_data() {
		if ( $this->is_connected() ) {
			return array(
				'resourceAvailabilityDates' => $this->resource_data_availability_date->get_all_resource_dates(),
			);
		}

		return array();
	}

	/**
	 * Lets the `trackingDisabled` setting turn tracking off whenever the `useSnippet` setting is on.
	 *
	 * @since 1.101.0
	 *
	 * @param bool $allowed Whether the `trackingDisabled` setting can turn tracking off.
	 * @return bool True when the `useSnippet` setting is on, otherwise `$allowed`.
	 */
	private function filter_analytics_allow_tracking_disabled( $allowed ) {
		if ( $allowed ) {
			return $allowed;
		}

		if ( $this->get_settings()->get()['useSnippet'] ) {
			return true;
		}

		return $allowed;
	}

	/**
	 * Populates conversion reporting event data to pass to JS via _googlesitekitModulesData.
	 *
	 * @since 1.139.0
	 * @since 1.158.0 Renamed method to `get_inline_conversion_reporting_events_detection()`, and modified it to return a new array rather than populating a passed filter value.
	 *
	 * @return array Inline modules data.
	 */
	private function get_inline_conversion_reporting_events_detection() {
		if ( ! $this->is_connected() ) {
			return array();
		}

		$detected_events  = $this->transients->get( Conversion_Reporting_Events_Sync::DETECTED_EVENTS_TRANSIENT );
		$lost_events      = $this->transients->get( Conversion_Reporting_Events_Sync::LOST_EVENTS_TRANSIENT );
		$new_events_badge = $this->transients->get( Conversion_Reporting_New_Badge_Events_Sync::NEW_EVENTS_BADGE_TRANSIENT );

		return array(
			'newEvents'      => is_array( $detected_events ) ? $detected_events : array(),
			'lostEvents'     => is_array( $lost_events ) ? $lost_events : array(),
			'newBadgeEvents' => is_array( $new_events_badge ) ? $new_events_badge['events'] : array(),
		);
	}

	/**
	 * Refines the requested scopes based on the current authentication and connection state.
	 *
	 * Specifically, the `EDIT_SCOPE` is only added if the user is not yet authenticated,
	 * or if they are authenticated and have already granted the scope, or if the module
	 * is not yet connected (i.e. during setup).
	 *
	 * @since 1.163.0
	 *
	 * @param string[] $scopes Array of requested scopes.
	 * @return string[] Refined array of requested scopes.
	 */
	private function get_refined_scopes( $scopes = array() ) {
		if ( ! $this->authentication->is_authenticated() ) {
			$scopes[] = self::EDIT_SCOPE;
			return $scopes;
		}

		$oauth_client        = $this->authentication->get_oauth_client();
		$granted_scopes      = $oauth_client->get_granted_scopes();
		$is_in_setup_process = ! $this->is_connected();

		if ( in_array( self::EDIT_SCOPE, $granted_scopes, true ) || $is_in_setup_process ) {
			$scopes[] = self::EDIT_SCOPE;
		}

		return $scopes;
	}

	/**
	 * Gets required inline data for the module.
	 *
	 * @since 1.158.0
	 * @since 1.160.0 Include $modules_data parameter to match the interface.
	 * @since 1.181.0 Remove $modules_data parameter as per updated interface.
	 *
	 * @return array An array of the module's inline data.
	 */
	public function get_inline_data() {
		$inline_data = array();

		if ( ! $this->is_connected() ) {
			return $inline_data;
		}

		// Web data stream availability data.
		$settings                                  = $this->get_settings()->get();
		$transient_key                             = 'googlesitekit_web_data_stream_unavailable_' . $settings['webDataStreamID'];
		$is_web_data_stream_unavailable            = $this->transients->get( $transient_key );
		$inline_data['isWebDataStreamUnavailable'] = (bool) $is_web_data_stream_unavailable;

		$inline_data = array_merge(
			$inline_data,
			$this->get_inline_custom_dimensions_data(),
			$this->get_inline_tag_id_mismatch(),
			$this->get_inline_resource_availability_dates_data(),
			$this->get_inline_conversion_reporting_events_detection()
		);

		return $inline_data;
	}
}
