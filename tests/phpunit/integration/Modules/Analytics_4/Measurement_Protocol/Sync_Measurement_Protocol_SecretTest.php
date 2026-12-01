<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Sync_Measurement_Protocol_SecretTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Conversion_Tracking\Conversion_Tracking_Settings;
use Google\Site_Kit\Core\Storage\Encrypted_Options;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Modules\Analytics_4;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Measurement_Protocol_Secret;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Measurement_Protocol_Settings;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Sync_Measurement_Protocol_Secret;
use Google\Site_Kit\Tests\Fake_Site_Connection_Trait;
use Google\Site_Kit\Tests\FakeHttp;
use Google\Site_Kit\Tests\TestCase;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaListMeasurementProtocolSecretsResponse;
use Google\Site_Kit_Dependencies\Google\Service\GoogleAnalyticsAdmin\GoogleAnalyticsAdminV1betaMeasurementProtocolSecret;
use Google\Site_Kit_Dependencies\GuzzleHttp\Promise\FulfilledPromise;
use Google\Site_Kit_Dependencies\GuzzleHttp\Psr7\Request;
use Google\Site_Kit_Dependencies\GuzzleHttp\Psr7\Response;
use RuntimeException;

/**
 * @group Modules
 * @group Analytics_4
 */
class Sync_Measurement_Protocol_SecretTest extends TestCase {

	use Fake_Site_Connection_Trait;

	/**
	 * Analytics_4 instance.
	 *
	 * @var Analytics_4
	 */
	private $analytics;

	/**
	 * User_Options instance that the module and the sync share.
	 *
	 * @var User_Options
	 */
	private $user_options;

	/**
	 * Conversion_Tracking_Settings instance.
	 *
	 * @var Conversion_Tracking_Settings
	 */
	private $conversion_tracking_settings;

	/**
	 * Measurement_Protocol_Settings instance that reads and writes the same option as the module's own instance.
	 *
	 * @var Measurement_Protocol_Settings
	 */
	private $measurement_protocol_settings;

	/**
	 * Sync_Measurement_Protocol_Secret instance under test.
	 *
	 * @var Sync_Measurement_Protocol_Secret
	 */
	private $sync;

	/**
	 * ID of the Analytics module owner.
	 *
	 * @var int
	 */
	private $owner_id;

	/**
	 * Requests sent to the Google Analytics Admin API.
	 *
	 * @var Request[]
	 */
	private $requests;

	/**
	 * User ID of the user options when each request is sent.
	 *
	 * @var int[]
	 */
	private $request_user_ids;

	public function set_up() {
		parent::set_up();

		$this->owner_id = self::factory()->user->create( array( 'role' => 'administrator' ) );

		$context            = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$options            = new Options( $context );
		$this->user_options = new User_Options( $context, $this->owner_id );
		$authentication     = new Authentication( $context, $options, $this->user_options );

		// The owner has signed in to Site Kit with Google, so the owner can view the authenticated dashboard.
		$authentication->get_oauth_client()->set_token( array( 'access_token' => 'owner-access-token' ) );
		$authentication->verification()->set( true );
		$this->fake_site_connection();
		add_filter( 'googlesitekit_setup_complete', '__return_true', 100 );

		$this->analytics = new Analytics_4( $context, $options, $this->user_options, $authentication );
		$authentication->get_oauth_client()->set_granted_scopes( $this->analytics->get_scopes() );

		// WP-Cron runs with no current user.
		$this->user_options->switch_user( 0 );

		$this->analytics->get_settings()->merge(
			array(
				'accountID'       => '12345678',
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
				'measurementID'   => 'G-A1B2C3D4E5',
				'ownerID'         => $this->owner_id,
			)
		);

		$this->conversion_tracking_settings = new Conversion_Tracking_Settings( $options );
		$this->conversion_tracking_settings->set( array( 'enabled' => true ) );

		$this->measurement_protocol_settings = new Measurement_Protocol_Settings( new Encrypted_Options( $options ) );
		$this->requests                      = array();
		$this->request_user_ids              = array();

		$this->sync = new Sync_Measurement_Protocol_Secret(
			$this->analytics,
			$this->user_options,
			$this->conversion_tracking_settings,
			$this->analytics->get_measurement_protocol_secret()
		);
		$this->sync->register();
	}

	public function test_cron_action__adopts_when_no_secret_stored() {
		$this->fake_admin_api(
			function () {
				return $this->create_list_response( array( $this->create_secret( 'listed-secret-id', 'Site Kit by Google', 'listed-secret-value' ) ) );
			}
		);

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertSame(
			array( 'GET /v1beta/properties/123456789/dataStreams/987654321/measurementProtocolSecrets' ),
			array_map(
				fn ( Request $request ) => $request->getMethod() . ' ' . $request->getUri()->getPath(),
				$this->requests
			),
			'With no secret stored, the check should list the secrets of the web data stream.'
		);
		$this->assertSame(
			'listed-secret-value',
			$this->analytics->get_measurement_protocol_secret()->get_api_secret(),
			'The "Site Kit by Google" secret should be stored.'
		);
	}

	public function test_cron_action__refreshes_stored_secret() {
		$this->measurement_protocol_settings->set(
			array(
				'secretValue'     => 'test-secret-value',
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
				'secretID'        => 'test-secret-id',
			)
		);
		$this->analytics->get_settings()->merge( array( 'measurementProtocolSecretID' => '' ) );
		$this->fake_admin_api(
			function () {
				return new Response( 200, array(), wp_json_encode( $this->create_secret( 'test-secret-id', 'Site Kit by Google', 'refreshed-secret-value' ) ) );
			}
		);

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertSame(
			array( 'GET /v1beta/properties/123456789/dataStreams/987654321/measurementProtocolSecrets/test-secret-id' ),
			array_map(
				fn ( Request $request ) => $request->getMethod() . ' ' . $request->getUri()->getPath(),
				$this->requests
			),
			'The check should request the stored secret, even with an empty `measurementProtocolSecretID` setting.'
		);
		$this->assertSame(
			'refreshed-secret-value',
			$this->analytics->get_measurement_protocol_secret()->get_api_secret(),
			'The value that Google Analytics returns should be stored.'
		);
	}

	public function test_cron_action__adopts_when_stored_secret_cannot_be_read() {
		// A value encrypted with other keys fails the salt check of `Data_Encryption::decrypt()`, as on a site copied to another server.
		update_option( Measurement_Protocol_Settings::OPTION, base64_encode( str_repeat( 'x', 64 ) ) );
		$this->analytics->get_settings()->merge( array( 'measurementProtocolSecretID' => 'test-secret-id' ) );
		$this->fake_admin_api(
			function () {
				return $this->create_list_response( array( $this->create_secret( 'listed-secret-id', 'Site Kit by Google', 'listed-secret-value' ) ) );
			}
		);

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertSame(
			array( 'GET /v1beta/properties/123456789/dataStreams/987654321/measurementProtocolSecrets' ),
			array_map(
				fn ( Request $request ) => $request->getMethod() . ' ' . $request->getUri()->getPath(),
				$this->requests
			),
			'A stored secret that the site cannot read should send the check to the list of secrets, even with an ID in the `measurementProtocolSecretID` setting.'
		);
		$this->assertSame(
			'listed-secret-value',
			$this->analytics->get_measurement_protocol_secret()->get_api_secret(),
			'The "Site Kit by Google" secret should be stored again.'
		);
	}

	public function test_cron_action__clears_deleted_secret() {
		$this->measurement_protocol_settings->set(
			array(
				'secretValue'     => 'test-secret-value',
				'propertyID'      => '123456789',
				'webDataStreamID' => '987654321',
				'secretID'        => 'test-secret-id',
			)
		);
		$this->analytics->get_settings()->merge( array( 'measurementProtocolSecretID' => '' ) );
		$this->fake_admin_api(
			function () {
				return new Response(
					404,
					array(),
					wp_json_encode(
						array(
							'error' => array(
								'code'    => 404,
								'message' => 'Requested entity was not found.',
								'status'  => 'NOT_FOUND',
							),
						)
					)
				);
			}
		);

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertSame(
			array( 'GET /v1beta/properties/123456789/dataStreams/987654321/measurementProtocolSecrets/test-secret-id' ),
			array_map(
				fn ( Request $request ) => $request->getMethod() . ' ' . $request->getUri()->getPath(),
				$this->requests
			),
			'The check should request the stored secret alone, even with an empty `measurementProtocolSecretID` setting, and create no secret after the 404.'
		);
		$this->assertOptionNotExists(
			Measurement_Protocol_Settings::OPTION,
			'The stored secret should be deleted once Google Analytics no longer has it.'
		);
	}

	public function test_cron_action__sends_no_create_request() {
		$this->fake_admin_api(
			function () {
				return $this->create_list_response( array( $this->create_secret( 'other-secret-id', 'Other secret', 'other-secret-value' ) ) );
			}
		);

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertSame(
			array( 'GET' ),
			array_map( fn ( Request $request ) => $request->getMethod(), $this->requests ),
			'The check should list the secrets, and create none.'
		);
		$this->assertOptionNotExists(
			Measurement_Protocol_Settings::OPTION,
			'A secret with another name should not be stored.'
		);
	}

	public function test_cron_action__runs_as_owner() {
		$this->fake_admin_api(
			function () {
				return $this->create_list_response( array( $this->create_secret( 'listed-secret-id', 'Site Kit by Google', 'listed-secret-value' ) ) );
			}
		);

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertSame(
			array( $this->owner_id ),
			$this->request_user_ids,
			'The check should send its request as the Analytics module owner.'
		);
		$this->assertSame( 0, $this->user_options->get_user_id(), 'The user should be switched back after the check.' );
	}

	public function test_cron_action__schedules_next_run_a_day_later() {
		$next_run = false;
		$this->fake_admin_api(
			function () use ( &$next_run ) {
				$next_run = wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION );

				return $this->create_list_response( array() );
			}
		);

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertEqualsWithDelta(
			time() + DAY_IN_SECONDS,
			$next_run,
			1,
			'The next run should be scheduled a day later, before the check sends its request.'
		);
	}

	/**
	 * @dataProvider data_sync_not_possible
	 *
	 * @param array $settings                       Analytics settings that change.
	 * @param bool  $is_conversion_tracking_enabled Whether conversion tracking is on.
	 */
	public function test_cron_action__no_request_when_sync_not_possible( $settings, $is_conversion_tracking_enabled ) {
		$this->analytics->get_settings()->merge( $settings );
		$this->conversion_tracking_settings->set( array( 'enabled' => $is_conversion_tracking_enabled ) );
		$this->fake_admin_api(
			function () {
				return new Response( 200 );
			}
		);

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertCount( 0, $this->requests, 'The check should send no request.' );
		$this->assertFalse( wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ), 'No next run should be scheduled.' );
	}

	public function data_sync_not_possible() {
		return array(
			'no web data stream'      => array( array( 'webDataStreamID' => '' ), true ),
			'conversion tracking off' => array( array(), false ),
		);
	}

	public function test_cron_action__no_request_without_owner_dashboard_access() {
		// An administrator who never signed in to Site Kit with Google.
		$owner_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$this->analytics->get_settings()->merge( array( 'ownerID' => $owner_id ) );
		$this->fake_admin_api(
			function () {
				return new Response( 200 );
			}
		);

		do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->assertCount( 0, $this->requests, 'The check should send no request for an owner who cannot view the authenticated dashboard.' );
		$this->assertEqualsWithDelta(
			time() + DAY_IN_SECONDS,
			wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ),
			1,
			'The next run should still be scheduled a day later.'
		);
		$this->assertSame( 0, $this->user_options->get_user_id(), 'The user should be switched back after the check.' );
	}

	public function test_cron_action__restores_user_and_schedules_next_run_when_check_throws() {
		$measurement_protocol_secret = $this->createMock( Measurement_Protocol_Secret::class );
		$measurement_protocol_secret->method( 'get_api_secret' )->willReturn( 'test-secret-value' );
		$measurement_protocol_secret->method( 'refresh' )->willThrowException( new RuntimeException( 'The check failed.' ) );
		remove_all_actions( Sync_Measurement_Protocol_Secret::CRON_ACTION );
		$sync = new Sync_Measurement_Protocol_Secret(
			$this->analytics,
			$this->user_options,
			$this->conversion_tracking_settings,
			$measurement_protocol_secret
		);
		$sync->register();

		$error_message = '';
		try {
			do_action( Sync_Measurement_Protocol_Secret::CRON_ACTION );
		} catch ( RuntimeException $exception ) {
			$error_message = $exception->getMessage();
		}

		$this->assertSame( 'The check failed.', $error_message, 'The error of the secret check should reach the caller.' );
		$this->assertSame( 0, $this->user_options->get_user_id(), 'The user should be switched back when the secret check throws.' );
		$this->assertEqualsWithDelta(
			time() + DAY_IN_SECONDS,
			wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ),
			1,
			'The next run should be scheduled a day later when the secret check throws.'
		);
	}

	public function test_maybe_schedule() {
		$this->sync->maybe_schedule();

		$this->assertEqualsWithDelta(
			time(),
			wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ),
			1,
			'The check should be scheduled to run now when it can run and nothing is scheduled.'
		);
	}

	/**
	 * @dataProvider data_sync_not_possible
	 *
	 * @param array $settings                       Analytics settings that change.
	 * @param bool  $is_conversion_tracking_enabled Whether conversion tracking is on.
	 */
	public function test_maybe_schedule__sync_not_possible( $settings, $is_conversion_tracking_enabled ) {
		$this->analytics->get_settings()->merge( $settings );
		$this->conversion_tracking_settings->set( array( 'enabled' => $is_conversion_tracking_enabled ) );

		$this->sync->maybe_schedule();

		$this->assertFalse( wp_next_scheduled( Sync_Measurement_Protocol_Secret::CRON_ACTION ), 'Nothing should be scheduled when the check cannot run.' );
	}

	public function test_maybe_schedule__already_scheduled() {
		$next_run = time() + DAY_IN_SECONDS;
		wp_schedule_single_event( $next_run, Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->sync->maybe_schedule();

		$this->assertSame( array( $next_run ), $this->get_scheduled_runs(), 'The run already scheduled should stay the one run.' );
	}

	public function test_reschedule() {
		wp_schedule_single_event( time() + DAY_IN_SECONDS, Sync_Measurement_Protocol_Secret::CRON_ACTION );

		$this->sync->reschedule();

		$scheduled_runs = $this->get_scheduled_runs();
		$this->assertCount( 1, $scheduled_runs, 'One run should stay scheduled.' );
		$this->assertEqualsWithDelta( time(), $scheduled_runs[0], 1, 'The run a day away should be replaced with one that runs now.' );
	}

	public function test_reschedule__sync_not_possible() {
		wp_schedule_single_event( time() + DAY_IN_SECONDS, Sync_Measurement_Protocol_Secret::CRON_ACTION );
		$this->analytics->get_settings()->merge( array( 'webDataStreamID' => '' ) );
		$this->conversion_tracking_settings->set( array( 'enabled' => false ) );

		$this->sync->reschedule();

		$this->assertSame( array(), $this->get_scheduled_runs(), 'The run a day away should be cleared, and none scheduled, when the check cannot run.' );
	}

	/**
	 * Fakes the Google Analytics Admin API, and records each request with the user ID of the user options when it is sent.
	 *
	 * @since n.e.x.t
	 *
	 * @param callable $respond Function that takes the request and returns its response.
	 */
	private function fake_admin_api( callable $respond ) {
		FakeHttp::fake_google_http_handler(
			$this->analytics->get_client(),
			function ( Request $request ) use ( $respond ) {
				$this->requests[]         = $request;
				$this->request_user_ids[] = $this->user_options->get_user_id();

				return new FulfilledPromise( $respond( $request ) );
			}
		);
	}

	/**
	 * Creates a secret of the connected web data stream, as the Admin API returns it.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $secret_id    ID of the secret.
	 * @param string $display_name Display name of the secret.
	 * @param string $secret_value Value of the secret.
	 * @return GoogleAnalyticsAdminV1betaMeasurementProtocolSecret The secret.
	 */
	private function create_secret( $secret_id, $display_name, $secret_value ) {
		$secret = new GoogleAnalyticsAdminV1betaMeasurementProtocolSecret();
		$secret->setName( "properties/123456789/dataStreams/987654321/measurementProtocolSecrets/{$secret_id}" );
		$secret->setDisplayName( $display_name );
		$secret->setSecretValue( $secret_value );

		return $secret;
	}

	/**
	 * Creates a response of the list request that lists the given secrets.
	 *
	 * @since n.e.x.t
	 *
	 * @param GoogleAnalyticsAdminV1betaMeasurementProtocolSecret[] $secrets Secrets that the response lists.
	 * @return Response Response of the list request.
	 */
	private function create_list_response( array $secrets ) {
		$response = new GoogleAnalyticsAdminV1betaListMeasurementProtocolSecretsResponse();
		$response->setMeasurementProtocolSecrets( $secrets );

		return new Response( 200, array(), wp_json_encode( $response ) );
	}

	/**
	 * Gets the time of each scheduled run of the check.
	 *
	 * @since n.e.x.t
	 *
	 * @return int[] Time of each scheduled run.
	 */
	private function get_scheduled_runs() {
		$scheduled_runs = array();

		foreach ( (array) _get_cron_array() as $timestamp => $hooks ) {
			if ( isset( $hooks[ Sync_Measurement_Protocol_Secret::CRON_ACTION ] ) ) {
				$scheduled_runs[] = $timestamp;
			}
		}

		return $scheduled_runs;
	}
}
