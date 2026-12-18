<?php
/**
 * Class Google\Site_Kit\Core\Email_Reporting\Email_Reporting_Data_Requests
 *
 * @package   Google\Site_Kit\Core\Email_Reporting
 * @copyright 2025 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Email_Reporting;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Modules\Module_With_Service_Entity;
use Google\Site_Kit\Core\Authentication\Current_User_Scope;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Core\Storage\Transients;
use Google\Site_Kit\Modules\Analytics_4;
use Google\Site_Kit\Modules\Search_Console;
use Google\Site_Kit\Modules\Analytics_4\Email_Reporting\Report_Options as Analytics_4_Report_Options;
use Google\Site_Kit\Modules\Analytics_4\Email_Reporting\Report_Request_Assembler as Analytics_4_Report_Request_Assembler;
use Google\Site_Kit\Modules\Search_Console\Email_Reporting\Report_Options as Search_Console_Report_Options;
use Google\Site_Kit\Modules\Search_Console\Email_Reporting\Report_Request_Assembler as Search_Console_Report_Request_Assembler;
use Google\Site_Kit\Modules\Analytics_4\Audience_Settings as Module_Audience_Settings;
use Google\Site_Kit\Modules\Analytics_4\Custom_Dimensions_Data_Available;
use Google\Site_Kit\Modules\Analytics_4\Site_Goals_Site_Settings;
use WP_Error;
use WP_User;

/**
 * Handles per-user email reporting data requests.
 *
 * @since 1.168.0
 * @access private
 * @ignore
 */
class Email_Reporting_Data_Requests {

	const PERMISSIONS_ERROR_STATUSES = array( 401, 403 );

	const PERMISSIONS_ERROR_REASONS = array(
		'unauthorized',
		'authError',
		'expired',
		'required',
		'forbidden',
		'insufficientPermissions',
		'accountDeleted',
		'accountDisabled',
		'accessNotConfigured',
	);

	/**
	 * Slugs of the modules that add a section to the email report.
	 *
	 * An admin can connect PageSpeed Insights and AdSense as well. Neither adds
	 * a section.
	 *
	 * @since 1.187.0
	 * @var string[]
	 */
	const PAYLOAD_MODULE_SLUGS = array(
		Search_Console::MODULE_SLUG,
		Analytics_4::MODULE_SLUG,
	);

	/**
	 * Modules instance.
	 *
	 * @since 1.168.0
	 * @var Modules
	 */
	private $modules;

	/**
	 * User options instance.
	 *
	 * @since 1.168.0
	 * @var User_Options
	 */
	private $user_options;

	/**
	 * Plugin context instance.
	 *
	 * @since 1.168.0
	 * @var Context
	 */
	private $context;

	/**
	 * Module audience settings instance.
	 *
	 * @since 1.168.0
	 * @var Module_Audience_Settings
	 */
	private $audience_settings;

	/**
	 * Site Goals site settings instance.
	 *
	 * @since 1.188.0
	 * @var Site_Goals_Site_Settings
	 */
	private $site_goals_site_settings;

	/**
	 * Custom dimensions availability helper.
	 *
	 * @since 1.168.0
	 * @var Custom_Dimensions_Data_Available
	 */
	private $custom_dimensions_data_available;

	/**
	 * Last user ID processed for payload generation in this request.
	 *
	 * Email reporting iterates multiple recipients in one worker run. Module and
	 * auth clients can cache user-scoped tokens in-memory, so we track user changes
	 * and reset runtime caches before building payloads for the next user.
	 *
	 * @since 1.175.0
	 * @var int
	 */
	private $last_payload_user_id = 0;

	/**
	 * Runs code as another user, if provided.
	 *
	 * @since n.e.x.t
	 * @var Current_User_Scope|null
	 */
	private $user_scope;

	/**
	 * Constructor.
	 *
	 * @since 1.168.0
	 *
	 * @param Context                 $context      Plugin context.
	 * @param Modules                 $modules      Modules instance.
	 * @param Transients              $transients   Transients instance.
	 * @param User_Options|null       $user_options Optional. User options instance. Default new instance.
	 * @param Current_User_Scope|null $user_scope Optional. Runs code as another user. Default switches users by hand.
	 */
	public function __construct(
		Context $context,
		Modules $modules,
		Transients $transients,
		?User_Options $user_options = null,
		?Current_User_Scope $user_scope = null
	) {
		$this->context      = $context;
		$this->modules      = $modules;
		$this->user_options = $user_options ?: new User_Options( $this->context );
		$this->user_scope   = $user_scope;

		$this->audience_settings                = new Module_Audience_Settings( new Options( $this->context ) );
		$this->site_goals_site_settings         = new Site_Goals_Site_Settings( new Options( $this->context ) );
		$this->custom_dimensions_data_available = new Custom_Dimensions_Data_Available( $transients );
	}

	/**
	 * Gets the raw payload for a specific user.
	 *
	 * @since 1.168.0
	 * @since 1.172.0 Adds optional shared payloads to reuse per-module data.
	 * @since 1.187.0 Returns a categorized permissions_error when the payload is empty
	 *                because the recipient's own service-entity access check failed.
	 *
	 * @param int   $user_id              User ID.
	 * @param array $date_range           Date range array.
	 * @param array $shared_payloads      Optional. Pre-fetched module payloads keyed by module slug. Default empty.
	 * @param array $allowed_module_slugs Optional. Restrict payload to these module slugs. Default empty.
	 * @return array|WP_Error Array of payloads keyed by section part identifiers or WP_Error.
	 */
	public function get_user_payload( $user_id, $date_range, array $shared_payloads = array(), array $allowed_module_slugs = array() ) {
		$user_id = (int) $user_id;
		$user    = get_user_by( 'id', $user_id );

		if ( ! $user instanceof WP_User ) {
			return new WP_Error(
				'invalid_email_reporting_user',
				__( 'Invalid user for email reporting data.', 'google-site-kit' )
			);
		}

		if ( empty( $date_range['startDate'] ) || empty( $date_range['endDate'] ) ) {
			return new WP_Error(
				'invalid_email_reporting_date_range',
				__( 'Email reporting date range must include start and end dates.', 'google-site-kit' )
			);
		}

		if ( $this->user_scope ) {
			return $this->user_scope->run_as(
				$user_id,
				function () use ( $user, $date_range, $shared_payloads, $allowed_module_slugs ) {
					return $this->collect_user_payload( $user, $date_range, $shared_payloads, $allowed_module_slugs );
				}
			);
		}

		$previous_user_id     = get_current_user_id();
		$restore_user_options = $this->user_options->switch_user( $user_id );

		wp_set_current_user( $user_id );

		// Collect payloads while impersonating the target user. Finally executes even
		// when returning, so we restore user context on both success and unexpected throws.
		try {
			$this->maybe_reset_runtime_caches_for_user_change( $user_id );

			return $this->collect_user_payload( $user, $date_range, $shared_payloads, $allowed_module_slugs );
		} finally {
			if ( is_callable( $restore_user_options ) ) {
				$restore_user_options();
			}

			wp_set_current_user( $previous_user_id );
		}
	}

	/**
	 * Collects the payload for a user, while running as that user.
	 *
	 * @since n.e.x.t
	 *
	 * @param WP_User $user                 User.
	 * @param array   $date_range           Date range array.
	 * @param array   $shared_payloads      Pre-fetched module payloads keyed by module slug.
	 * @param array   $allowed_module_slugs Restrict payload to these module slugs.
	 * @return array|WP_Error Array of payloads keyed by section part identifiers or WP_Error.
	 */
	private function collect_user_payload( WP_User $user, $date_range, array $shared_payloads, array $allowed_module_slugs ) {
		$shareable_modules = $this->modules->get_shareable_modules();

		if ( ! empty( $allowed_module_slugs ) ) {
			// Flip slugs to keys so we can intersect by module slug.
			$shareable_modules = array_intersect_key( $shareable_modules, array_flip( $allowed_module_slugs ) );
		}

		// Remove the modules the report never shows, so the permissions error
		// cannot name AdSense.
		$shareable_modules = array_intersect_key( $shareable_modules, array_flip( self::PAYLOAD_MODULE_SLUGS ) );

		list( $available_modules, $denied_module_slugs ) = $this->filter_modules_for_user( $shareable_modules, $user );

		$payload = $this->collect_payloads( $available_modules, $date_range, $shared_payloads );

		if ( empty( $payload ) && ! empty( $denied_module_slugs ) ) {
			return $this->categorize_error(
				new WP_Error(
					'email_reporting_module_access_denied',
					__( 'The recipient does not have access to the connected service.', 'google-site-kit' ),
					array( 'status' => 403 )
				),
				$denied_module_slugs[0]
			);
		}

		return $payload;
	}

	/**
	 * Resets module/auth runtime caches when switching between users in one request.
	 *
	 * Without this, modules can reuse a client initialized for the previous user,
	 * which can lead to permission checks passing/failing against stale auth state.
	 *
	 * @since 1.175.0
	 *
	 * @param int $user_id Target user ID.
	 */
	private function maybe_reset_runtime_caches_for_user_change( $user_id ) {
		$user_id = (int) $user_id;
		if ( $user_id <= 0 ) {
			return;
		}

		if ( 0 === $this->last_payload_user_id ) {
			$this->last_payload_user_id = $user_id;
			return;
		}

		if ( $this->last_payload_user_id === $user_id ) {
			return;
		}

		$this->last_payload_user_id = $user_id;
		$this->modules->reset_runtime_caches();
	}

	/**
	 * Categorizes a WP_Error based on its status and reason for better messaging in the front end.
	 *
	 * @since 1.174.0
	 *
	 * @param WP_Error $error       The error to categorize.
	 * @param string   $module_slug The module slug related to the error.
	 * @return WP_Error The categorized error with an added 'category' data field.
	 */
	public function categorize_error( WP_Error $error, $module_slug ) {
		$error_data = $error->get_error_data();

		$status = $error_data['status'] ?? null;
		$reason = $error_data['reason'] ?? null;

		$category = 'report_error';
		if ( in_array( $status, self::PERMISSIONS_ERROR_STATUSES, true ) || in_array( $reason, self::PERMISSIONS_ERROR_REASONS, true ) ) {
			$category = 'permissions_error';
		}

		return new WP_Error(
			$error->get_error_code(),
			$error->get_error_message(),
			array_merge(
				$error_data ?? array(),
				array(
					'category_id' => $category,
					'module_slug' => $module_slug,
				)
			)
		);
	}

	/**
	 * Gets active module slugs for email reporting.
	 *
	 * @since 1.172.0
	 *
	 * @return string[] Active module slugs.
	 */
	public function get_active_module_slugs() {
		return array_keys( $this->modules->get_active_modules() );
	}

	/**
	 * Collects payloads for the allowed modules.
	 *
	 * @since 1.168.0
	 * @since 1.172.0 Adds optional shared payloads to reuse per-module data.
	 *
	 * @param array $modules         Allowed modules.
	 * @param array $date_range      Date range payload.
	 * @param array $shared_payloads Optional. Pre-fetched module payloads keyed by module slug. Default empty.
	 * @return array|WP_Error Flat section payload map or WP_Error from a failing module.
	 */
	private function collect_payloads( array $modules, array $date_range, array $shared_payloads = array() ) {
		$payload = array();

		foreach ( $modules as $slug => $module ) {
			if ( array_key_exists( $slug, $shared_payloads ) ) {
				$shared_payload = $shared_payloads[ $slug ];

				if ( is_wp_error( $shared_payload ) ) {
					return $this->categorize_error( $shared_payload, $slug );
				}

				if ( ! empty( $shared_payload ) ) {
					$payload[ $slug ] = $shared_payload;
				}

				continue;
			}

			if ( Analytics_4::MODULE_SLUG === $slug ) {
				$result = $this->collect_analytics_payloads( $module, $date_range );
			} elseif ( Search_Console::MODULE_SLUG === $slug ) {
				$result = $this->collect_search_console_payloads( $module, $date_range );
			} else {
				continue;
			}

			if ( is_wp_error( $result ) ) {
				return $this->categorize_error( $result, $slug );
			}

			if ( empty( $result ) ) {
				continue;
			}

			$payload[ $slug ] = $result;
		}

		return $payload;
	}

	/**
	 * Collects Analytics 4 payloads keyed by section-part identifiers.
	 *
	 * @since 1.168.0
	 * @since 1.187.0 Added the detected events and every custom dimension's availability to the report options.
	 * @since 1.188.0 Added the active Site Goals widgets to the report options.
	 *
	 * @param object $module     Module instance.
	 * @param array  $date_range Date range payload.
	 * @return array|WP_Error Analytics payloads or WP_Error from module call.
	 */
	private function collect_analytics_payloads( $module, $date_range ) {
		$report_options = new Analytics_4_Report_Options( $date_range, array(), $this->context );

		$report_options->set_audience_segmentation_enabled( $this->is_audience_segmentation_enabled() );
		$report_options->set_custom_dimension_availability( $this->custom_dimensions_data_available->get_data_availability() );
		$report_options->set_detected_events( $module->get_settings()->get()['detectedEvents'] ?? array() );
		$report_options->set_active_site_goals_widgets( $this->site_goals_site_settings->get()['activeWidgets'] ?? array() );

		$request_assembler                = new Analytics_4_Report_Request_Assembler( $report_options );
		list( $requests, $custom_titles ) = $request_assembler->build_requests();

		$payload = $this->collect_batch_reports( $module, $requests );

		if ( isset( $custom_titles ) && is_array( $payload ) ) {
			foreach ( $custom_titles as $request_key => $display_name ) {
				if ( isset( $payload[ $request_key ] ) && is_array( $payload[ $request_key ] ) ) {
					$payload[ $request_key ]['title'] = $display_name;
				}
			}
		}

		return $payload;
	}

	/**
	 * Collects Search Console payloads keyed by section-part identifiers.
	 *
	 * @since 1.168.0
	 *
	 * @param object $module     Module instance.
	 * @param array  $date_range Date range payload.
	 * @return array|WP_Error Search Console payloads or WP_Error from module call.
	 */
	private function collect_search_console_payloads( $module, $date_range ) {
		$report_options    = new Search_Console_Report_Options( $date_range );
		$request_assembler = new Search_Console_Report_Request_Assembler( $report_options );

		list( $requests, $request_map ) = $request_assembler->build_requests();

		$response = $module->set_data(
			'searchanalytics-batch',
			array(
				'requests' => $requests,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		return $request_assembler->map_responses( $response, $request_map );
	}

	/**
	 * Filters modules to those accessible to the provided user.
	 *
	 * @since 1.168.0
	 * @since 1.187.0 Also returns the slugs of modules dropped because the recipient's
	 *                own service-entity access check explicitly denied access.
	 *
	 * @param array   $modules Active modules.
	 * @param WP_User $user    Target user.
	 * @return array List with the filtered modules and the denied module slugs.
	 */
	private function filter_modules_for_user( array $modules, WP_User $user ) {
		$allowed             = array();
		$denied_module_slugs = array();

		foreach ( $modules as $slug => $module ) {
			if ( $module->is_recoverable() ) {
				continue;
			}

			// Module owner; data fetch uses their own (= owner) tokens.
			if ( $user->ID === $this->get_module_owner_id( $slug ) ) {
				$allowed[ $slug ] = $module;
				continue;
			}

			// Recipient's role is in the module's shared roles; the data fetch
			// resolves to the owner's OAuth client in Module::get_oauth_client_for_datapoint(),
			// matching the dashboard-sharing path. Applies to any role (editor,
			// admin, etc.) whose role is in sharedRoles.
			if ( user_can( $user, Permissions::READ_SHARED_MODULE_DATA, $slug ) ) {
				$allowed[ $slug ] = $module;
				continue;
			}

			// Admin not in shared roles; preserves the authenticated-admin-with-
			// own-Google path: preflight with the recipient's own tokens and only
			// include the module if their Google Account has access
			// to this property.
			// This is why we use AUTHENTICATE (not MANAGE_OPTIONS):
			// MANAGE_OPTIONS also requires completed site
			// verification/setup. AUTHENTICATE is present as long as the
			// user can access this property.
			if ( user_can( $user, Permissions::AUTHENTICATE ) ) {
				if ( $module instanceof Module_With_Service_Entity ) {
					$access = $module->check_service_entity_access();

					// Only a definitive `false` means the recipient's own access check
					// ran and denied access; a WP_Error is a different failure mode
					// (e.g. misconfiguration) and isn't treated as a permissions denial.
					if ( false === $access ) {
						$denied_module_slugs[] = $slug;
						continue;
					}

					if ( true !== $access ) {
						continue;
					}
				}

				$allowed[ $slug ] = $module;
			}
		}

		return array( $allowed, $denied_module_slugs );
	}

	/**
	 * Gets the owner user ID for a module, if available.
	 *
	 * @since 1.172.0
	 *
	 * @param string $module_slug Module slug.
	 * @return int Owner user ID or 0 if unavailable.
	 */
	public function get_module_owner_id( $module_slug ) {
		$module = $this->modules->get_module( $module_slug );
		if ( ! $module instanceof \Google\Site_Kit\Core\Modules\Module_With_Owner ) {
			return 0;
		}

		$owner_id = $module->get_owner_id();
		if ( ! get_user_by( 'id', $owner_id ) ) {
			return 0;
		}

		return $owner_id;
	}

	/**
	 * Determines whether audience segmentation is enabled.
	 *
	 * @since 1.168.0
	 *
	 * @return bool True if enabled, false otherwise.
	 */
	private function is_audience_segmentation_enabled() {
		$settings = $this->audience_settings->get();
		return ! empty( $settings['audienceSegmentationSetupCompletedBy'] );
	}

	/**
	 * Collects Analytics reports in batches of up to five requests.
	 *
	 * @since 1.170.0
	 *
	 * @param object $module   Analytics module instance.
	 * @param array  $requests Report request options keyed by payload key.
	 * @return array|WP_Error  Payload keyed by request key or WP_Error on failure.
	 */
	private function collect_batch_reports( $module, array $requests ) {
		$payload = array();

		$chunks = array_chunk( $requests, 5, true );

		foreach ( $chunks as $chunk ) {
			$request_keys      = array_keys( $chunk );
			$chunk_request_set = array_values( $chunk );

			$response = $module->get_data(
				'batch-report',
				array(
					'requests' => $chunk_request_set,
				)
			);

			if ( is_wp_error( $response ) ) {
				return $response;
			}

			$reports = $this->normalize_batch_reports( $response );

			foreach ( $request_keys as $index => $key ) {
				if ( isset( $reports[ $index ] ) ) {
					$payload[ $key ] = $reports[ $index ];
					continue;
				}

				if ( isset( $reports[ $key ] ) ) {
					$payload[ $key ] = $reports[ $key ];
					continue;
				}

				return new WP_Error(
					'email_report_batch_incomplete',
					sprintf(
						/* translators: %s: Requested report key. */
						__( 'Failed to fetch required report: %s.', 'google-site-kit' ),
						$key
					)
				);
			}
		}

		return $payload;
	}

	/**
	 * Normalizes batch report responses to a numeric-indexed array.
	 *
	 * @since 1.170.0
	 *
	 * @param mixed $batch_response Batch response from the module.
	 * @return array Normalized reports array.
	 */
	private function normalize_batch_reports( $batch_response ) {
		if ( is_object( $batch_response ) ) {
			$decoded = json_decode( wp_json_encode( $batch_response ), true );
			if ( is_array( $decoded ) ) {
				$batch_response = $decoded;
			}
		}

		if ( isset( $batch_response['reports'] ) && is_array( $batch_response['reports'] ) ) {
			return $batch_response['reports'];
		}

		if ( is_array( $batch_response ) && ( isset( $batch_response['dimensionHeaders'] ) || isset( $batch_response['metricHeaders'] ) || isset( $batch_response['rows'] ) ) ) {
			return array( $batch_response );
		}

		if ( wp_is_numeric_array( $batch_response ) ) {
			return $batch_response;
		}

		$reports = array();

		if ( is_array( $batch_response ) ) {
			foreach ( $batch_response as $value ) {
				if ( is_array( $value ) ) {
					$reports[] = $value;
				}
			}
		}

		return $reports;
	}
}
