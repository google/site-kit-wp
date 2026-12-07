<?php
/**
 * REST_Date_Picker_ControllerTest
 *
 * @package   Google\Site_Kit\Tests\Core\Date_Picker
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Date_Picker;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Date_Picker\Date_Picker_Settings;
use Google\Site_Kit\Core\Date_Picker\REST_Date_Picker_Controller;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Tests\Dashboard_Sharing_Trait;
use Google\Site_Kit\Tests\Fake_Site_Connection_Trait;
use Google\Site_Kit\Tests\RestTestTrait;
use Google\Site_Kit\Tests\TestCase;
use WP_REST_Request;

class REST_Date_Picker_ControllerTest extends TestCase {

	use Dashboard_Sharing_Trait;
	use Fake_Site_Connection_Trait;
	use RestTestTrait;

	const ROUTE = '/' . REST_Routes::REST_ROOT . '/core/site/data/date-picker-usage';

	/**
	 * Date_Picker_Settings instance.
	 *
	 * @var Date_Picker_Settings
	 */
	private $settings;

	/**
	 * REST_Date_Picker_Controller instance.
	 *
	 * @var REST_Date_Picker_Controller
	 */
	private $controller;

	/**
	 * Context instance.
	 *
	 * @var Context
	 */
	private $context;

	public function set_up() {
		parent::set_up();

		$user_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );

		$this->context    = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$this->settings   = new Date_Picker_Settings( new Options( $this->context ) );
		$this->controller = new REST_Date_Picker_Controller( $this->settings );

		delete_option( Date_Picker_Settings::OPTION );
		$this->settings->register();

		remove_all_filters( 'googlesitekit_rest_routes' );
		remove_all_filters( 'googlesitekit_apifetch_preload_paths' );
		$this->controller->register();
		$this->register_rest_routes();
	}

	public function tear_down() {
		parent::tear_down();
		// This ensures the REST server is initialized fresh for each test using it.
		unset( $GLOBALS['wp_rest_server'] );
	}

	public function test_register() {
		$this->assertArrayHasKey( self::ROUTE, rest_get_server()->get_routes(), 'The date picker usage route should be registered.' );
		$this->assertContains(
			self::ROUTE,
			apply_filters( 'googlesitekit_apifetch_preload_paths', array() ),
			'The date picker usage route should be preloaded.'
		);
	}

	public function test_get() {
		$this->grant_view_dashboard_permission();

		$response = rest_get_server()->dispatch( new WP_REST_Request( 'GET', self::ROUTE ) );

		$this->assertEquals( 200, $response->get_status(), 'The request should succeed.' );
		$this->assertSame(
			array(
				'active'    => false,
				'modesUsed' => array(),
			),
			$response->get_data(),
			'The response should contain the default value when nothing is stored.'
		);

		$stored = array(
			'active'    => true,
			'modesUsed' => array( 'custom' ),
		);
		$this->settings->set( $stored );

		$response = rest_get_server()->dispatch( new WP_REST_Request( 'GET', self::ROUTE ) );

		$this->assertSame( $stored, $response->get_data(), 'The response should contain the stored value.' );
	}

	public function data_recorded_selections() {
		return array(
			'default preset'     => array( 'preset', false, false ),
			'non-default preset' => array( 'preset', true, true ),
			'calendar month'     => array( 'calendarMonth', false, true ),
			'custom range'       => array( 'custom', false, true ),
		);
	}

	/**
	 * @dataProvider data_recorded_selections
	 *
	 * @param string $mode            The kind of selection to record.
	 * @param bool   $active          The `active` value to send.
	 * @param bool   $expected_active The expected `active` value in the response.
	 */
	public function test_post( $mode, $active, $expected_active ) {
		$this->grant_view_dashboard_permission();

		$response = $this->post_usage(
			array(
				'mode'   => $mode,
				'active' => $active,
			)
		);

		$this->assertEquals( 200, $response->get_status(), 'The request should succeed.' );
		$this->assertSame(
			array(
				'active'    => $expected_active,
				'modesUsed' => array( $mode ),
			),
			$response->get_data(),
			'The response should contain the updated value.'
		);
		$this->assertSame( $response->get_data(), $this->settings->get(), 'The updated value should be stored.' );
	}

	public function test_post__never_removes_recorded_values() {
		$this->grant_view_dashboard_permission();

		$this->post_usage(
			array(
				'mode'   => 'custom',
				'active' => true,
			)
		);
		$response = $this->post_usage(
			array(
				'mode'   => 'preset',
				'active' => false,
			)
		);

		$this->assertSame(
			array(
				'active'    => true,
				'modesUsed' => array( 'custom', 'preset' ),
			),
			$response->get_data(),
			'Later requests should add to the record without removing anything.'
		);
	}

	public function data_invalid_payloads() {
		return array(
			'missing data'       => array( null, 'rest_missing_callback_param' ),
			'missing mode'       => array( array( 'active' => true ), 'rest_invalid_param' ),
			'unknown mode'       => array(
				array(
					'mode'   => 'unknown',
					'active' => true,
				),
				'rest_invalid_param',
			),
			'missing active'     => array( array( 'mode' => 'preset' ), 'rest_invalid_param' ),
			'non-boolean active' => array(
				array(
					'mode'   => 'preset',
					'active' => 'maybe',
				),
				'rest_invalid_param',
			),
		);
	}

	/**
	 * @dataProvider data_invalid_payloads
	 *
	 * @param array|null $data          The `data` request parameter, or null to leave it out.
	 * @param string     $expected_code The expected error code.
	 */
	public function test_post__invalid_payload( $data, $expected_code ) {
		$this->grant_view_dashboard_permission();

		$response = $this->post_usage( $data );

		$this->assertEquals( 400, $response->get_status(), 'An invalid payload should be rejected.' );
		$this->assertEquals( $expected_code, $response->get_data()['code'], 'The error code should describe the invalid payload.' );
		$this->assertFalse( $this->settings->has(), 'An invalid payload should store nothing.' );
	}

	public function test_get_and_post__allow_a_view_only_user() {
		$this->switch_to_view_only_user();

		$response = $this->post_usage(
			array(
				'mode'   => 'custom',
				'active' => true,
			)
		);
		$this->assertEquals( 200, $response->get_status(), 'A view-only user should be able to record usage.' );

		$response = rest_get_server()->dispatch( new WP_REST_Request( 'GET', self::ROUTE ) );
		$this->assertEquals( 200, $response->get_status(), 'A view-only user should be able to read usage.' );
		$this->assertSame(
			array(
				'active'    => true,
				'modesUsed' => array( 'custom' ),
			),
			$response->get_data(),
			'A view-only user should read the recorded usage.'
		);
	}

	public function test_get_and_post__forbid_a_user_who_cannot_view_the_dashboard() {
		$response = rest_get_server()->dispatch( new WP_REST_Request( 'GET', self::ROUTE ) );
		$this->assertEquals( 'rest_forbidden', $response->get_data()['code'], 'Reading usage should be forbidden.' );

		$response = $this->post_usage(
			array(
				'mode'   => 'custom',
				'active' => true,
			)
		);
		$this->assertEquals( 'rest_forbidden', $response->get_data()['code'], 'Recording usage should be forbidden.' );
		$this->assertFalse( $this->settings->has(), 'A forbidden request should store nothing.' );
	}

	private function post_usage( $data ) {
		$request = new WP_REST_Request( 'POST', self::ROUTE );

		if ( null !== $data ) {
			$request->set_body_params( array( 'data' => $data ) );
		}

		return rest_get_server()->dispatch( $request );
	}

	private function grant_view_dashboard_permission() {
		$this->fake_proxy_site_connection();
		add_filter( 'googlesitekit_setup_complete', '__return_true', 100 );

		$authentication = new Authentication( $this->context );
		$authentication->verification()->set( true );
		$authentication->get_oauth_client()->set_token(
			array(
				'access_token' => 'valid-auth-token',
			)
		);

		$this->assertTrue( current_user_can( Permissions::VIEW_DASHBOARD ), 'The administrator should be able to view the dashboard.' );
	}

	private function switch_to_view_only_user() {
		$this->fake_proxy_site_connection();
		// A view-only user can view the dashboard only after setup is complete.
		add_filter( 'googlesitekit_setup_complete', '__return_true', 100 );

		$this->share_modules_with_editors( array( 'analytics-4' ) );
		wp_set_current_user( $this->create_view_only_reader() );

		$this->assertTrue( current_user_can( Permissions::VIEW_DASHBOARD ), 'The editor should be able to view the shared dashboard.' );
		$this->assertFalse( current_user_can( Permissions::AUTHENTICATE ), 'The editor should not be an authenticated Site Kit user.' );
	}
}
