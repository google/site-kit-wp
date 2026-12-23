<?php
/**
 * Class Google\Site_Kit\Core\Authentication\Google_Proxy
 *
 * @package   Google\Site_Kit\Core\Authentication
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Authentication;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Authentication\Clients\OAuth_Client;
use Google\Site_Kit\Core\Storage\User_Options;
use Exception;
use WP_Error;

/**
 * Class for authentication service.
 *
 * @since 1.1.2
 * @access private
 * @ignore
 */
class Google_Proxy {

	const PRODUCTION_BASE_URL      = 'https://sitekit.withgoogle.com';
	const STAGING_BASE_URL         = 'https://site-kit-dev.appspot.com';
	const DEVELOPMENT_BASE_URL     = 'https://site-kit-local.appspot.com';
	const OAUTH2_SITE_URI          = '/o/oauth2/site/';
	const OAUTH2_REVOKE_URI        = '/o/oauth2/revoke/';
	const OAUTH2_TOKEN_URI         = '/o/oauth2/token/';
	const OAUTH2_AUTH_URI          = '/o/oauth2/auth/';
	const OAUTH2_DELETE_SITE_URI   = '/o/oauth2/delete-site/';
	const SETUP_V3_URI             = '/v3/site-management/setup/';
	const PERMISSIONS_URI          = '/site-management/permissions/';
	const FEATURES_URI             = '/site-management/features/';
	const SURVEY_TRIGGER_URI       = '/survey/trigger/';
	const NOTIFICATIONS_URI        = '/notifications/';
	const NOTIFICATIONS_MARK_URI   = '/notifications/mark/';
	const SURVEY_EVENT_URI         = '/survey/event/';
	const FEEDBACK_URI             = '/feedback/';
	const SUPPORT_LINK_URI         = '/support';
	const INTENT_URI               = '/intent/%s/';
	const INTENT_COMPLETE_URI      = '/intent/%s/complete/';
	const BENCHMARKING_INSIGHT_URI = '/v1/ai/benchmarking';

	/**
	 * Endpoint of the conversion insight request.
	 *
	 * @since 1.193.0
	 */
	const CONVERSION_INSIGHT_URI = '/v1/ai/conversion-insights';

	/**
	 * Endpoint of an AI operation, with its ID in place of `%s`.
	 *
	 * @since 1.192.0
	 * @since 1.193.0 Renamed from `BENCHMARKING_INSIGHT_OPERATION_URI`.
	 */
	const AI_OPERATION_URI = '/v1/ai/operations/%s';

	/**
	 * Endpoint of a vote on an AI insight.
	 *
	 * @since 1.194.0
	 */
	const AI_FEEDBACK_URI = '/v1/ai/feedback';

	const ACTION_EXCHANGE_SITE_CODE = 'googlesitekit_proxy_exchange_site_code';
	const ACTION_SETUP              = 'googlesitekit_proxy_setup';
	const ACTION_SETUP_START        = 'googlesitekit_proxy_setup_start';
	const ACTION_PERMISSIONS        = 'googlesitekit_proxy_permissions';
	const ACTION_VERIFY             = 'googlesitekit_proxy_verify';
	const NONCE_ACTION              = 'googlesitekit_proxy_nonce';
	const HEADER_REDIRECT_TO        = 'Redirect-To';
	const PARAM_PURPOSE             = 'purpose';
	const PURPOSE_INTENT            = 'intent';
	const SETUP_MODE_ANALYTICS_STEP = 'analytics-step';
	const SETUP_MODE_INTENT_STEP    = 'intent-step';

	/**
	 * Plugin context.
	 *
	 * @since 1.1.2
	 * @var Context
	 */
	private $context;

	/**
	 * Required scopes list.
	 *
	 * Only set by setup, when an administrator signs in. Site Kit's service treats a site fields sync
	 * without scopes as unattended and doesn't let it change the site's URL.
	 *
	 * @since 1.68.0
	 * @var array
	 */
	private $required_scopes = array();

	/**
	 * Google_Proxy constructor.
	 *
	 * @since 1.1.2
	 *
	 * @param Context $context Plugin context.
	 */
	public function __construct( Context $context ) {
		$this->context = $context;
	}

	/**
	 * Sets required scopes to use when the site is registering at proxy.
	 *
	 * Call this only for a sync started by an administrator signing in; see `$required_scopes`.
	 *
	 * @since 1.68.0
	 *
	 * @param array $scopes List of scopes.
	 */
	public function with_scopes( array $scopes ) {
		$this->required_scopes = $scopes;
	}

	/**
	 * Returns the application name: a combination of the namespace and version.
	 *
	 * @since 1.27.0
	 *
	 * @return string The application name.
	 */
	public static function get_application_name() {
		$platform = self::get_platform();
		return $platform . '/google-site-kit/' . GOOGLESITEKIT_VERSION;
	}

	/**
	 * Gets the list of features to declare support for when setting up with the proxy.
	 *
	 * @since 1.27.0
	 *
	 * @return array Array of supported features.
	 */
	private function get_supports() {
		$supports = array(
			'credentials_retrieval',
			'short_verification_token',
		);

		if ( Verification_File::is_supported( $this->context ) ) {
			$supports[] = 'file_verification';
		}

		return $supports;
	}

	/**
	 * Returns the setup URL to the authentication proxy.
	 *
	 * @since 1.49.0
	 * @since 1.71.0 Uses the V2 setup flow by default.
	 * @since 1.189.0 Includes the `verification_evidence` query parameter.
	 * @since 1.191.0 Uses the V3 setup flow by default.
	 *
	 * @param array $query_params Query parameters to include in the URL.
	 * @return string URL to the setup page on the authentication proxy.
	 *
	 * @throws Exception Thrown if called without the required query parameters.
	 */
	public function setup_url( array $query_params = array() ) {
		if ( empty( $query_params['code'] ) ) {
			throw new Exception( __( 'Missing code parameter for setup URL.', 'google-site-kit' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Returned to the browser as JSON via WP_Error, escaping would show HTML entities to the user.
		}
		if ( empty( $query_params['site_id'] ) && empty( $query_params['site_code'] ) ) {
			throw new Exception( __( 'Missing site_id or site_code parameter for setup URL.', 'google-site-kit' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Returned to the browser as JSON via WP_Error, escaping would show HTML entities to the user.
		}

		$query_params['service_version']       = 'v3';
		$query_params['steps']                 = 5;
		$query_params['verification_evidence'] = ( new Verification_Evidence( $this->context ) )->get();

		/**
		 * Filters parameters included in the proxy setup URL.
		 *
		 * @since 1.184.0
		 *
		 * @param array $query_params Query parameters.
		 */
		$query_params = apply_filters(
			'googlesitekit_proxy_setup_url_params',
			$query_params,
		);

		return add_query_arg(
			$query_params,
			$this->url( self::SETUP_V3_URI )
		);
	}

	/**
	 * Conditionally adds the `step` parameter to the passed query parameters, depending on the given error code.
	 *
	 * @since 1.49.0
	 *
	 * @param array  $query_params Query parameters.
	 * @param string $error_code Error code.
	 * @return array Query parameters with `step` included, depending on the error code.
	 */
	public function add_setup_step_from_error_code( $query_params, $error_code ) {
		switch ( $error_code ) {
			case 'missing_verification':
				$query_params['step'] = 'verification';
				break;
			case 'missing_delegation_consent':
				$query_params['step'] = 'delegation_consent';
				break;
			case 'missing_search_console_property':
				$query_params['step'] = 'search_console_property';
				break;
		}
		return $query_params;
	}

	/**
	 * Returns the permissions URL to the authentication proxy.
	 *
	 * This only returns a URL if the user already has an access token set.
	 *
	 * @since 1.27.0
	 *
	 * @param Credentials $credentials Credentials instance.
	 * @param array       $query_args  Optional. Additional query parameters.
	 * @return string URL to the permissions page on the authentication proxy on success, or an empty string on failure.
	 */
	public function permissions_url( Credentials $credentials, array $query_args = array() ) {
		if ( $credentials->has() ) {
			$creds                 = $credentials->get();
			$query_args['site_id'] = $creds['oauth2_client_id'];
		}

		$query_args['application_name'] = rawurlencode( self::get_application_name() );
		$query_args['hl']               = $this->context->get_locale( 'user' );

		return add_query_arg( $query_args, $this->url( self::PERMISSIONS_URI ) );
	}

	/**
	 * Gets a URL to the proxy with optional path.
	 *
	 * @since 1.1.2
	 *
	 * @param string $path Optional. Path to append to the base URL.
	 * @return string Complete proxy URL.
	 */
	public function url( $path = '' ) {
		$url = self::PRODUCTION_BASE_URL;

		if ( defined( 'GOOGLESITEKIT_PROXY_URL' ) ) {
			$url = $this->sanitize_base_url( GOOGLESITEKIT_PROXY_URL );
		}

		$url = untrailingslashit( $url );
		if ( $path && is_string( $path ) ) {
			$url .= '/' . ltrim( $path, '/' );
		}

		return $url;
	}

	/**
	 * Sanitizes the given base URL.
	 *
	 * @since 1.154.0
	 * @since 1.190.0 Allows URLs on the `.local` TLD.
	 *
	 * @param string $url Base URL to sanitize.
	 * @return string Sanitized base URL.
	 */
	public function sanitize_base_url( $url ) {
		$allowed_urls = array(
			self::PRODUCTION_BASE_URL,
			self::STAGING_BASE_URL,
			self::DEVELOPMENT_BASE_URL,
		);

		if ( in_array( $url, $allowed_urls, true ) ) {
			return $url;
		}

		// Allow for version-specific URLs to application instances.
		if ( preg_match( '#^https://(?:\d{8}t\d{6}-dot-)?site-kit(?:-dev|-local)?(?:\.[a-z]{2}\.r)?\.appspot\.com/?$#', $url, $_ ) ) {
			return $url;
		}

		// Allow for locally hosted instances, as the `.local` TLD can't resolve to public hosts.
		if ( preg_match( '#^https?://(?:[a-z0-9-]+\.)+local(?::\d+)?/?$#', $url ) ) {
			return $url;
		}

		return self::PRODUCTION_BASE_URL;
	}

	/**
	 * Sends a request to the Google Proxy server.
	 *
	 * @since 1.27.0
	 * @since 1.192.0 Added the `method` argument.
	 * @since 1.193.0 The error of a failed response carries the response's `code` as `reason`, and its `Retry-After` header as `retryAfter`, when it has them.
	 * @since 1.194.0 Added the `return_retry_after` argument, which adds the `Retry-After` header of a successful response to the response as `retryAfter`.
	 *
	 * @param string      $uri Endpoint to send the request to.
	 * @param Credentials $credentials Credentials instance.
	 * @param array       $args Array of request arguments.
	 * @return array|WP_Error The response as an associative array or WP_Error on failure.
	 */
	private function request( $uri, $credentials, array $args = array() ) {
		$request_args = array(
			'headers' => ! empty( $args['headers'] ) && is_array( $args['headers'] ) ? $args['headers'] : array(),
			'body'    => ! empty( $args['body'] ) && is_array( $args['body'] ) ? $args['body'] : array(),
			'timeout' => isset( $args['timeout'] ) ? $args['timeout'] : 15,
		);

		$method = isset( $args['method'] ) && 'GET' === $args['method'] ? 'GET' : 'POST';

		if ( $credentials && $credentials instanceof Credentials ) {
			if ( ! $credentials->has() ) {
				return new WP_Error(
					'oauth_credentials_not_exist',
					__( 'OAuth credentials haven\'t been found.', 'google-site-kit' ),
					array( 'status' => 401 )
				);
			}

			$creds                           = $credentials->get();
			$request_args['body']['site_id'] = $creds['oauth2_client_id'];

			// A GET request sends these values in the URL, so the site secret is only added to POST requests.
			if ( 'POST' === $method ) {
				$request_args['body']['site_secret'] = $creds['oauth2_client_secret'];
			}
		}

		if ( ! empty( $args['access_token'] ) && is_string( $args['access_token'] ) ) {
			$request_args['headers']['Authorization'] = 'Bearer ' . $args['access_token'];
		}

		if ( isset( $args['mode'] ) && 'async' === $args['mode'] ) {
			$request_args['timeout']  = 0.01;
			$request_args['blocking'] = false;
		}

		$url = $this->url( $uri );

		if ( 'GET' === $method ) {
			$url = add_query_arg( urlencode_deep( $request_args['body'] ), $url );
			unset( $request_args['body'] );
		} elseif ( ! empty( $args['json_request'] ) ) {
			$request_args['headers']['Content-Type'] = 'application/json';
			$request_args['body']                    = wp_json_encode( $request_args['body'] );
		}

		$request_args['method'] = $method;
		$response               = wp_remote_request( $url, $request_args );

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$code = wp_remote_retrieve_response_code( $response );
		$body = wp_remote_retrieve_body( $response );
		$body = json_decode( $body, true );
		if ( $code < 200 || 299 < $code ) {
			return $this->get_response_error( $response, $code, $body );
		}

		if ( ! empty( $args['return'] ) && 'response' === $args['return'] ) {
			return $response;
		}

		if ( is_null( $body ) ) {
			return new WP_Error(
				'failed_to_parse_response',
				__( 'Failed to parse response.', 'google-site-kit' ),
				array( 'status' => 500 )
			);
		}

		if ( ! empty( $args['return_retry_after'] ) && is_array( $body ) ) {
			$retry_after = $this->get_retry_after( $response );

			if ( null !== $retry_after ) {
				$body['retryAfter'] = $retry_after;
			}
		}

		return $body;
	}

	/**
	 * Gets the error of a response with a status other than 2xx.
	 *
	 * The error has the response's `error` as its message and its `error_code`
	 * as its code, or `request_failed` without one. Its data has the status,
	 * and also the response's `code` as `reason` and its `Retry-After` header
	 * as `retryAfter` when the response has them: the service's newer
	 * endpoints name an error with a machine-readable `code`, which a client
	 * matches on rather than on the message.
	 *
	 * @since 1.193.0
	 *
	 * @param array      $response The response.
	 * @param int        $code     The response's status.
	 * @param mixed|null $body     The response's decoded body.
	 * @return WP_Error The error.
	 */
	private function get_response_error( $response, $code, $body ) {
		$message    = '';
		$error_code = 'request_failed';
		$error_data = array( 'status' => $code );

		if ( is_array( $body ) ) {
			if ( ! empty( $body['error'] ) ) {
				$message = $body['error'];
			}

			if ( ! empty( $body['error_code'] ) ) {
				$error_code = $body['error_code'];
			}

			if ( ! empty( $body['code'] ) && is_string( $body['code'] ) ) {
				$error_data['reason'] = $body['code'];
			}
		}

		$retry_after = $this->get_retry_after( $response );
		if ( null !== $retry_after ) {
			$error_data['retryAfter'] = $retry_after;
		}

		return new WP_Error( $error_code, $message, $error_data );
	}

	/**
	 * Gets the `Retry-After` header of a response: the time, in seconds, the
	 * service asks the client to wait before its next request.
	 *
	 * Only a number of seconds is read, which is what the service sends. An
	 * HTTP date, which the header can also hold, is ignored.
	 *
	 * @since 1.194.0
	 *
	 * @param array $response The response.
	 * @return int|null The seconds, or null when the response has no numeric `Retry-After` header.
	 */
	private function get_retry_after( $response ) {
		$retry_after = wp_remote_retrieve_header( $response, 'retry-after' );

		return is_numeric( $retry_after ) ? (int) $retry_after : null;
	}

	/**
	 * Gets site fields.
	 *
	 * @since 1.5.0
	 * @since 1.189.0 Added `intent_uri` to the fields.
	 *
	 * @return array Associative array of $query_arg => $value pairs.
	 */
	public function get_site_fields() {
		$return_uri             = admin_url( 'index.php' );
		$analytics_redirect_uri = add_query_arg(
			array(
				'gatoscallback'   => 1,
				'service_version' => 'v3',
			),
			admin_url( 'index.php' )
		);

		return array(
			'name'                   => wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES ),
			'url'                    => $this->context->get_canonical_home_url(),
			'redirect_uri'           => add_query_arg( 'oauth2callback', 1, admin_url( 'index.php' ) ),
			'action_uri'             => admin_url( 'index.php' ),
			'return_uri'             => $return_uri,
			'analytics_redirect_uri' => $analytics_redirect_uri,
			'intent_uri'             => $this->context->admin_url( 'dashboard' ),
		);
	}

	/**
	 * Gets an intent from the proxy.
	 *
	 * @since 1.189.0
	 *
	 * @param Credentials $credentials  Credentials instance.
	 * @param string      $intent_id    Intent ID.
	 * @param string      $code         One-time code for the intent.
	 * @param string      $access_token Access token.
	 * @return array|WP_Error Intent payload, or WP_Error on failure.
	 */
	public function get_intent( Credentials $credentials, $intent_id, $code, $access_token ) {
		return $this->request(
			sprintf( self::INTENT_URI, $intent_id ),
			$credentials,
			array(
				'access_token' => $access_token,
				'body'         => array(
					'intent_code' => $code,
				),
			)
		);
	}

	/**
	 * Completes an intent on the proxy.
	 *
	 * @since 1.189.0
	 *
	 * @param Credentials $credentials  Credentials instance.
	 * @param string      $intent_id    Intent ID.
	 * @param string      $code         One-time code for the intent.
	 * @param string      $access_token Access token.
	 * @return array|WP_Error Completion response holding the URL to send the user to, or WP_Error on failure.
	 */
	public function complete_intent( Credentials $credentials, $intent_id, $code, $access_token ) {
		return $this->request(
			sprintf( self::INTENT_COMPLETE_URI, $intent_id ),
			$credentials,
			array(
				'access_token' => $access_token,
				'body'         => array(
					'intent_code' => $code,
				),
			)
		);
	}

	/**
	 * Gets metadata fields.
	 *
	 * @since 1.68.0
	 * @since 1.189.0 Added the `verification_evidence` field.
	 * @since 1.190.0 Added the `intent-step` mode for requests with `purpose=intent`.
	 *
	 * @return array Metadata fields array.
	 */
	public function get_metadata_fields() {
		$is_intent_setup_flow = self::PURPOSE_INTENT === $this->context->input()->filter( INPUT_GET, self::PARAM_PURPOSE ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)

		$metadata = array(
			'supports'              => implode( ' ', $this->get_supports() ),
			'nonce'                 => wp_create_nonce( self::NONCE_ACTION ),
			'mode'                  => $is_intent_setup_flow ? self::SETUP_MODE_INTENT_STEP : '',
			'hl'                    => $this->context->get_locale( 'user' ),
			'application_name'      => self::get_application_name(),
			'service_version'       => 'v3',
			'verification_evidence' => ( new Verification_Evidence( $this->context ) )->get(),
		);

		/**
		 * Filters the setup mode.
		 *
		 * @since 1.68.0
		 * @since 1.190.0 The initial mode is `intent-step` when the setup flow fulfills an intent.
		 *
		 * @param string $mode An initial setup mode.
		 */
		$metadata['mode'] = apply_filters( 'googlesitekit_proxy_setup_mode', $metadata['mode'] );

		return $metadata;
	}

	/**
	 * Gets user fields.
	 *
	 * @since 1.10.0
	 *
	 * @return array Associative array of $query_arg => $value pairs.
	 */
	public function get_user_fields() {
		$user_roles = wp_get_current_user()->roles;
		// If multisite, also consider network administrators.
		if ( is_multisite() && current_user_can( 'manage_network' ) ) {
			$user_roles[] = 'network_administrator';
		}
		$user_roles = array_unique( $user_roles );

		return array(
			'user_roles' => implode( ',', $user_roles ),
		);
	}

	/**
	 * Unregisters the site on the proxy.
	 *
	 * @since 1.20.0
	 *
	 * @param Credentials $credentials Credentials instance.
	 * @return array|WP_Error Response data on success, otherwise WP_Error object.
	 */
	public function unregister_site( Credentials $credentials ) {
		return $this->request( self::OAUTH2_DELETE_SITE_URI, $credentials );
	}

	/**
	 * Registers the site on the proxy.
	 *
	 * @since 1.68.0
	 *
	 * @param string $mode Sync mode.
	 * @return string|WP_Error Redirect URL on success, otherwise an error.
	 */
	public function register_site( $mode = 'async' ) {
		return $this->send_site_fields( null, $mode );
	}

	/**
	 * Synchronizes site fields with the proxy.
	 *
	 * @since 1.5.0
	 * @since 1.68.0 Updated the function to return redirect URL.
	 *
	 * @param Credentials $credentials Credentials instance.
	 * @param string      $mode        Sync mode.
	 * @return string|WP_Error Redirect URL on success, otherwise an error.
	 */
	public function sync_site_fields( Credentials $credentials, $mode = 'async' ) {
		return $this->send_site_fields( $credentials, $mode );
	}

	/**
	 * Sends site fields to the proxy.
	 *
	 * @since 1.68.0
	 * @since 1.192.0 Includes the `state` value that the proxy returns on every `oauth2callback` redirect.
	 *
	 * @param Credentials $credentials Credentials instance.
	 * @param string      $mode        Sync mode.
	 * @return string|WP_Error Redirect URL on success, otherwise an error.
	 */
	private function send_site_fields( ?Credentials $credentials = null, $mode = 'async' ) {
		$response = $this->request(
			self::OAUTH2_SITE_URI,
			$credentials,
			array(
				'return' => 'response',
				'mode'   => $mode,
				'body'   => array_merge(
					$this->get_site_fields(),
					$this->get_user_fields(),
					$this->get_metadata_fields(),
					array(
						'scope' => implode( ' ', $this->required_scopes ),
						// Binds the authorization the proxy starts to the current user, like `OAuth_Client::get_authentication_url()`.
						'state' => wp_create_nonce( OAuth_Client::STATE_NONCE_ACTION ),
					)
				),
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$redirect_to = wp_remote_retrieve_header( $response, self::HEADER_REDIRECT_TO );
		if ( empty( $redirect_to ) ) {
			return new WP_Error(
				'failed_to_retrive_redirect',
				__( 'Failed to retrieve redirect URL.', 'google-site-kit' ),
				array( 'status' => 500 )
			);
		}

		return $redirect_to;
	}

	/**
	 * Exchanges a site code for client credentials from the proxy.
	 *
	 * @since 1.1.2
	 *
	 * @param string $site_code        Site code identifying the site.
	 * @param string $undelegated_code Undelegated code identifying the undelegated token.
	 * @return array|WP_Error Response data containing site_id and site_secret on success, WP_Error object on failure.
	 */
	public function exchange_site_code( $site_code, $undelegated_code ) {
		$response_data = $this->request(
			self::OAUTH2_SITE_URI,
			null,
			array(
				'body' => array(
					'code'      => $undelegated_code,
					'site_code' => $site_code,
				),
			)
		);

		if ( is_wp_error( $response_data ) ) {
			return $response_data;
		}

		if ( ! isset( $response_data['site_id'], $response_data['site_secret'] ) ) {
			return new WP_Error(
				'oauth_credentials_not_exist',
				__( 'OAuth credentials haven\'t been found.', 'google-site-kit' ),
				array( 'status' => 401 )
			);
		}

		return $response_data;
	}

	/**
	 * Gets remote features.
	 *
	 * @since 1.27.0
	 * @since 1.104.0 Added `php_version` to request.
	 * @since 1.167.0 Added `amp_mode` to request.
	 *
	 * @param Credentials $credentials Credentials instance.
	 * @return array|WP_Error Decoded JSON body of the proxy's response, or WP_Error on failure.
	 */
	public function get_features( Credentials $credentials ) {
		global $wp_version;

		$platform               = self::get_platform();
		$user_count             = count_users();
		$connectable_user_count = isset( $user_count['avail_roles']['administrator'] ) ? $user_count['avail_roles']['administrator'] : 0;
		$amp_mode               = $this->context->get_amp_mode();

		$body = array(
			'platform'               => $platform . '/google-site-kit',
			'version'                => GOOGLESITEKIT_VERSION,
			'platform_version'       => $wp_version,
			'php_version'            => phpversion(),
			'user_count'             => $user_count['total_users'],
			'connectable_user_count' => $connectable_user_count,
			'connected_user_count'   => $this->count_connected_users(),
			'amp_mode'               => $amp_mode ? $amp_mode : '',
		);

		/**
		 * Filters additional context data sent with the body of a remote-controlled features request.
		 *
		 * @since 1.71.0
		 *
		 * @param array $body Context data to be sent with the features request.
		 */
		$body = apply_filters( 'googlesitekit_features_request_data', $body );

		return $this->request( self::FEATURES_URI, $credentials, array( 'body' => $body ) );
	}

	/**
	 * Gets the number of users who are connected (i.e. authenticated /
	 * have an access token).
	 *
	 * @since 1.71.0
	 *
	 * @return int Number of WordPress user accounts connected to SiteKit.
	 */
	public function count_connected_users() {
		$user_options    = new User_Options( $this->context );
		$connected_users = get_users(
			array(
				'meta_key'     => $user_options->get_meta_key( OAuth_Client::OPTION_ACCESS_TOKEN ), // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
				'meta_compare' => 'EXISTS',
				'role'         => 'administrator',
				'fields'       => 'ID',
			)
		);

		return count( $connected_users );
	}

	/**
	 * Gets the platform.
	 *
	 * @since 1.37.0
	 *
	 * @return string WordPress multisite or WordPress.
	 */
	public static function get_platform() {
		if ( is_multisite() ) {
			return 'wordpress-multisite';
		}
		return 'wordpress'; // phpcs:ignore WordPress.WP.CapitalPDangit.MisspelledInText
	}

	/**
	 * Sends survey trigger ID to the proxy.
	 *
	 * @since 1.35.0
	 *
	 * @param Credentials $credentials  Credentials instance.
	 * @param string      $access_token Access token.
	 * @param string      $trigger_id   Token ID.
	 * @return array|WP_Error Decoded JSON body of the proxy's response, or WP_Error on failure.
	 */
	public function send_survey_trigger( Credentials $credentials, $access_token, $trigger_id ) {
		return $this->request(
			self::SURVEY_TRIGGER_URI,
			$credentials,
			array(
				'access_token' => $access_token,
				'json_request' => true,
				'body'         => array(
					'trigger_context' => array(
						'trigger_id' => $trigger_id,
						'language'   => get_user_locale(),
					),
				),
			)
		);
	}

	/**
	 * Sends survey event to the proxy.
	 *
	 * @since 1.35.0
	 *
	 * @param Credentials     $credentials  Credentials instance.
	 * @param string          $access_token Access token.
	 * @param array|\stdClass $session      Session object.
	 * @param array|\stdClass $event        Event object.
	 * @return array|WP_Error Decoded JSON body of the proxy's response, or WP_Error on failure.
	 */
	public function send_survey_event( Credentials $credentials, $access_token, $session, $event ) {
		return $this->request(
			self::SURVEY_EVENT_URI,
			$credentials,
			array(
				'access_token' => $access_token,
				'json_request' => true,
				'body'         => array(
					'session' => $session,
					'event'   => $event,
				),
			)
		);
	}

	/**
	 * Gets the remote notifications for the site from the proxy.
	 *
	 * The service accepts only a `GET` here. `request()` leaves the site
	 * secret out of a `GET`, so it never appears in the URL. It sends the
	 * access token, when there is one, so the service can tell which user
	 * the notifications are for.
	 *
	 * @since n.e.x.t
	 *
	 * @param Credentials $credentials  Credentials instance.
	 * @param string      $access_token Access token of the current user, or an empty string without one.
	 * @return array|WP_Error The response of the proxy, or WP_Error on failure.
	 */
	public function get_notifications( Credentials $credentials, $access_token ) {
		return $this->request(
			self::NOTIFICATIONS_URI,
			$credentials,
			array(
				'access_token' => $access_token,
				'method'       => 'GET',
				'return'       => 'response',
				'body'         => array(
					'hl' => get_user_locale(),
				),
			)
		);
	}

	/**
	 * Marks a remote notification with the given state on the proxy.
	 *
	 * @since n.e.x.t
	 *
	 * @param Credentials $credentials        Credentials instance.
	 * @param string      $access_token       Access token of the current user, or an empty string without one.
	 * @param string      $notification_id    Notification ID.
	 * @param string      $notification_state Notification state, such as `accepted` or `dismissed`.
	 * @return array|WP_Error The response of the proxy, or WP_Error on failure.
	 */
	public function mark_notification( Credentials $credentials, $access_token, $notification_id, $notification_state ) {
		return $this->request(
			self::NOTIFICATIONS_MARK_URI,
			$credentials,
			array(
				'access_token' => $access_token,
				'return'       => 'response',
				'body'         => array(
					'notification_id'    => $notification_id,
					'notification_state' => $notification_state,
				),
			)
		);
	}

	/**
	 * Sends feedback to the proxy.
	 *
	 * @since 1.192.0
	 *
	 * @param Credentials $credentials  Credentials instance.
	 * @param string      $access_token Access token.
	 * @param array       $feedback     Feedback data, with `namespace`, `group`, `key`, and `value` keys.
	 * @return array|WP_Error Decoded JSON body of the proxy's response, or WP_Error on failure.
	 */
	public function send_feedback( Credentials $credentials, $access_token, array $feedback ) {
		return $this->request(
			self::FEEDBACK_URI,
			$credentials,
			array(
				'access_token' => $access_token,
				'json_request' => true,
				'body'         => array_merge(
					$feedback,
					array(
						'language'       => get_user_locale(),
						'plugin_version' => GOOGLESITEKIT_VERSION,
					)
				),
			)
		);
	}

	/**
	 * Sends a benchmarking insight request to the proxy.
	 *
	 * The request names the plugin release in its `User-Agent` header, so the
	 * service can tie each request to the release that computed it. The
	 * service answers with the operation it started or joined together with a
	 * `Retry-After` header, the seconds to wait before the first read of the
	 * operation, which the answer carries as `retryAfter`.
	 *
	 * @since 1.192.0
	 * @since 1.194.0 Sends the application name as the `User-Agent` header, and returns the `Retry-After` header of the response as `retryAfter`.
	 *
	 * @param Credentials $credentials  Credentials instance.
	 * @param string      $access_token Access token.
	 * @param array       $payload      Benchmarking insight request payload.
	 * @param string      $language_tag Language tag for the generated insight, such as `de-DE`.
	 * @return array|WP_Error Operation, or generated insight when the proxy returns it from its cache, with the response's `Retry-After` header as `retryAfter` when it has one, or WP_Error on failure.
	 */
	public function send_benchmarking_insight_request( Credentials $credentials, $access_token, array $payload, $language_tag ) {
		return $this->request(
			add_query_arg( 'hl', $language_tag, self::BENCHMARKING_INSIGHT_URI ),
			$credentials,
			array(
				'access_token'       => $access_token,
				'json_request'       => true,
				'return_retry_after' => true,
				'headers'            => array(
					'User-Agent' => self::get_application_name(),
				),
				'body'               => array_merge( $payload, array( 'async' => true ) ),
			)
		);
	}

	/**
	 * Sends a conversion insight request to the proxy.
	 *
	 * The request names the plugin release in its `User-Agent` header, so the
	 * service can tie each request to the release that computed it. The
	 * service answers with the operation it started or joined together with a
	 * `Retry-After` header, the seconds to wait before the first read of the
	 * operation, which the answer carries as `retryAfter`.
	 *
	 * @since 1.193.0
	 * @since 1.194.0 Returns the `Retry-After` header of the response as `retryAfter`.
	 *
	 * @param Credentials $credentials  Credentials instance.
	 * @param string      $access_token Access token.
	 * @param array       $payload      Conversion insight request payload: the `events` the insight is written from, and the names of the widget's two key action tiles in the user's language, `count_label`, such as `Total sales`, and `rate_label`, such as `Sales rate`.
	 * @param string      $language_tag Language tag for the generated insight, such as `de-DE`.
	 * @return array|WP_Error Operation, or generated insight when the proxy returns it from its cache, with the response's `Retry-After` header as `retryAfter` when it has one, or WP_Error on failure.
	 */
	public function send_conversion_insight_request( Credentials $credentials, $access_token, array $payload, $language_tag ) {
		return $this->request(
			add_query_arg( 'hl', $language_tag, self::CONVERSION_INSIGHT_URI ),
			$credentials,
			array(
				'access_token'       => $access_token,
				'json_request'       => true,
				'return_retry_after' => true,
				'headers'            => array(
					'User-Agent' => self::get_application_name(),
				),
				'body'               => array_merge( $payload, array( 'async' => true ) ),
			)
		);
	}

	/**
	 * Gets an AI operation from the proxy.
	 *
	 * The service answers a read of an operation that still runs with a
	 * `Retry-After` header, the seconds to wait before the next read, which
	 * the answer carries as `retryAfter`.
	 *
	 * @since 1.192.0
	 * @since 1.193.0 Renamed from `get_benchmarking_insight_operation()`.
	 * @since 1.194.0 Returns the `Retry-After` header of the response as `retryAfter`.
	 *
	 * @param Credentials $credentials  Credentials instance.
	 * @param string      $access_token Access token.
	 * @param string      $operation_id Operation ID.
	 * @return array|WP_Error Operation, with the response's `Retry-After` header as `retryAfter` when it has one, or WP_Error on failure.
	 */
	public function get_ai_operation( Credentials $credentials, $access_token, $operation_id ) {
		return $this->request(
			sprintf( self::AI_OPERATION_URI, rawurlencode( $operation_id ) ),
			$credentials,
			array(
				'access_token'       => $access_token,
				'method'             => 'GET',
				'return_retry_after' => true,
			)
		);
	}

	/**
	 * Sends a vote on an AI insight to the proxy.
	 *
	 * The vote also includes the language and region of the current user's
	 * WordPress locale as `locale`, such as `de_DE` for `de_DE_formal`, the
	 * same value the insight request sends as `hl`, and the time it is sent,
	 * in UTC, as `client_timestamp`.
	 *
	 * @since 1.194.0
	 *
	 * @param Credentials $credentials  Credentials instance.
	 * @param string      $access_token Access token.
	 * @param array       $feedback     The vote, with `interaction_id`, `feature`, `scenario_code`, `sentiment`, and `reasons` when it has any.
	 * @return array|WP_Error Decoded JSON body of the proxy's response, or WP_Error on failure.
	 */
	public function send_ai_feedback( Credentials $credentials, $access_token, array $feedback ) {
		return $this->request(
			self::AI_FEEDBACK_URI,
			$credentials,
			array(
				'access_token' => $access_token,
				'json_request' => true,
				'body'         => array_merge(
					$feedback,
					array(
						'locale'           => $this->context->get_locale( 'user', 'language-variant' ),
						'client_timestamp' => gmdate( 'Y-m-d\TH:i:s\Z' ),
					)
				),
			)
		);
	}
}
