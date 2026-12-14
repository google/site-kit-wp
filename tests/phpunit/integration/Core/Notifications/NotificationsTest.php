<?php
/**
 * Class Google\Site_Kit\Tests\Core\Notifications\NotificationsTest.php
 *
 * @package   Google\Site_Kit\Tests\Core\Notifications
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Notifications;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Authentication\Google_Proxy;
use Google\Site_Kit\Core\Notifications\Notifications;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use Google\Site_Kit\Core\REST_API\REST_Route;
use Google\Site_Kit\Tests\Fake_Site_Connection_Trait;
use Google\Site_Kit\Tests\RestTestTrait;
use Google\Site_Kit\Tests\TestCase;
use WP_REST_Request;

/**
 * @group Notifications
 */
class NotificationsTest extends TestCase {
	use Fake_Site_Connection_Trait;
	use RestTestTrait;

	/**
	 * Notifications instance.
	 *
	 * @var Notifications
	 */
	private $notifications;

	/**
	 * Authentication instance.
	 *
	 * @var Authentication
	 */
	private $authentication;

	public function set_up() {
		parent::set_up();

		$user = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user->ID );

		$context              = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$this->authentication = new Authentication( $context );
		$this->notifications  = new Notifications( $context, null, $this->authentication );
	}

	public function tear_down() {
		parent::tear_down();
		// This ensures the REST server is initialized fresh for each test using it.
		unset( $GLOBALS['wp_rest_server'] );
	}

	public function test_register() {
		$notifications = new Notifications( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		remove_all_filters( 'googlesitekit_rest_routes' );

		$notifications->register();

		$rest_routes = apply_filters( 'googlesitekit_rest_routes', array() );

		$routes = array_map(
			function ( REST_Route $route ) {
				return $route->get_uri();
			},
			$rest_routes
		);
		$this->assertEqualSets(
			array(
				'core/site/data/notifications',
				'core/site/data/mark-notification',
			),
			$routes,
			'Notifications should register routes for retrieving and marking notifications.'
		);
	}

	/**
	 * Data provider for the notifications routes.
	 *
	 * @return array Data sets with the route's method, path and body parameters.
	 */
	public function data_routes() {
		return array(
			'notifications'     => array( 'GET', 'core/site/data/notifications', array() ),
			'mark-notification' => array(
				'POST',
				'core/site/data/mark-notification',
				array(
					'data' => array(
						'notificationID'    => 'test-notification',
						'notificationState' => 'dismissed',
					),
				),
			),
		);
	}

	/**
	 * @dataProvider data_routes
	 */
	public function test_route__sends_the_access_token( $method, $path, $body ) {
		$this->fake_proxy_site_connection();
		$this->authentication->get_oauth_client()->set_token( array( 'access_token' => 'valid-auth-token' ) );
		$http_requests = $this->capture_http_requests( 200, array() );

		$this->dispatch_request( $method, $path, $body );

		$this->assertCount( 1, $http_requests, 'The route should send one request to the Site Kit service.' );
		$this->assertEquals( 'Bearer valid-auth-token', $http_requests[0]['args']['headers']['Authorization'], 'The request should include the access token of the administrator.' );
	}

	/**
	 * @dataProvider data_routes
	 */
	public function test_route__without_access_token( $method, $path, $body ) {
		$this->fake_proxy_site_connection();
		$http_requests = $this->capture_http_requests( 200, array() );

		$this->dispatch_request( $method, $path, $body );

		$this->assertCount( 1, $http_requests, 'The route should still send its request to the Site Kit service without an access token.' );
		$this->assertArrayNotHasKey( 'Authorization', $http_requests[0]['args']['headers'], 'The request should have no Authorization header without an access token.' );
	}

	public function test_notifications__returns_the_notifications() {
		$this->fake_proxy_site_connection();
		$this->authentication->get_oauth_client()->set_token( array( 'access_token' => 'valid-auth-token' ) );

		$notification  = array(
			'id'             => 'test-notification',
			'title'          => 'Test notification',
			'content'        => 'Test notification content.',
			'ctaURL'         => 'https://example.com/cta',
			'ctaLabel'       => 'Do it',
			'ctaTarget'      => '_blank',
			'learnMoreURL'   => 'https://example.com/learn-more',
			'learnMoreLabel' => 'Learn more',
			'dismissible'    => true,
			'dismissLabel'   => 'OK, Got it!',
		);
		$http_requests = $this->capture_http_requests( 200, array( $notification ) );

		$response = $this->dispatch_request( 'GET', 'core/site/data/notifications' );

		$this->assertEquals( 200, $response->get_status(), 'The notifications route should succeed.' );
		$this->assertEquals( array( $notification ), $response->get_data(), 'The notifications route should return each notification of the service in the shape `Notification::prepare_for_js()` gives.' );
		$this->assertEquals( 'GET', $http_requests[0]['args']['method'], 'The notifications route should send a GET request.' );
		$this->assertEquals( ( new Google_Proxy( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->url( Google_Proxy::NOTIFICATIONS_URI ), strtok( $http_requests[0]['url'], '?' ), 'The notifications route should send its request to the notifications endpoint.' );
	}

	public function test_mark_notification__sends_the_notification_to_the_service() {
		$this->fake_proxy_site_connection();
		$http_requests = $this->capture_http_requests( 200, array( 'success' => true ) );

		$response = $this->dispatch_request(
			'POST',
			'core/site/data/mark-notification',
			array(
				'data' => array(
					'notificationID'    => 'test-notification',
					'notificationState' => 'accepted',
				),
			)
		);

		$this->assertEquals( array( 'success' => true ), $response->get_data(), 'The mark route should return the result of the service.' );
		$this->assertCount( 1, $http_requests, 'The mark route should send one request to the Site Kit service.' );
		$this->assertEquals( ( new Google_Proxy( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->url( Google_Proxy::NOTIFICATIONS_MARK_URI ), $http_requests[0]['url'], 'The mark route should send its request to the notifications mark endpoint.' );
		$this->assertEquals( 'POST', $http_requests[0]['args']['method'], 'The mark route should send a POST request.' );
		$this->assertEquals( 'test-notification', $http_requests[0]['args']['body']['notification_id'], 'The mark route should send the notification ID.' );
		$this->assertEquals( 'accepted', $http_requests[0]['args']['body']['notification_state'], 'The mark route should send the notification state.' );
	}

	/**
	 * Data provider for failed replies of the Site Kit service, for each route.
	 *
	 * @return array Data sets with the route's method, path and body parameters, the reply's status and body, and the expected status of the route's error.
	 */
	public function data_failed_replies() {
		$data = array();

		foreach ( $this->data_routes() as $route => $args ) {
			$data[ "$route, 400 reply" ]            = array_merge( $args, array( 400, array( 'error' => 'Bad request.' ), 400 ) );
			$data[ "$route, 500 reply" ]            = array_merge( $args, array( 500, array(), 500 ) );
			$data[ "$route, 200 reply with error" ] = array_merge( $args, array( 200, array( 'error' => 'Something went wrong.' ), 500 ) );
		}

		return $data;
	}

	/**
	 * @dataProvider data_failed_replies
	 */
	public function test_route__returns_an_error_for_a_failed_reply( $method, $path, $body, $reply_status, $reply_body, $expected_status ) {
		$this->fake_proxy_site_connection();
		$this->authentication->get_oauth_client()->set_token( array( 'access_token' => 'valid-auth-token' ) );
		$this->capture_http_requests( $reply_status, $reply_body );

		$response = $this->dispatch_request( $method, $path, $body );

		$this->assertTrue( $response->is_error(), 'The route should return an error when the Site Kit service fails.' );
		$this->assertEquals( $expected_status, $response->get_status(), 'The route should return the expected error status.' );
	}

	public function test_routes__non_proxy_site_sends_no_request() {
		$this->fake_site_connection();
		$this->authentication->get_oauth_client()->set_token( array( 'access_token' => 'valid-auth-token' ) );
		$http_requests = $this->capture_http_requests( 200, array() );

		list( $method, $path, $body ) = $this->data_routes()['notifications'];
		$response                     = $this->dispatch_request( $method, $path, $body );

		$this->assertEquals( 200, $response->get_status(), 'A site with its own OAuth client should get a successful notifications response.' );
		$this->assertSame( array(), $response->get_data(), 'A site with its own OAuth client should get an empty list of notifications.' );

		list( $method, $path, $body ) = $this->data_routes()['mark-notification'];
		$response                     = $this->dispatch_request( $method, $path, $body );

		$this->assertEquals( 200, $response->get_status(), 'A site with its own OAuth client should get a successful mark-notification response.' );
		$this->assertSame( array( 'success' => false ), $response->get_data(), 'A site with its own OAuth client should get an unsuccessful mark-notification result.' );

		$this->assertEmpty( $http_requests, 'A site with its own OAuth client should send no request to the Site Kit service.' );
	}

	/**
	 * Dispatches a request to a notifications route.
	 *
	 * @param string $method HTTP method.
	 * @param string $path   Route path, without the REST root.
	 * @param array  $body   Optional. Body parameters. Default empty array.
	 * @return \WP_REST_Response Response object.
	 */
	private function dispatch_request( $method, $path, array $body = array() ) {
		remove_all_filters( 'googlesitekit_rest_routes' );
		$this->notifications->register();
		$this->register_rest_routes();

		$request = new WP_REST_Request( $method, '/' . REST_Routes::REST_ROOT . '/' . $path );
		$request->set_body_params( $body );

		return rest_get_server()->dispatch( $request );
	}
}
