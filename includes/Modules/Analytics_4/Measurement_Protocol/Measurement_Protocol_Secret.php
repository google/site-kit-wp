<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Measurement_Protocol_Secret
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol;

use Exception;
use Google\Site_Kit\Modules\Analytics_4;
use Google\Site_Kit\Modules\Analytics_4\Settings;
use Google\Site_Kit_Dependencies\Google\Service\Exception as Google_Service_Exception;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaMeasurementProtocolSecret;
use WP_Error;

/**
 * Class that finds or creates the Measurement Protocol secret of the connected web data stream, and stores, reads and clears it.
 *
 * @since 1.193.0
 * @access private
 * @ignore
 */
class Measurement_Protocol_Secret {

	/**
	 * Display name of the Measurement Protocol secret that Site Kit uses. It is an API value, so it is not translated.
	 *
	 * @since 1.193.0
	 */
	const DISPLAY_NAME = 'Site Kit by Google';

	/**
	 * Analytics 4 settings instance.
	 *
	 * @since 1.193.0
	 * @var Settings
	 */
	private $settings;

	/**
	 * Measurement_Protocol_Settings instance.
	 *
	 * @since 1.193.0
	 * @var Measurement_Protocol_Settings
	 */
	private $measurement_protocol_settings;

	/**
	 * Function that returns the Google Analytics Admin service.
	 *
	 * @since 1.193.0
	 * @var callable
	 */
	private $get_service;

	/**
	 * Constructor.
	 *
	 * @since 1.193.0
	 *
	 * @param Settings                      $settings                      Analytics 4 settings instance.
	 * @param Measurement_Protocol_Settings $measurement_protocol_settings Measurement_Protocol_Settings instance.
	 * @param callable                      $get_service                   Function that returns the Google Analytics Admin service.
	 */
	public function __construct( Settings $settings, Measurement_Protocol_Settings $measurement_protocol_settings, callable $get_service ) {
		$this->settings                      = $settings;
		$this->measurement_protocol_settings = $measurement_protocol_settings;
		$this->get_service                   = $get_service;
	}

	/**
	 * Gets the stored secret value when it belongs to the connected property and web data stream.
	 *
	 * @since 1.193.0
	 *
	 * @return string The secret value, or an empty string when no secret is stored for the connected web data stream.
	 */
	public function get_api_secret() {
		$stored_secret = $this->measurement_protocol_settings->get();
		$settings      = $this->settings->get();

		if ( $stored_secret['propertyID'] !== $settings['propertyID'] || $stored_secret['webDataStreamID'] !== $settings['webDataStreamID'] ) {
			return '';
		}

		return $stored_secret['secretValue'];
	}

	/**
	 * Gets the ID of the stored secret when it belongs to the connected property and web data stream.
	 *
	 * @since 1.194.0
	 *
	 * @return string The secret ID, or an empty string when no secret is stored for the connected web data stream.
	 */
	public function get_secret_id() {
		if ( empty( $this->get_api_secret() ) ) {
			return '';
		}

		return $this->measurement_protocol_settings->get()['secretID'];
	}

	/**
	 * Gets how Site Kit got the stored secret when it belongs to the connected property and web data stream.
	 *
	 * @since n.e.x.t
	 *
	 * @return string `adopted` for a "Site Kit by Google" secret that Site Kit found, `created` for one it created,
	 *                or an empty string when no secret is stored for the connected web data stream.
	 */
	public function get_source() {
		if ( empty( $this->get_api_secret() ) ) {
			return '';
		}

		return $this->measurement_protocol_settings->get()['source'];
	}

	/**
	 * Gets the status of the stored secret.
	 *
	 * @since n.e.x.t
	 *
	 * @return string `set` for a secret of the connected property and web data stream, `other-stream` for another
	 *                property or stream, or `not-set` when none is stored.
	 */
	public function get_status() {
		if ( ! empty( $this->get_api_secret() ) ) {
			return 'set';
		}

		// With a value stored, `get_api_secret()` is empty only for another property or web data stream.
		if ( ! empty( $this->measurement_protocol_settings->get()['secretValue'] ) ) {
			return 'other-stream';
		}

		return 'not-set';
	}

	/**
	 * Stores the given secret when it belongs to the connected property and web data stream.
	 *
	 * @since 1.193.0
	 * @since n.e.x.t Saves how Site Kit got the secret.
	 *
	 * @param GoogleAnalyticsAdminV1betaMeasurementProtocolSecret $secret Secret returned by the Google Analytics Admin API.
	 * @param string                                              $source How Site Kit got the secret: `adopted` for a "Site Kit by Google" secret
	 *                                                                    it found, or `created` for one it created.
	 * @return bool True if the secret was stored, otherwise false.
	 */
	public function store( GoogleAnalyticsAdminV1betaMeasurementProtocolSecret $secret, $source ) {
		$secret_value = $secret->getSecretValue();

		if ( empty( $secret_value ) || ! preg_match( '#^properties/([^/]+)/dataStreams/([^/]+)/measurementProtocolSecrets/([^/]+)$#', $secret->getName(), $matches ) ) {
			return false;
		}

		list( , $property_id, $web_data_stream_id, $secret_id ) = $matches;

		$settings = $this->settings->get();

		if ( $property_id !== $settings['propertyID'] || $web_data_stream_id !== $settings['webDataStreamID'] ) {
			return false;
		}

		$is_stored = $this->measurement_protocol_settings->set(
			array(
				'secretValue'     => $secret_value,
				'propertyID'      => $property_id,
				'webDataStreamID' => $web_data_stream_id,
				'secretID'        => $secret_id,
				'source'          => $source,
			)
		);

		if ( ! $is_stored ) {
			return false;
		}

		$this->settings->merge( array( 'measurementProtocolSecretID' => $secret_id ) );

		return true;
	}

	/**
	 * Finds the "Site Kit by Google" secret on the connected web data stream and stores it.
	 *
	 * @since 1.193.0
	 * @since n.e.x.t Stores the secret it finds with the source `adopted`.
	 *
	 * @return bool|WP_Error True if a "Site Kit by Google" secret was found, false if there is none,
	 *                       or a WP_Error when no web data stream is connected or the request fails.
	 */
	public function adopt() {
		$settings = $this->settings->get();

		if ( empty( $settings['propertyID'] ) || empty( $settings['webDataStreamID'] ) ) {
			return new WP_Error(
				'missing_required_setting',
				__( 'No connected Google Analytics web data stream.', 'google-site-kit' ),
				array( 'status' => 500 )
			);
		}

		$parent     = Analytics_4::get_web_data_stream_name( $settings['propertyID'], $settings['webDataStreamID'] );
		$page_token = '';

		try {
			/**
			 * Google Analytics Admin service instance.
			 *
			 * @var GoogleAnalyticsAdmin $service
			 */
			$service = ( $this->get_service )();

			do {
				$response = $service
					->properties_dataStreams_measurementProtocolSecrets // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
					->listPropertiesDataStreamsMeasurementProtocolSecrets( $parent, array( 'pageToken' => $page_token ) );

				foreach ( $response->getMeasurementProtocolSecrets() as $secret ) {
					if ( self::DISPLAY_NAME === $secret->getDisplayName() ) {
						// The secret counts as found even when it is not stored, so that no second "Site Kit by Google"
						// secret is created; `get_api_secret()` tells whether it was stored.
						$this->store( $secret, 'adopted' );

						return true;
					}
				}

				$page_token = $response->getNextPageToken();
			} while ( ! empty( $page_token ) );
		} catch ( Google_Service_Exception $error ) {
			return self::exception_to_error( $error );
		} catch ( Exception $error ) {
			return new WP_Error( 'analytics_admin_request_failed', $error->getMessage() );
		}

		return false;
	}

	/**
	 * Stores the "Site Kit by Google" secret of the connected web data stream, and creates it when there is none.
	 *
	 * @since 1.194.0
	 *
	 * @return true|WP_Error True if the secret is stored, otherwise a WP_Error.
	 */
	public function create() {
		$is_adopted = $this->adopt();

		if ( is_wp_error( $is_adopted ) ) {
			return $is_adopted;
		}

		if ( ! $is_adopted ) {
			$settings = $this->settings->get();
			$secret   = new GoogleAnalyticsAdminV1betaMeasurementProtocolSecret();
			$secret->setDisplayName( self::DISPLAY_NAME );

			try {
				/**
				 * Google Analytics Admin service instance.
				 *
				 * @var GoogleAnalyticsAdmin $service
				 */
				$service = ( $this->get_service )();

				$created_secret = $service
					->properties_dataStreams_measurementProtocolSecrets // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
					->create( Analytics_4::get_web_data_stream_name( $settings['propertyID'], $settings['webDataStreamID'] ), $secret );
			} catch ( Google_Service_Exception $error ) {
				return self::exception_to_error( $error );
			}

			$this->store( $created_secret, 'created' );
		}

		// `store()` skips a secret that has no value or whose property or web data stream is no longer the connected one,
		// and fails when the secret can't be saved.
		if ( empty( $this->get_api_secret() ) ) {
			return new WP_Error(
				'measurement_protocol_secret_not_stored',
				__( 'Site Kit couldn’t save the Measurement Protocol secret for the connected Google Analytics web data stream. Reload the page and try again.', 'google-site-kit' ),
				array( 'status' => 409 )
			);
		}

		return true;
	}

	/**
	 * Checks that Google Analytics still has the stored secret, and stores its current value with the same source.
	 *
	 * Call it only while a secret is stored: with none, the request goes out with no secret ID.
	 *
	 * @since 1.194.0
	 *
	 * @return bool|WP_Error True if Google Analytics still has the secret. False when Google Analytics answers that the secret
	 *                       is not found, after clearing the stored secret. A WP_Error when the request fails for another
	 *                       reason, which keeps the stored secret.
	 */
	public function refresh() {
		$settings = $this->settings->get();
		$name     = Analytics_4::get_web_data_stream_name( $settings['propertyID'], $settings['webDataStreamID'] ) . '/measurementProtocolSecrets/' . $this->get_secret_id();

		try {
			/**
			 * Google Analytics Admin service instance.
			 *
			 * @var GoogleAnalyticsAdmin $service
			 */
			$service = ( $this->get_service )();

			$secret = $service
				->properties_dataStreams_measurementProtocolSecrets // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase -- Google API client property.
				->get( $name );
		} catch ( Google_Service_Exception $error ) {
			if ( 404 === $error->getCode() ) {
				$this->clear();

				return false;
			}

			return self::exception_to_error( $error );
		} catch ( Exception $error ) {
			return new WP_Error( 'analytics_admin_request_failed', $error->getMessage() );
		}

		$this->store( $secret, $this->get_source() );

		return true;
	}

	/**
	 * Converts an error response of the Google Analytics Admin API to a WP_Error.
	 *
	 * @since 1.194.0
	 *
	 * @param Google_Service_Exception $exception Exception thrown for the error response. Its message is the response body.
	 * @return WP_Error The Editor access error for a 403 `PERMISSION_DENIED` response. Otherwise an error with the `error.message` of the response,
	 *                  or with the whole response body when it has no `error.message`.
	 *                  Its data has the HTTP status as `status` and the `error.status` of the response as `reason`.
	 */
	public static function exception_to_error( Google_Service_Exception $exception ) {
		$body = json_decode( $exception->getMessage(), true );
		$data = array(
			'status' => $exception->getCode(),
			'reason' => $body['error']['status'] ?? '',
		);

		if ( 403 === $data['status'] && 'PERMISSION_DENIED' === $data['reason'] ) {
			return new WP_Error(
				'analytics_editor_access_required',
				__( 'You need Editor access to this Google Analytics property to complete this step.', 'google-site-kit' ),
				$data
			);
		}

		return new WP_Error(
			'analytics_admin_request_failed',
			$body['error']['message'] ?? $exception->getMessage(),
			$data
		);
	}

	/**
	 * Deletes the stored secret and empties the `measurementProtocolSecretID` setting.
	 *
	 * @since 1.193.0
	 */
	public function clear() {
		$this->measurement_protocol_settings->delete();
		$this->settings->merge( array( 'measurementProtocolSecretID' => '' ) );
	}
}
