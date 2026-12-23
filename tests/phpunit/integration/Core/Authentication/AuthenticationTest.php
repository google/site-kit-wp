<?php
/**
 * AuthenticationTest
 *
 * @package   Google\Site_Kit\Tests\Core\Authentication
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 *
 * phpcs:disable PHPCS.Commenting.RequireDocTagDescription -- Pre-existing violations; tracked for follow-up cleanup.
 */

namespace Google\Site_Kit\Tests\Core\Authentication;

use Exception;
use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Admin\Dashboard_Widget_Enabled;
use Google\Site_Kit\Core\Admin\Notice;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Authentication\Clients\OAuth_Client;
use Google\Site_Kit\Core\Authentication\Connected_Proxy_URL;
use Google\Site_Kit\Core\Authentication\Disconnected_Reason;
use Google\Site_Kit\Core\Authentication\Google_Proxy;
use Google\Site_Kit\Core\Authentication\Profile;
use Google\Site_Kit\Core\Authentication\Verification;
use Google\Site_Kit\Core\Authentication\Verification_Meta;
use Google\Site_Kit\Core\Modules\Module_Sharing_Settings;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Core\Util\Migration_1_185_0;
use Google\Site_Kit\Core\Util\Plugin_Update;
use Google\Site_Kit\Modules\PageSpeed_Insights\Settings as PageSpeed_Insights_Settings;
use Google\Site_Kit\Modules\Search_Console\Settings as Search_Console_Settings;
use Google\Site_Kit\Tests\Exception\RedirectException;
use Google\Site_Kit\Tests\Fake_Site_Connection_Trait;
use Google\Site_Kit\Tests\FakeHttp;
use Google\Site_Kit\Tests\Fake_Token_Refresh_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;
use Google\Site_Kit_Dependencies\GuzzleHttp\Promise\FulfilledPromise;
use Google\Site_Kit_Dependencies\GuzzleHttp\Psr7\Response;
use WP_Error;
use WP_Screen;
use WPDieException;

/**
 * @group Authentication
 */
class AuthenticationTest extends TestCase {
	use Fake_Site_Connection_Trait;
	use Fake_Token_Refresh_Trait;

	public function test_register() {
		remove_all_actions( 'init' );
		remove_all_actions( 'admin_init' );
		remove_all_actions( 'admin_head' );
		remove_all_filters( 'googlesitekit_admin_data' );
		remove_all_filters( 'googlesitekit_admin_notices' );
		remove_all_filters( 'googlesitekit_authorize_user' );
		remove_all_filters( 'googlesitekit_setup_data' );
		remove_all_actions( OAuth_Client::CRON_REFRESH_PROFILE_DATA );

		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$auth->register();

		// Authentication::handle_oauth is invoked on init but we cannot test it due to use of filter_input.
		$this->assertTrue( has_action( 'admin_init' ), 'Admin init action should be registered.' );
		$this->assertTrue( has_action( OAuth_Client::CRON_REFRESH_PROFILE_DATA ), 'Cron refresh profile data action should be registered.' );
		$this->assertTrue( has_action( 'googlesitekit_authorize_user' ), 'Authorize user action should be registered.' );

		$this->assertAdminDataExtended();
		$this->assertSetupDataExtended();

		$this->assertFalse( is_network_admin(), 'Should not be in network admin context.' );
		$admin_notices = apply_filters( 'googlesitekit_admin_notices', array() );
		$notice_slugs  = array_map(
			function ( $notice ) {
				return $notice instanceof Notice ? $notice->get_slug() : '';
			},
			$admin_notices
		);
		$this->assertEqualSets(
			array(
				'needs_reauthentication',
				'reconnect_after_url_mismatch',
			),
			array_filter( $notice_slugs ),
			'Admin notices should contain authentication-related notice slugs.'
		);
	}

	public function test_register__googlesitekit_user_data() {
		remove_all_filters( 'googlesitekit_user_data' );
		$user_id      = $this->factory()->user->create();
		$context      = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$user_options = new User_Options( $context, $user_id );
		$auth         = new Authentication(
			$context,
			null,
			$user_options
		);
		$auth->register();
		$this->assertTrue( has_filter( 'googlesitekit_user_data' ), 'User data filter should be registered.' );

		$user_data = apply_filters( 'googlesitekit_user_data', array() );
		$this->assertEqualSets(
			array(
				'connectURL',
				'disconnectURL',
				'initialVersion',
				'isUserInputCompleted',
				'verified',
			),
			array_keys( $user_data ),
			'User data should contain all required authentication keys.'
		);
		$this->assertStringContainsString( 'action=googlesitekit_disconnect', $user_data['disconnectURL'], 'The `disconnectURL` should point to the `googlesitekit_disconnect` action.' );

		// When a profile is set, additional data is added.
		$email     = 'wapuu.wordpress@gmail.com';
		$photo     = 'https://wapu.us/wp-content/uploads/2017/11/WapuuFinal-100x138.png';
		$full_name = 'Wapuu WordPress';
		$auth->profile()->set( compact( 'email', 'photo', 'full_name' ) );
		$user_data = apply_filters( 'googlesitekit_user_data', array() );
		$this->assertEqualSets(
			array(
				'connectURL',
				'disconnectURL',
				'initialVersion',
				'isUserInputCompleted',
				'verified',
				'user',
			),
			array_keys( $user_data ),
			'User data should contain all required authentication keys including user profile data.'
		);
		$this->assertEquals( $email, $user_data['user']['email'], 'User email should match the set profile email.' );
		$this->assertEquals( $photo, $user_data['user']['picture'], 'User picture should match the set profile photo.' );
		$this->assertEquals( $full_name, $user_data['user']['full_name'], 'User full name should match the set profile full name.' );
	}

	/**
	 * @dataProvider option_action_provider
	 * @param string $option
	 * @param string $initial_value
	 * @param string $new_value
	 */
	public function test_register_option_update_actions( $option, $initial_value, $new_value ) {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		remove_all_actions( "update_option_$option" );
		remove_all_actions( 'shutdown' );
		$auth->register();

		delete_option( $option );
		add_option( $option, $initial_value );
		update_option( $option, $new_value );

		$this->assertTrue( has_action( 'shutdown' ), "Shutdown action should be registered for option: {$option}" );
	}

	public function test_register_set_initial_version_if_not_set() {
		$user_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );

		$auth            = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$initial_version = $this->force_get_property( $auth, 'initial_version' );

		// Ensure no version is set yet.
		$initial_version->delete();
		remove_all_actions( 'googlesitekit_authorize_user' );
		remove_all_actions( 'googlesitekit_reauthorize_user' );
		$auth->register();

		$this->assertTrue( has_action( 'googlesitekit_authorize_user' ), 'Authorize user action should be registered for admin user.' );
		$this->assertTrue( has_action( 'googlesitekit_reauthorize_user' ), 'Reauthorize user action should be registered for admin user.' );

		// Response is not used here, so just pass an array.
		do_action( 'googlesitekit_reauthorize_user', array() );
		$this->assertEquals( GOOGLESITEKIT_VERSION, $initial_version->get(), 'Initial version should be set to current plugin version.' );
	}

	public function test_register_do_not_set_initial_version_if_already_set() {
		$user_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );

		$auth            = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$initial_version = $this->force_get_property( $auth, 'initial_version' );

		// Ensure a version is already set.
		$initial_version->set( '1.1.0' );
		remove_all_actions( 'googlesitekit_authorize_user' );
		remove_all_actions( 'googlesitekit_reauthorize_user' );
		$auth->register();

		// Response is not used here, so just pass an array.
		do_action( 'googlesitekit_authorize_user', array(), array(), array() );
		do_action( 'googlesitekit_reauthorize_user', array() );
		$this->assertEquals( '1.1.0', $initial_version->get(), 'Initial version should remain unchanged when already set.' );
	}

	public function option_action_provider() {
		return array(
			array( 'blogname', 'example.com', 'new.example.com' ),
			array( 'googlesitekit_db_version', '1.0', '2.0' ),
		);
	}

	public function data_plugin_version_writes() {
		return array(
			'stored for the first time' => array( null ),
			'replacing an older one'    => array( '1.0.0' ),
		);
	}

	/**
	 * @dataProvider data_plugin_version_writes
	 * @param string|null $stored_version Version stored before the write, or null for none.
	 */
	public function test_register__syncs_site_fields_without_scopes_when_the_plugin_version_is_written( $stored_version ) {
		$this->fake_proxy_site_connection();

		// Set up the stored version before registering the listeners, so they only see the write
		// below. That write adds the option when none is stored, and updates it when an older one is.
		delete_option( Plugin_Update::VERSION_OPTION );

		if ( null !== $stored_version ) {
			add_option( Plugin_Update::VERSION_OPTION, $stored_version );
		}

		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		remove_all_actions( 'add_option_' . Plugin_Update::VERSION_OPTION );
		remove_all_actions( 'update_option_' . Plugin_Update::VERSION_OPTION );
		remove_all_actions( 'shutdown' );
		$auth->register();

		$synced_bodies = array();
		add_filter(
			'pre_http_request',
			function ( $preempt, $args, $url ) use ( &$synced_bodies ) {
				if ( false === strpos( $url, Google_Proxy::OAUTH2_SITE_URI ) ) {
					return $preempt;
				}

				$synced_bodies[] = $args['body'];

				return array(
					'headers'  => array(),
					'body'     => '{}',
					'response' => array(
						'code'    => 200,
						'message' => get_status_header_desc( 200 ),
					),
				);
			},
			10,
			3
		);

		update_option( Plugin_Update::VERSION_OPTION, '9.9.9' );

		do_action( 'shutdown' );

		$this->assertCount( 1, $synced_bodies, 'Writing the plugin version should send the site fields once.' );
		$this->assertArrayHasKey( 'intent_uri', $synced_bodies[0], 'The synced site fields should include the intent URI.' );
		$this->assertSame( '', $synced_bodies[0]['scope'], 'A background sync should send no scopes.' );
	}

	public function test_register__background_sync_sends_no_scopes_when_setup_set_them() {
		$this->fake_proxy_site_connection();

		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		remove_all_actions( 'update_option_blogname' );
		remove_all_actions( 'shutdown' );
		$auth->register();

		// Setup adds scopes to the shared proxy instance when an administrator signs in.
		$auth->get_google_proxy()->with_scopes( $auth->get_oauth_client()->get_required_scopes() );

		$synced_bodies = array();
		$this->subscribe_to_wp_http_requests(
			function ( $url, $args ) use ( &$synced_bodies ) {
				if ( false !== strpos( $url, Google_Proxy::OAUTH2_SITE_URI ) ) {
					$synced_bodies[] = $args['body'];
				}
			},
			array(
				'headers'  => array(),
				'body'     => '{}',
				'response' => array(
					'code'    => 200,
					'message' => get_status_header_desc( 200 ),
				),
			)
		);

		update_option( 'blogname', 'A new site title ' . wp_generate_password( 6, false ) );

		do_action( 'shutdown' );

		$this->assertCount( 1, $synced_bodies, 'Changing the site title should send the site fields once.' );
		$this->assertSame( '', $synced_bodies[0]['scope'], 'A background sync should send no scopes, even after setup set them.' );
	}

	public function data_connected_proxy_urls() {
		return array(
			'matching the site URL' => array( 'site', 1 ),
			'not stored'            => array( null, 1 ),
			'for a different site'  => array( 'https://other.example.com/', 0 ),
		);
	}

	/**
	 * @dataProvider data_connected_proxy_urls
	 * @param string|null $connected_url  Connected proxy URL to store, `site` for the site's URL, or null for none.
	 * @param int         $expected_syncs Number of site field syncs expected.
	 */
	public function test_register__syncs_site_fields_only_from_the_connected_url( $connected_url, $expected_syncs ) {
		$this->fake_proxy_site_connection();

		$context             = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$connected_proxy_url = new Connected_Proxy_URL( new Options( $context ) );
		if ( 'site' === $connected_url ) {
			$connected_proxy_url->set( $context->get_canonical_home_url() );
		} elseif ( null === $connected_url ) {
			$connected_proxy_url->delete();
		} else {
			$connected_proxy_url->set( $connected_url );
		}

		$auth = new Authentication( $context );
		remove_all_actions( 'update_option_blogname' );
		remove_all_actions( 'shutdown' );
		$auth->register();

		$synced_bodies = array();
		add_filter(
			'pre_http_request',
			function ( $preempt, $args, $url ) use ( &$synced_bodies ) {
				if ( false === strpos( $url, Google_Proxy::OAUTH2_SITE_URI ) ) {
					return $preempt;
				}

				$synced_bodies[] = $args['body'];

				return array(
					'headers'  => array(),
					'body'     => '{}',
					'response' => array(
						'code'    => 200,
						'message' => get_status_header_desc( 200 ),
					),
				);
			},
			10,
			3
		);

		update_option( 'blogname', 'A new site title ' . wp_generate_password( 6, false ) );

		do_action( 'shutdown' );

		$this->assertCount( $expected_syncs, $synced_bodies, 'The site fields should only be sent when the connected URL is not stored or matches the site URL.' );
	}

	protected function assertAdminDataExtended() {
		$data = apply_filters( 'googlesitekit_admin_data', array() );

		$this->assertEqualSets(
			array(
				'connectURL',
				'disconnectURL',
			),
			array_keys( $data ),
			'Admin data should contain connectURL and disconnectURL keys.'
		);
	}

	protected function assertSetupDataExtended() {
		$data = apply_filters( 'googlesitekit_setup_data', array() );

		$this->assertEqualSets(
			array(
				'grantedScopes',
				'hasSearchConsoleProperty',
				'isAuthenticated',
				'isSiteKitConnected',
				'isVerified',
				'needReauthenticate',
				'requiredScopes',
				'isResettable',
				'unsatisfiedScopes',
			),
			array_keys( $data ),
			'Setup data should contain all required authentication and setup keys.'
		);
	}

	public function test_register_allowed_redirect_hosts() {
		remove_all_filters( 'allowed_redirect_hosts' );
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$this->assertEquals( '', wp_validate_redirect( 'https://accounts.google.com' ), 'Google accounts URL should not be allowed before registration.' );
		$this->assertEquals( '', wp_validate_redirect( 'https://sitekit.withgoogle.com' ), 'Site Kit URL should not be allowed before registration.' );

		$auth->register();

		$this->assertEquals( 'https://accounts.google.com', wp_validate_redirect( 'https://accounts.google.com' ), 'Google accounts URL should be allowed after registration.' );
		$this->assertEquals( 'https://sitekit.withgoogle.com', wp_validate_redirect( 'https://sitekit.withgoogle.com' ), 'Site Kit URL should be allowed after registration.' );
	}

	public function test_register_maybe_refresh_token_for_screen__admin() {
		$user_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		$context      = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$user_options = new User_Options( $context, $user_id );

		$auth = new Authentication( $context, null, $user_options );

		remove_all_actions( 'current_screen' );
		remove_all_actions( 'heartbeat_tick' );
		$auth->register();
		$this->assertTrue( has_action( 'current_screen' ), 'Current screen action should be registered.' );
		$this->assertTrue( has_action( 'heartbeat_tick' ), 'Heartbeat tick action should be registered.' );

		$oauth_client = $auth->get_oauth_client();
		// Fake a valid authentication token on the OAuth client.
		$this->assertTrue(
			$oauth_client->set_token(
				array(
					'access_token'  => 'test-access-token',
					'refresh_token' => 'test-refresh-token',
				)
			),
			'Should successfully set a valid OAuth token.'
		);
		// The FakeHttp handler returns 200 by default.
		FakeHttp::fake_google_http_handler( $oauth_client->get_client() );

		// Make sure we start with no errors.
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $user_id ), 'Should start with no OAuth error codes.' );

		// Token should not refresh on any screen other other than the dashboard.
		do_action( 'current_screen', WP_Screen::get( 'some-random-screen' ) );
		// There should be no errors as refresh_token() should not be called as yet.
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $user_id ), 'Should have no errors when on non-dashboard screen.' );

		// Token should not refresh if a user does not have credentials.
		do_action( 'current_screen', WP_Screen::get( 'toplevel_page_googlesitekit-dashboard' ) );
		// There should be no errors as refresh_token() should not be called as yet.
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $user_id ), 'Should have no errors when user lacks credentials.' );

		// Emulate credentials.
		$this->fake_proxy_site_connection();

		// Token should still not refresh as it expires after 5 minutes.
		do_action( 'current_screen', WP_Screen::get( 'toplevel_page_googlesitekit-dashboard' ) );
		// There should be no errors as refresh_token() should not be called as yet.
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $user_id ), 'Should have no errors when token is not near expiration.' );

		// Set the user's token to expire within 5 minutes.
		$user_options->set( OAuth_Client::OPTION_ACCESS_TOKEN_EXPIRES_IN, 295 );
		// Token should refresh now as all conditions have been met.
		do_action( 'current_screen', WP_Screen::get( 'toplevel_page_googlesitekit-dashboard' ) );

		delete_user_option( $user_id, OAuth_Client::OPTION_ERROR_CODE );

		// Set the request handler to return a response with a new access token.
		FakeHttp::fake_google_http_handler(
			$oauth_client->get_client(),
			function () {
				return new FulfilledPromise(
					new Response(
						200,
						array(),
						json_encode(
							array(
								'access_token' => 'new-test-access-token',
								'expires_in'   => 3599,
								'token_type'   => 'Bearer',
							)
						)
					)
				);
			}
		);

		$oauth_client->refresh_token();

		$this->assertEmpty( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $user_id ), 'Should have no errors after successful token refresh.' );
		// Make sure the access token was updated.
		$this->assertEquals( 'new-test-access-token', $oauth_client->get_access_token(), 'Access token should be updated after refresh.' );
	}

	/**
	 * @dataProvider data_wp_dashboard_widget_states
	 */
	public function test_register_maybe_refresh_token_for_screen__wp_dashboard( $setting_enabled, $filter_enabled, $expected_token ) {
		$user_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		$context      = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$user_options = new User_Options( $context, $user_id );

		update_option( Dashboard_Widget_Enabled::OPTION, $setting_enabled );
		if ( ! $filter_enabled ) {
			add_filter( 'googlesitekit_show_wp_dashboard_widget', '__return_false' );
		}

		$auth = new Authentication( $context, null, $user_options );

		remove_all_actions( 'current_screen' );
		$auth->register();

		$this->fake_proxy_site_connection();

		$oauth_client = $auth->get_oauth_client();
		$oauth_client->set_token(
			array(
				'access_token'  => 'test-access-token',
				'refresh_token' => 'test-refresh-token',
			)
		);
		$user_options->set( OAuth_Client::OPTION_ACCESS_TOKEN_EXPIRES_IN, 295 );

		FakeHttp::fake_google_http_handler(
			$oauth_client->get_client(),
			function () {
				return new FulfilledPromise(
					new Response(
						200,
						array(),
						json_encode(
							array(
								'access_token' => 'new-test-access-token',
								'expires_in'   => 3599,
								'token_type'   => 'Bearer',
							)
						)
					)
				);
			}
		);

		do_action( 'current_screen', WP_Screen::get( 'dashboard' ) );

		$this->assertEquals( $expected_token, $oauth_client->get_access_token(), 'Access token should only be refreshed on the WordPress dashboard when the widget is enabled.' );
	}

	public function data_wp_dashboard_widget_states() {
		return array(
			'widget enabled'             => array( true, true, 'new-test-access-token' ),
			'widget disabled by setting' => array( false, true, 'test-access-token' ),
			'widget disabled by filter'  => array( true, false, 'test-access-token' ),
		);
	}

	public function test_get_modules__asks_for_the_given_modules_only_when_needed() {
		$context      = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$user_options = new User_Options( $context, $this->factory()->user->create( array( 'role' => 'editor' ) ) );
		$calls        = 0;
		$modules      = null;

		$auth    = new Authentication(
			$context,
			null,
			$user_options,
			null,
			null,
			function () use ( &$calls, &$modules ) {
				++$calls;
				return $modules;
			}
		);
		$modules = new Modules( $context, null, $user_options, $auth );
		$auth->register();

		$this->assertSame( 0, $calls, 'Authentication should not ask for Modules when it is built.' );

		do_action( 'current_screen', WP_Screen::get( 'toplevel_page_googlesitekit-dashboard' ) );
		do_action( 'current_screen', WP_Screen::get( 'toplevel_page_googlesitekit-dashboard' ) );

		$this->assertSame( 1, $calls, 'Authentication should ask for the given Modules once, when refreshing shared module owner tokens.' );
	}

	public function test_register_maybe_refresh_token_for_screen__editor_with_shared_modules() {
		$editor_id = $this->factory()->user->create( array( 'role' => 'editor' ) );
		wp_set_current_user( $editor_id );
		$context      = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$user_options = new User_Options( $context, $editor_id );

		// Allow PageSpeed Insights to be shared with an editor.
		$test_sharing_settings = array(
			'pagespeed-insights' => array(
				'sharedRoles' => array( 'editor' ),
				'management'  => 'all_admins',
			),
			'search-console'     => array(
				'management' => 'owner',
			),
		);
		add_option( Module_Sharing_Settings::OPTION, $test_sharing_settings );

		$auth = new Authentication( $context, null, $user_options );
		$auth->register();

		$oauth_client = $auth->get_oauth_client();
		// Fake a valid authentication token on the OAuth client.
		$this->assertTrue(
			$oauth_client->set_token(
				array(
					'access_token'  => 'test-access-token',
					'refresh_token' => 'test-refresh-token',
				)
			),
			'Should successfully set a valid OAuth token.'
		);
		// The FakeHttp handler returns 200 by default.
		FakeHttp::fake_google_http_handler( $oauth_client->get_client() );

		// Create owners for shareable modules and generate their oauth tokens.
		$pagespeed_insights_owner_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		update_option( PageSpeed_Insights_Settings::OPTION, array( 'ownerID' => $pagespeed_insights_owner_id ) );
		$this->set_oauth_token_for_user( $oauth_client, $user_options, $pagespeed_insights_owner_id );
		$search_console_owner_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		update_option( Search_Console_Settings::OPTION, array( 'ownerID' => $search_console_owner_id ) );
		$this->set_oauth_token_for_user( $oauth_client, $user_options, $search_console_owner_id );

		// Make sure we start with no errors.
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $editor_id ), 'Editor should start with no OAuth error codes.' );
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $pagespeed_insights_owner_id ), 'PageSpeed Insights owner should start with no OAuth error codes.' );
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $search_console_owner_id ), 'Search Console owner should start with no OAuth error codes.' );

		do_action( 'current_screen', WP_Screen::get( 'toplevel_page_googlesitekit-dashboard' ) );

		// Token should not be refreshed for the editor who is not an authenticated admin.
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $editor_id ), 'Editor should not have errors as they are not an authenticated admin.' );

		delete_user_option( $pagespeed_insights_owner_id, OAuth_Client::OPTION_ERROR_CODE );

		// Set the request handler to return a response with a new access token.
		FakeHttp::fake_google_http_handler(
			$oauth_client->get_client(),
			function () {
				return new FulfilledPromise(
					new Response(
						200,
						array(),
						json_encode(
							array(
								'access_token' => 'new-test-access-token',
								'expires_in'   => 3599,
								'token_type'   => 'Bearer',
							)
						)
					)
				);
			}
		);

		$oauth_client->refresh_token();

		$this->assertEmpty( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $pagespeed_insights_owner_id ), 'PageSpeed Insights owner should have no errors after successful token refresh.' );
		// Make sure the access token was updated for the owner of the PageSpeed Insights module.
		$this->assertEquals( 'new-test-access-token', $oauth_client->get_access_token(), 'Access token should be updated for PageSpeed Insights owner after refresh.' );

		// Token should not be refreshed for the owner of search console as search console is not shared with editors.
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE, $search_console_owner_id ), 'Search Console owner should not have errors as their module is not shared with editors.' );
	}

	private function set_oauth_token_for_user( $oauth_client, $user_options, $user_id ) {
		$restore_user = $user_options->switch_user( $user_id );
		$this->assertTrue(
			$oauth_client->set_token(
				array(
					'access_token'  => 'test-access-token',
					'refresh_token' => 'test-refresh-token',
				)
			),
			'Setting OAuth token for user should return true.'
		);
		$user_options->set( OAuth_Client::OPTION_ACCESS_TOKEN_EXPIRES_IN, 295 );
		$restore_user();
	}

	public function test_get_oauth_client() {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertInstanceOf(
			'\Google\Site_Kit\Core\Authentication\Clients\OAuth_Client',
			$auth->get_oauth_client(),
			'get_oauth_client() should return an OAuth_Client instance.'
		);
	}

	public function test_is_authenticated() {
		$user_id = $this->factory()->user->create();
		wp_set_current_user( $user_id );

		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertFalse( $auth->is_authenticated(), 'Authentication should be false when no token is set.' );

		// Fake a valid authentication token on the client.
		$auth->get_oauth_client()->set_token( array( 'access_token' => 'valid-auth-token' ) );

		$this->assertTrue( $auth->is_authenticated(), 'Authentication should be true when valid token is set.' );
	}

	public function test_maybe_remove_revoked_token__revokes_the_token_when_delegation_consent_is_missing() {
		$this->fake_proxy_site_connection();
		wp_set_current_user( $this->factory()->user->create( array( 'role' => 'administrator' ) ) );
		$auth     = $this->create_signed_in_authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$requests = $this->fake_token_response(
			$auth,
			400,
			array(
				'error' => 'missing_delegation_consent',
				'code'  => 'test-proxy-access-code',
			)
		);

		$auth->maybe_remove_revoked_token();

		$this->assertFalse( $auth->is_authenticated(), 'The user should be signed out when the refresh fails with `missing_delegation_consent`.' );
		$this->assertCount( 2, $requests, 'The token should be refreshed and then revoked.' );
		$this->assertSame( 'POST https://sitekit.withgoogle.com/o/oauth2/token/', $requests[0]->getMethod() . ' ' . $requests[0]->getUri(), 'The first request should refresh the token.' );
		$this->assertSame( 'POST https://sitekit.withgoogle.com/o/oauth2/revoke/', $requests[1]->getMethod() . ' ' . $requests[1]->getUri(), 'The second request should revoke the token.' );
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE ), 'The `missing_delegation_consent` error code should not be left for a setup error notice.' );
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_PROXY_ACCESS_CODE ), 'The proxy access code from the failed refresh should not be left for a setup error notice.' );
	}

	public function test_maybe_remove_revoked_token__keeps_a_refreshed_token_and_the_previous_error() {
		$this->fake_proxy_site_connection();
		wp_set_current_user( $this->factory()->user->create( array( 'role' => 'administrator' ) ) );
		$auth = $this->create_signed_in_authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		update_user_option( get_current_user_id(), OAuth_Client::OPTION_ERROR_CODE, 'access_denied' );
		update_user_option( get_current_user_id(), OAuth_Client::OPTION_PROXY_ACCESS_CODE, 'test-previous-proxy-access-code' );
		$this->fake_token_response(
			$auth,
			200,
			array(
				'access_token' => 'test-refreshed-access-token',
				'expires_in'   => 3599,
			)
		);

		$auth->maybe_remove_revoked_token();

		$this->assertSame( 'test-refreshed-access-token', $auth->get_oauth_client()->get_access_token(), 'The user should keep the refreshed access token.' );
		$this->assertSame( 'access_denied', get_user_option( OAuth_Client::OPTION_ERROR_CODE ), 'The error code stored before the check should be put back after a successful refresh.' );
		$this->assertSame( 'test-previous-proxy-access-code', get_user_option( OAuth_Client::OPTION_PROXY_ACCESS_CODE ), 'The proxy access code stored before the check should stay.' );
	}

	public function test_credentials() {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertInstanceOf(
			'\Google\Site_Kit\Core\Authentication\Credentials',
			$auth->credentials(),
			'credentials() should return a Credentials instance.'
		);
	}

	public function test_verification() {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertInstanceOf(
			'\Google\Site_Kit\Core\Authentication\Verification',
			$auth->verification(),
			'verification() should return a Verification instance.'
		);
	}

	/**
	 * @expectedDeprecated Google\Site_Kit\Core\Authentication\Authentication::verification_tag
	 */
	public function test_verification_tag() {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertInstanceOf(
			'\Google\Site_Kit\Core\Authentication\Verification_Meta',
			$auth->verification_tag(),
			'verification_tag() should return a Verification_Meta instance.'
		);
	}

	public function test_verification_meta() {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertInstanceOf(
			'\Google\Site_Kit\Core\Authentication\Verification_Meta',
			$auth->verification_meta(),
			'verification_meta() should return a Verification_Meta instance.'
		);
	}

	public function test_verification_file() {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertInstanceOf(
			'\Google\Site_Kit\Core\Authentication\Verification_File',
			$auth->verification_file(),
			'verification_file() should return a Verification_File instance.'
		);
	}

	public function test_profile() {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertInstanceOf(
			'\Google\Site_Kit\Core\Authentication\Profile',
			$auth->profile(),
			'profile() should return a Profile instance.'
		);
	}

	public function test_get_connect_url() {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$connect_url = $auth->get_connect_url();

		$this->assertStringStartsWith( admin_url( 'index.php' ), $connect_url, 'Connect URL should start with admin index.php.' );
		wp_parse_str( parse_url( $connect_url, PHP_URL_QUERY ), $params );
		$this->assertEquals( 1, wp_verify_nonce( $params['nonce'], Authentication::ACTION_CONNECT ), 'Nonce should verify for connect action.' ); // PHPCS: line 520
		$this->assertEquals( Authentication::ACTION_CONNECT, $params['action'], 'Action should be connect for connect URL.' ); // PHPCS: line 521.
	}

	public function test_get_disconnect_url() {
		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$disconnect_url = $auth->get_disconnect_url();

		$this->assertStringStartsWith( admin_url( 'index.php' ), $disconnect_url, 'Disconnect URL should start with admin index.php.' );
		wp_parse_str( parse_url( $disconnect_url, PHP_URL_QUERY ), $params );
		$this->assertEquals( 1, wp_verify_nonce( $params['nonce'], Authentication::ACTION_DISCONNECT ), 'Nonce should verify for disconnect action.' ); // PHPCS: line 531
		$this->assertEquals( Authentication::ACTION_DISCONNECT, $params['action'], 'Action should be disconnect for disconnect URL.' ); // PHPCS: line 532.
	}

	public function test_handle_connect() {
		$auth           = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
		$connect_action = 'admin_action_' . Authentication::ACTION_CONNECT;
		remove_all_actions( $connect_action );
		$this->fake_proxy_site_connection();
		$auth->register();

		// Requires 'connect' nonce.
		try {
			do_action( $connect_action );
			$this->fail( 'Expected WPDieException to be thrown' );
		} catch ( WPDieException $e ) {
			$this->assertContains( $e->getMessage(), array( 'The link you followed has expired.', 'Are you sure you want to do this?' ), 'Should throw expired/disallowed link error for missing connect nonce.' ); // PHPCS: line 547.
		}

		$_GET['nonce'] = wp_create_nonce( Authentication::ACTION_CONNECT );

		// Requires authenticate permissions.
		$this->assertFalse( current_user_can( Permissions::AUTHENTICATE ), 'User should not have authenticate permission initially.' );
		try {
			do_action( $connect_action );
			$this->fail( 'Expected WPDieException to be thrown' );
		} catch ( WPDieException $e ) {
			$this->assertStringContainsString( 'have permissions to authenticate', $e->getMessage(), 'Should indicate missing permissions for connect.' ); // PHPCS: line 558.
		}

		$editor_id = $this->factory()->user->create( array( 'role' => 'editor' ) );
		wp_set_current_user( $editor_id );
		$_GET['nonce'] = wp_create_nonce( Authentication::ACTION_CONNECT );
		$this->assertFalse( current_user_can( Permissions::AUTHENTICATE ), 'Editor should not have authenticate permission.' );
		try {
			do_action( $connect_action );
			$this->fail( 'Expected WPDieException to be thrown' );
		} catch ( WPDieException $e ) {
			$this->assertStringContainsString( 'have permissions to authenticate', $e->getMessage(), 'Should indicate missing permissions for connect (editor).' ); // PHPCS: line 569.
		}

		// Administrators can authenticate.
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );
		$_GET['nonce'] = wp_create_nonce( Authentication::ACTION_CONNECT );
		$this->assertTrue( current_user_can( Permissions::AUTHENTICATE ), 'Administrator should have authenticate permission.' );
		try {
			do_action( $connect_action );
			$this->fail( 'Expected redirection to connect URL' );
		} catch ( RedirectException $e ) {
			$this->assertStringStartsWith( 'https://sitekit.withgoogle.com/o/oauth2/auth/', $e->get_location(), 'Should redirect to proxy OAuth URL for admin.' ); // PHPCS: line 581.
		}

		// Additional scopes can be requested via the additional_scopes query parameter.
		$extra_scopes              = array( 'http://example.com/test/scope/a', 'http://example.com/test/scope/b' );
		$_GET['additional_scopes'] = $extra_scopes;
		try {
			do_action( $connect_action );
			$this->fail( 'Expected redirection to connect URL' );
		} catch ( RedirectException $e ) {
			$redirect_url = $e->get_location();
			$this->assertStringStartsWith( 'https://sitekit.withgoogle.com/o/oauth2/auth/', $redirect_url, 'Should redirect to proxy OAuth URL for additional scopes.' ); // PHPCS: line 592.
			parse_str( wp_parse_url( $redirect_url, PHP_URL_QUERY ), $query_args );
			$requested_scopes = explode( ' ', $query_args['scope'] );
			$this->assertContains( $extra_scopes[0], $requested_scopes, 'First additional scope should be present in requested scopes.' ); // PHPCS: line 595
			$this->assertContains( $extra_scopes[1], $requested_scopes, 'Second additional scope should be present in requested scopes.' ); // PHPCS: line 596.
		}
	}

	public function test_handle_disconnect() {
		$context           = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() );
		$auth              = new Authentication( $context );
		$disconnect_action = 'admin_action_' . Authentication::ACTION_DISCONNECT;
		remove_all_actions( $disconnect_action );
		$auth->register();

		// Requires 'disconnect' nonce.
		try {
			do_action( $disconnect_action );
			$this->fail( 'Expected WPDieException to be thrown' );
		} catch ( WPDieException $e ) {
			$this->assertContains( $e->getMessage(), array( 'The link you followed has expired.', 'Are you sure you want to do this?' ), 'Should throw expired/disallowed link error for missing disconnect nonce.' ); // PHPCS: line 612.
		}

		$_GET['nonce'] = wp_create_nonce( Authentication::ACTION_DISCONNECT );

		// Requires authenticate permissions.
		$this->assertFalse( current_user_can( Permissions::AUTHENTICATE ), 'User should not have authenticate permission for disconnect.' );
		try {
			do_action( $disconnect_action );
			$this->fail( 'Expected WPDieException to be thrown' );
		} catch ( WPDieException $e ) {
			$this->assertStringContainsString( 'have permissions to authenticate', $e->getMessage(), 'Should indicate missing permissions for disconnect.' ); // PHPCS: line 623.
		}

		$editor_id = $this->factory()->user->create( array( 'role' => 'editor' ) );
		wp_set_current_user( $editor_id );
		$_GET['nonce'] = wp_create_nonce( Authentication::ACTION_DISCONNECT );
		$this->assertFalse( current_user_can( Permissions::AUTHENTICATE ), 'Editor should not have authenticate permission for disconnect.' );
		try {
			do_action( $disconnect_action );
			$this->fail( 'Expected WPDieException to be thrown' );
		} catch ( WPDieException $e ) {
			$this->assertStringContainsString( 'have permissions to authenticate', $e->getMessage(), 'Should indicate missing permissions for disconnect (editor).' ); // PHPCS: line 634.
		}

		// Administrators can authenticate.
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );
		$_GET['nonce'] = wp_create_nonce( Authentication::ACTION_DISCONNECT );
		$this->assertTrue( current_user_can( Permissions::AUTHENTICATE ), 'Administrator should have authenticate permission for disconnect.' );
		try {
			do_action( $disconnect_action );
			$this->fail( 'Expected redirection to splash URL' );
		} catch ( RedirectException $e ) {
			$redirect_url = $e->get_location();
			$this->assertStringStartsWith( $context->admin_url( 'splash' ), $redirect_url, 'Should redirect to splash page after disconnect.' ); // PHPCS: line 649.
			wp_parse_str( parse_url( $redirect_url, PHP_URL_QUERY ), $params );
			$this->assertEquals(
				array(
					'page'                        => 'googlesitekit-splash',
					'googlesitekit_reset_session' => '1',
					'googlesitekit_context'       => 'revoked',
				),
				$params,
				'The splash screen should open in the `revoked` context, without checking the token again, after disconnect.'
			);
		}
	}

	public function test_get_proxy_setup_url() {
		$method = $this->get_accessible_method( Authentication::class, 'get_proxy_setup_url' );

		$url = $method->invokeArgs(
			new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ),
			array()
		);

		$this->assertNotEmpty( filter_var( $url, FILTER_VALIDATE_URL ), 'Proxy setup URL should be a valid URL.' ); // PHPCS: line 663.
		$this->assertStringStartsWith( admin_url(), $url, 'URL should start with admin URL.' );

		$args = array();
		parse_str( wp_parse_url( $url, PHP_URL_QUERY ), $args );

		$this->assertArrayHasKey( 'action', $args, 'Proxy setup URL should have action param.' ); // PHPCS: line 669
		$this->assertArrayHasKey( 'nonce', $args, 'Proxy setup URL should have nonce param.' ); // PHPCS: line 670
		$this->assertEquals( Google_Proxy::ACTION_SETUP_START, $args['action'], 'Proxy setup URL action should match.' ); // PHPCS: line 672.
	}

	public function test_set_connected_proxy_url() {
		remove_all_actions( 'googlesitekit_authorize_user' );

		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$options = new Options( $context );

		$authentication = new Authentication( $context, $options );
		$authentication->register();

		$home_url_hook = function () {
			return 'https://example.com/subsite';
		};

		add_filter( 'home_url', $home_url_hook );
		do_action( 'googlesitekit_authorize_user', array(), array(), array() );
		remove_filter( 'home_url', $home_url_hook );

		$this->assertEquals( base64_encode( 'https://example.com/subsite/' ), $options->get( Connected_Proxy_URL::OPTION ), 'Authentication should store the connected proxy URL as a base64-encoded string built from the filtered home URL.' );
	}

	/**
	 * Sets up a proxy connected site with an administrator who can run setup.
	 *
	 * @return array Site arrangement, keyed `context`, `options`, `user_options`
	 *               and `authentication`.
	 */
	private function set_up_proxy_connected_site() {
		remove_all_actions( 'admin_init' );

		$user_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );

		$context      = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$options      = new Options( $context );
		$user_options = new User_Options( $context );

		$authentication = new Authentication( $context, $options, $user_options );
		$authentication->register();

		( new Migration_1_185_0( $context, $options ) )->register();

		// Roll back the database version, so the migration runs the way it does on
		// a site that upgrades to this version.
		$options->delete( Migration_1_185_0::DB_VERSION_OPTION );

		// Emulate credentials.
		$this->fake_proxy_site_connection();

		// Emulate OAuth access token.
		$authentication->get_oauth_client()->set_token( array( 'access_token' => 'valid-auth-token' ) );

		// Ensure admin user has Permissions::SETUP cap regardless of authentication.
		add_filter(
			'user_has_cap',
			function ( $caps ) {
				$caps[ Permissions::SETUP ] = true;
				return $caps;
			}
		);

		return array(
			'context'        => $context,
			'options'        => $options,
			'user_options'   => $user_options,
			'authentication' => $authentication,
		);
	}

	public function test_check_connected_proxy_url__disconnects_a_site_whose_encoded_url_is_another_domain() {
		$site         = $this->set_up_proxy_connected_site();
		$options      = $site['options'];
		$user_options = $site['user_options'];

		// Set connected proxy URL to another site to emulate URL mismatch.
		$options->set( Connected_Proxy_URL::OPTION, base64_encode( 'https://other.example.com/' ) );

		do_action( 'admin_init' );

		$this->assertEquals(
			'connected_url_mismatch',
			$user_options->get( Disconnected_Reason::OPTION ),
			'Site Kit should record the connected URL mismatch as the disconnected reason when the stored encoded URL is for another domain.'
		);
	}

	public function test_check_connected_proxy_url__disconnects_the_site_after_the_home_url_changes() {
		$site           = $this->set_up_proxy_connected_site();
		$context        = $site['context'];
		$user_options   = $site['user_options'];
		$authentication = $site['authentication'];

		// Connect the site with the home URL it runs on.
		$authentication->get_connected_proxy_url_instance()->set( $context->get_canonical_home_url() );

		// Move the site to another domain, the way a search and replace over the
		// database does.
		update_option( 'home', 'https://new-domain.example.com' );

		do_action( 'admin_init' );

		$this->assertEquals(
			'connected_url_mismatch',
			$user_options->get( Disconnected_Reason::OPTION ),
			'Site Kit should record the connected URL mismatch as the disconnected reason once the home URL moves to another domain.'
		);
	}

	public function test_check_connected_proxy_url__disconnects_a_site_whose_plain_text_url_is_another_domain() {
		$site         = $this->set_up_proxy_connected_site();
		$options      = $site['options'];
		$user_options = $site['user_options'];

		// Store the URL the site connected with in plain text, the way plugin
		// versions before the migration saved it.
		$options->set( Connected_Proxy_URL::OPTION, 'https://old-domain.example.com/' );

		do_action( 'admin_init' );

		$this->assertEquals(
			'connected_url_mismatch',
			$user_options->get( Disconnected_Reason::OPTION ),
			'Site Kit should still report the connected URL mismatch on a site that stored the URL in plain text before the upgrade.'
		);
		$this->assertEquals(
			base64_encode( 'https://old-domain.example.com/' ),
			$options->get( Connected_Proxy_URL::OPTION ),
			'The migration should store the plain text URL base64-encoded before `Authentication::check_connected_proxy_url()` reads it.'
		);
	}

	public function test_check_connected_proxy_url__keeps_a_site_connected_whose_plain_text_url_is_the_home_url() {
		$site         = $this->set_up_proxy_connected_site();
		$context      = $site['context'];
		$options      = $site['options'];
		$user_options = $site['user_options'];

		// Store the URL the site runs on in plain text, the way plugin versions
		// before the migration saved it.
		$options->set( Connected_Proxy_URL::OPTION, $context->get_canonical_home_url() );

		do_action( 'admin_init' );

		$this->assertFalse(
			$user_options->get( Disconnected_Reason::OPTION ),
			'Site Kit should leave the site connected when the URL it stored in plain text is the URL the site runs on.'
		);
	}

	public function test_get_reconnect_after_url_mismatch_notice__omits_the_url_pair_when_the_stored_url_fails_to_decode() {
		remove_all_filters( 'googlesitekit_admin_notices' );

		$site    = $this->set_up_proxy_connected_site();
		$options = $site['options'];

		// Store a value that doesn't start with `http`. The migration skips it,
		// so the notice finds no old URL to print.
		$options->set( Connected_Proxy_URL::OPTION, 'not*a*valid*value' );

		do_action( 'admin_init' );

		$output = '';

		foreach ( apply_filters( 'googlesitekit_admin_notices', array() ) as $notice ) {
			if ( ! $notice instanceof Notice
				|| 'reconnect_after_url_mismatch' !== $notice->get_slug()
				|| ! $notice->is_active( '' ) ) {
				continue;
			}

			ob_start();
			$notice->render();
			$output = ob_get_clean();
		}

		$this->assertStringContainsString( 'Looks like the URL of your site has changed', $output, 'The notice should still ask the user to reconnect.' );
		$this->assertStringNotContainsString( 'Old URL:', $output, 'The notice should leave the URL pair out when the stored value fails to decode, rather than print an empty old URL.' );
	}

	/**
	 * Test handle_proxy_permissions().
	 */
	public function test_handle_proxy_permissions() {
		$action = 'admin_action_' . Google_Proxy::ACTION_PERMISSIONS;
		remove_all_actions( $action );

		$editor_id = $this->factory()->user->create( array( 'role' => 'editor' ) );
		$admin_id  = $this->factory()->user->create( array( 'role' => 'administrator' ) );

		wp_set_current_user( $editor_id );

		$context      = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() );
		$options      = new Options( $context );
		$user_options = new User_Options( $context );

		$authentication = new Authentication( $context, $options, $user_options );
		$authentication->get_oauth_client()->set_token( array( 'access_token' => 'test-access-token' ) );
		$authentication->register();

		// Requires 'googlesitekit_proxy_permissions' nonce.
		try {
			do_action( $action );
			$this->fail( 'Expected WPDieException to be thrown' );
		} catch ( Exception $e ) {
			$this->assertEquals( 'The link you followed has expired.</p><p><a href="http://example.org/wp-admin/admin.php?page=googlesitekit-splash">Please try again</a>. Retry didn’t work? <a href="https://sitekit.withgoogle.com/support?error_id=nonce_expired" target="_blank">Get help</a>.', $e->getMessage(), 'Should throw expired link error for missing proxy permissions nonce.' ); // PHPCS: line 759.
		}

		$_GET['nonce'] = wp_create_nonce( Google_Proxy::ACTION_PERMISSIONS );
		$this->assertFalse( current_user_can( Permissions::AUTHENTICATE ), 'User should not have authenticate permission for proxy permissions.' );

		// Requires Site Kit Authenticate permissions.
		try {
			do_action( $action );
			$this->fail( 'Expected WPDieException to be thrown' );
		} catch ( Exception $e ) {
			$this->assertStringContainsString( 'insufficient permissions to manage Site Kit permissions', $e->getMessage(), 'Should indicate insufficient permissions for proxy permissions.' ); // PHPCS: line 770.
		}

		wp_set_current_user( $admin_id );
		$_GET['nonce'] = wp_create_nonce( Google_Proxy::ACTION_PERMISSIONS );
		$this->assertTrue( current_user_can( Permissions::AUTHENTICATE ), 'Administrator should have authenticate permission for proxy permissions.' );

		// Requires Proxy Authentication.
		$this->fake_site_connection();

		try {
			do_action( $action );
			$this->fail( 'Expected WPDieException to be thrown' );
		} catch ( Exception $e ) {
			$this->assertStringContainsString( 'Site Kit is not configured to use the authentication proxy', $e->getMessage(), 'Should indicate proxy authentication is not configured.' ); // PHPCS: line 784.
		}

		list( $site_id ) = $this->fake_proxy_site_connection();

		try {
			do_action( $action );
		} catch ( RedirectException $redirect ) {
			$location = $redirect->get_location();
			$this->assertStringStartsWith( 'https://sitekit.withgoogle.com/site-management/permissions/', $location, 'Should redirect to proxy permissions URL.' ); // PHPCS: line 793.

			$parsed = wp_parse_url( $location );
			parse_str( $parsed['query'], $query_args );

			$this->assertEquals( $site_id, $query_args['site_id'], 'Site ID in query args should match fake proxy site ID.' ); // PHPCS: line 798.
		}
	}

	public function test_invalid_nonce_error_non_sitekit_action() {
		try {
			$authentication = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
			$authentication->invalid_nonce_error( 'log-out' );
		} catch ( WPDieException $exception ) {
			$this->assertStringStartsWith( 'You are attempting to log out of Test Blog', $exception->getMessage(), 'Should show logout message for invalid nonce error.' );
			return;
		}
		$this->fail( 'Expected WPDieException!' );
	}

	public function test_invalid_nonce_error_sitekit_action() {
		try {
			$authentication = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
			$authentication->invalid_nonce_error( 'googlesitekit_proxy_foo_action' );
		} catch ( WPDieException $exception ) {
			$this->assertEquals( 'The link you followed has expired.</p><p><a href="http://example.org/wp-admin/admin.php?page=googlesitekit-splash">Please try again</a>. Retry didn’t work? <a href="https://sitekit.withgoogle.com/support?error_id=nonce_expired" target="_blank">Get help</a>.', $exception->getMessage(), 'Should show logout message for invalid nonce error.' );
			return;
		}
		$this->fail( 'Expected WPDieException!' );
	}

	public function test_googlesitekit_inline_base_data_standard_version() {
		$version = get_bloginfo( 'version' );

		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );

		add_filter( 'plugins_auto_update_enabled', '__return_true' );

		$data = apply_filters( 'googlesitekit_inline_base_data', array() );
		$this->assertArrayHasKey( 'wpVersion', $data, 'Inline base data should have wpVersion key.' ); // PHPCS: line 833
		$this->assertEquals( $version, $data['wpVersion']['version'], 'Inline base data wpVersion should match blog version.' ); // PHPCS: line 834.

		if ( version_compare( $version, '5.5', '>=' ) ) {
			$this->assertTrue( $data['changePluginAutoUpdatesCapacity'], 'Plugin auto-updates capacity should be changeable when user has permission.' );
			$this->assertFalse( $data['siteKitAutoUpdatesEnabled'], 'Site Kit auto-updates should be disabled by default.' );
		}
	}

	public function test_googlesitekit_inline_base_data_plugin_autoupdate_force_disabled() {
		$version = get_bloginfo( 'version' );

		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );

		add_filter( 'plugins_auto_update_enabled', '__return_true' );
		add_filter( 'auto_update_plugin', '__return_false' );

		$data = apply_filters( 'googlesitekit_inline_base_data', array() );

		if ( version_compare( $version, '5.6', '>=' ) ) {
			$this->assertFalse( $data['changePluginAutoUpdatesCapacity'], 'Plugin auto-updates capacity should not be changeable when auto-update is disabled.' );
		} elseif ( version_compare( $version, '5.5', '>=' ) ) {
			$this->assertTrue( $data['changePluginAutoUpdatesCapacity'], 'Plugin auto-updates capacity should be changeable when auto-update is enabled.' );
		}
	}

	public function test_googlesitekit_inline_base_data_plugin_autoupdate_disabled() {
		$version = get_bloginfo( 'version' );

		$editor_id = $this->factory()->user->create( array( 'role' => 'editor' ) );
		wp_set_current_user( $editor_id );

		add_filter( 'plugins_auto_update_enabled', '__return_false' );

		$data = apply_filters( 'googlesitekit_inline_base_data', array() );

		if ( version_compare( $version, '5.5', '>=' ) ) {
			$this->assertFalse( $data['changePluginAutoUpdatesCapacity'], 'Plugin auto-updates capacity should not be changeable when plugins auto-update is disabled.' );
		}
	}

	public function test_googlesitekit_inline_base_data_plugin_autoupdates_forced() {
		$version = get_bloginfo( 'version' );

		$editor_id = $this->factory()->user->create( array( 'role' => 'editor' ) );
		wp_set_current_user( $editor_id );

		add_filter( 'plugins_auto_update_enabled', '__return_true' );
		add_filter( 'auto_update_plugin', '__return_true' );

		$data = apply_filters( 'googlesitekit_inline_base_data', array() );

		if ( version_compare( $version, '5.5', '>=' ) ) {
			$this->assertFalse( $data['changePluginAutoUpdatesCapacity'], 'Plugin auto-updates capacity should not be changeable when auto-updates are forced.' );
		}
	}

	/**
	 * Gets the query arguments of the proxy setup URL passed to JS for the current request.
	 *
	 * @since 1.190.0
	 *
	 * @return array Query arguments of `proxySetupURL`.
	 */
	private function get_proxy_setup_url_query_args() {
		remove_all_filters( 'googlesitekit_inline_base_data' );
		$this->fake_proxy_site_connection();

		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
		$auth->register();

		$data = apply_filters( 'googlesitekit_inline_base_data', array() );
		wp_parse_str( wp_parse_url( $data['proxySetupURL'], PHP_URL_QUERY ), $query_args );

		return $query_args;
	}

	public function test_googlesitekit_inline_base_data__proxy_setup_url_with_intent_purpose() {
		$_GET['purpose'] = 'intent';

		$query_args = $this->get_proxy_setup_url_query_args();

		$this->assertEquals( 'intent', $query_args['purpose'], 'The proxy setup URL should include `purpose=intent` when the request has it.' );
	}

	public function test_googlesitekit_inline_base_data__proxy_setup_url_without_purpose() {
		$query_args = $this->get_proxy_setup_url_query_args();

		$this->assertEquals( 'googlesitekit_proxy_setup_start', $query_args['action'], 'The proxy setup URL should point at the setup-start action.' );
		$this->assertArrayNotHasKey( 'purpose', $query_args, 'The proxy setup URL should not include `purpose` when the request has none.' );
	}

	public function test_googlesitekit_inline_base_data__proxy_setup_url_with_other_purpose() {
		$_GET['purpose'] = 'something-else';

		$query_args = $this->get_proxy_setup_url_query_args();

		$this->assertArrayNotHasKey( 'purpose', $query_args, 'The proxy setup URL should not include `purpose` when the request has a value other than `intent`.' );
	}

	public function test_googlesitekit_inline_base_data__setup_error_redo_url_after_proxy_code_exception() {
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );

		// The proxy rejected a token request for a missing requirement and returned an access code.
		update_user_option( $admin_id, OAuth_Client::OPTION_ERROR_CODE, 'missing_delegation_consent' );
		update_user_option( $admin_id, OAuth_Client::OPTION_PROXY_ACCESS_CODE, 'test-access-code' );

		remove_all_filters( 'googlesitekit_inline_base_data' );
		$this->fake_proxy_site_connection();

		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$auth->register();

		$data = apply_filters( 'googlesitekit_inline_base_data', array() );
		wp_parse_str( wp_parse_url( $data['setupErrorRedoURL'], PHP_URL_QUERY ), $query_args );

		$this->assertEquals( 'missing_delegation_consent', $data['setupErrorCode'], 'The setup error code should be passed to JS.' );
		$this->assertEquals( $data['proxySetupURL'], $data['setupErrorRedoURL'], 'The redo URL should start a new setup from the site.' );
		$this->assertEquals( Google_Proxy::ACTION_SETUP_START, $query_args['action'], 'The redo URL should point at the setup-start action.' );
		$this->assertNotEmpty( $query_args['nonce'], 'The redo URL should carry a nonce.' );
		$this->assertArrayNotHasKey( 'code', $query_args, 'The redo URL should not reuse the access code.' );
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_PROXY_ACCESS_CODE, $admin_id ), 'The access code should be deleted.' );
	}

	public function test_googlesitekit_inline_base_data__proxy_support_link_url_with_own_oauth_client() {
		remove_all_filters( 'googlesitekit_inline_base_data' );
		$this->fake_site_connection();

		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$auth->register();

		$data = apply_filters( 'googlesitekit_inline_base_data', array() );

		$this->assertFalse( $data['usingProxy'], 'A site with its own OAuth client should not use the proxy.' );
		$this->assertEquals( 'https://sitekit.withgoogle.com/support', $data['proxySupportLinkURL'], 'A site with its own OAuth client should get the Site Kit support URL.' );
	}

	public function test_googlesitekit_inline_base_data__proxy_support_link_url_with_proxy() {
		remove_all_filters( 'googlesitekit_inline_base_data' );
		$this->fake_proxy_site_connection();

		$auth = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$auth->register();

		$data = apply_filters( 'googlesitekit_inline_base_data', array() );

		$this->assertTrue( $data['usingProxy'], 'A site that signs in through the Site Kit service should use the proxy.' );
		$this->assertEquals( 'https://sitekit.withgoogle.com/support', $data['proxySupportLinkURL'], 'A site that signs in through the Site Kit service should get the Site Kit support URL.' );
	}

	public function test_googlesitekit_inline_js_wp_version_non_standard_version() {
		$version = '42';

		$method = $this->get_accessible_method( Authentication::class, 'inline_js_wp_version' );

		$js_inline_wp_version = $method->invokeArgs(
			new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ),
			array( $version )
		);

		$this->assertEquals( '42', $js_inline_wp_version['version'], 'Inline JS WP version should match input version.' ); // PHPCS: line 903
		$this->assertEquals( '42', $js_inline_wp_version['major'], 'Inline JS WP major version should match input version.' ); // PHPCS: line 904
		$this->assertEquals( '0', $js_inline_wp_version['minor'], 'Inline JS WP minor version should be zero.' ); // PHPCS: line 905.
	}

	/**
	 * @param string $site_url
	 * @param string? $expected_redirect
	 * @dataProvider data_site_urls
	 */
	public function test_allowed_redirect_hosts( $site_url, $expected_redirect ) {
		remove_all_filters( 'allowed_redirect_hosts' );
		$authentication = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$authentication->register();

		if ( null === $expected_redirect ) {
			$expected_redirect = $site_url;
		}

		update_option( 'home', $site_url );
		update_option( 'siteurl', $site_url );

		try {
			wp_safe_redirect( $site_url ); // phpcs:ignore WordPressVIPMinimum.Security.ExitAfterRedirect.NoExit
			$this->fail( 'Expected redirection to site URL!' );
		} catch ( RedirectException $redirect ) { // phpcs:ignore Generic.CodeAnalysis.EmptyStatement.DetectedCatch
			// The test will fail if this isn't thrown so we can continue below.
		}

		$this->assertEquals( $expected_redirect, $redirect->get_location(), 'Allowed redirect host should match expected.' ); // PHPCS: line 932.
	}

	public function data_site_urls() {
		return array(
			'common ascii'   => array( 'https://example.com', null ),
			'punycode ascii' => array( 'https://xn--xmpl-loa2a55a.test', null ),
			'unicode'        => array( 'https://éxämplę.test', 'https://' . rawurlencode( 'éxämplę.test' ) ),
		);
	}

	public function test_get_feature_metrics() {
		update_site_option( 'auto_update_plugins', array( 'other-plugin.php', GOOGLESITEKIT_PLUGIN_BASENAME ) );

		$authentication  = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$feature_metrics = $authentication->get_feature_metrics();

		$this->assertEquals(
			array( 'auto_updates_enabled' => true ),
			$feature_metrics,
			'Feature metrics should indicate that auto-updates are enabled when Site Kit is in the list of auto-update plugins.'
		);
	}

	protected function get_user_option_keys() {
		return array(
			OAuth_Client::OPTION_ACCESS_TOKEN,
			OAuth_Client::OPTION_ACCESS_TOKEN_CREATED,
			OAuth_Client::OPTION_ACCESS_TOKEN_EXPIRES_IN,
			OAuth_Client::OPTION_AUTH_SCOPES,
			OAuth_Client::OPTION_ERROR_CODE,
			OAuth_Client::OPTION_REDIRECT_URL,
			OAuth_Client::OPTION_REFRESH_TOKEN,
			Profile::OPTION,
			Verification::OPTION,
			Verification_Meta::OPTION,
		);
	}
}
