<?php
/**
 * Class Google\Site_Kit\Tests\Core\Admin\ScreensTest
 *
 * @package   Google\Site_Kit
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 *
 * phpcs:disable PHPCS.Commenting.RequireDocTagDescription -- Pre-existing violations; tracked for follow-up cleanup.
 */

namespace Google\Site_Kit\Tests\Core\Admin;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Admin\Screens;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Authentication\Clients\OAuth_Client;
use Google\Site_Kit\Core\Dismissals\Dismissed_Items;
use Google\Site_Kit\Core\Intents\Intents;
use Google\Site_Kit\Core\Key_Metrics\Key_Metrics_Settings;
use Google\Site_Kit\Core\Modules\Module_Sharing_Settings;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Core\User_Input\Site_Specific_Answers;
use Google\Site_Kit\Modules\Ads\Ads_Conversion_Tracking_Intent;
use Google\Site_Kit\Tests\Core\Intents\FakeIntent;
use Google\Site_Kit\Tests\TestCase;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Tests\Fake_Site_Connection_Trait;
use Google\Site_Kit\Tests\Fake_Token_Refresh_Trait;
use Google\Site_Kit\Tests\MutableInput;
use stdClass;
use WPDieException;

/**
 * ScreensTest.
 *
 * @group Admin
 */
class ScreensTest extends TestCase {
	use Fake_Site_Connection_Trait;
	use Fake_Token_Refresh_Trait;

	/**
	 * Screens object.
	 *
	 * @var Screens
	 */
	private $screens;

	/**
	 * Registers screens and triggers the admin menu hook.
	 */
	private function register_screens() {
		$this->screens->register();
		do_action( 'admin_menu' );
	}

	/**
	 * Gets the submenu slugs for the Site Kit admin menu.
	 *
	 * The submenu array key can vary in tests because `Screen::add()` stores
	 * the top-level menu slug in a static local variable.
	 *
	 * @return array<string>|null Site Kit submenu item slugs, or null if not found.
	 */
	private function get_site_kit_submenu_slugs() {
		global $submenu;

		foreach ( $submenu as $submenu_items ) {
			$submenu_slugs = wp_list_pluck( $submenu_items, 2 );

			if ( in_array( 'googlesitekit-dashboard', $submenu_slugs, true ) ) {
				return $submenu_slugs;
			}
		}

		return null;
	}

	public function set_up() {
		parent::set_up();

		$context  = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );

		// Fake setup and authentication for access to dashboard.
		$this->fake_proxy_site_connection();
		remove_all_filters( 'googlesitekit_setup_complete' );
		$authentication = new Authentication( $context );
		$authentication->verification()->set( true );
		$authentication->get_oauth_client()->set_token( array( 'access_token' => 'test-access-token' ) );

		$assets        = new Assets( $context );
		$this->screens = new Screens( $context, $assets );
	}

	public function tear_down() {
		// Some tests set the current hook suffix, which must not carry over to other tests.
		unset( $GLOBALS['hook_suffix'] );

		parent::tear_down();
	}

	/**
	 * @dataProvider data_empty_hook_suffix
	 *
	 * @param string|null $hook_suffix Empty hook suffix.
	 */
	public function test_get_screen__empty_hook_suffix( $hook_suffix ) {
		$this->assertNull( $this->screens->get_screen( $hook_suffix ), 'No screen should be returned for an empty hook suffix.' );
	}

	public function data_empty_hook_suffix() {
		return array(
			'null'         => array( null ),
			'empty string' => array( '' ),
		);
	}

	public function data_removal_of_admin_notices() {
		return array(
			'regular' => array( 'admin_notices' ),
			'network' => array( 'network_admin_notices' ),
			'all'     => array( 'all_admin_notices' ),
		);
	}

	/**
	 * @dataProvider data_removal_of_admin_notices
	 */
	public function test_removal_of_admin_notices( $hookname ) {
		// Set current hook suffix to fake Site Kit admin page.
		$GLOBALS['hook_suffix'] = 'fake_sitekit_admin_page';
		$this->force_set_property(
			$this->screens,
			'screens',
			array(
				$GLOBALS['hook_suffix'] => true,
			)
		);

		$output_notice = function () {
			echo '<div class="notice notice-error">Error!</div>';
		};

		add_action( $hookname, $output_notice, 10 );
		add_action( $hookname, $output_notice, -100 );

		$this->screens->register();

		add_action( $hookname, $output_notice, 11 );
		add_action( $hookname, $output_notice, -99 );

		ob_start();
		do_action( $hookname );
		$this->assertEmpty( ob_get_clean(), 'Admin notices should be removed on Site Kit admin pages.' );
	}

	/**
	 * @dataProvider data_removal_of_admin_notices
	 */
	public function test_removal_of_admin_notices_outside_sitekit( $hookname ) {
		$output_notice = function () {
			echo '<div class="notice notice-error">Error!</div>';
		};

		add_action( $hookname, $output_notice, 10 );
		add_action( $hookname, $output_notice, -100 );

		$this->screens->register();

		add_action( $hookname, $output_notice, 11 );
		add_action( $hookname, $output_notice, -99 );

		ob_start();
		do_action( $hookname );
		$this->assertNotEmpty( ob_get_clean(), 'Admin notices should not be removed outside Site Kit admin pages.' );
	}


	public function data_menu_order() {
		return array(
			'typical plugin scenario'             => array(
				array(
					'index.php',
					'third-party-plugin',
					'edit.php',
					'options-general.php',
					'googlesitekit-dashboard',
				),
				array(
					'index.php',
					'googlesitekit-dashboard',
					'third-party-plugin',
					'edit.php',
					'options-general.php',
				),
			),
			'different plugin slug'               => array(
				array(
					'index.php',
					'third-party-plugin',
					'edit.php',
					'options-general.php',
					'googlesitekit-dashboard-splash',
				),
				array(
					'index.php',
					'googlesitekit-dashboard-splash',
					'third-party-plugin',
					'edit.php',
					'options-general.php',
				),
			),
			'custom menu item before Dashboard'   => array(
				array(
					'third-party-host',
					'index.php',
					'third-party-plugin',
					'edit.php',
					'options-general.php',
					'googlesitekit-dashboard',
				),
				array(
					'third-party-host',
					'index.php',
					'googlesitekit-dashboard',
					'third-party-plugin',
					'edit.php',
					'options-general.php',
				),
			),
			'edge case: dashboard after Site Kit' => array(
				array(
					'googlesitekit-dashboard',
					'third-party-plugin',
					'index.php',
					'edit.php',
					'options-general.php',
				),
				array(
					'third-party-plugin',
					'index.php',
					'googlesitekit-dashboard',
					'edit.php',
					'options-general.php',
				),
			),
		);
	}

	/**
	 * @dataProvider data_menu_order
	 */
	public function test_menu_order( $given_menu_order, $expected_order ) {
		$this->screens->register();

		// Imitate WordPress core running these filters.
		if ( apply_filters( 'custom_menu_order', false ) ) {
			$menu_order = apply_filters( 'menu_order', $given_menu_order );
		}

		$this->assertEquals( $expected_order, $menu_order, 'Menu order should match expected order for Site Kit.' );
	}

	public function test_feature_discovery_screen_is_registered_when_feature_flag_is_enabled() {
		$this->enable_feature( 'featureDiscoveryHub' );

		$this->register_screens();

		$registered_screens = $this->force_get_property( $this->screens, 'screens' );

		$this->assertArrayHasKey( 'site-kit_page_googlesitekit-features', $registered_screens, 'Feature Discovery screen should be registered when the feature flag is enabled.' );
	}

	public function test_feature_discovery_screen_is_not_registered_when_feature_flag_is_disabled() {
		add_filter(
			'googlesitekit_is_feature_enabled',
			function ( $enabled, $feature_name ) {
				if ( 'featureDiscoveryHub' === $feature_name ) {
					return false;
				}

				return $enabled;
			},
			10,
			2
		);

		$this->register_screens();

		$registered_screens = $this->force_get_property( $this->screens, 'screens' );

		$this->assertArrayNotHasKey( 'site-kit_page_googlesitekit-features', $registered_screens, 'Feature Discovery screen should not be registered when the feature flag is disabled.' );
	}

	public function test_feature_discovery_screen_is_not_registered_for_non_admin_users() {
		$this->enable_feature( 'featureDiscoveryHub' );

		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$user_id = $this->factory()->user->create();
		$assets  = new Assets( $context );

		wp_set_current_user( $user_id );
		$this->screens = new Screens( $context, $assets );

		$this->register_screens();

		$registered_screens = $this->force_get_property( $this->screens, 'screens' );

		$this->assertArrayNotHasKey( 'site-kit_page_googlesitekit-features', $registered_screens, 'Feature Discovery screen should not be registered for non-admin users.' );
	}

	public function test_feature_discovery_screen_menu_is_placed_between_dashboard_and_settings() {
		$this->enable_feature( 'featureDiscoveryHub' );

		$this->register_screens();

		$submenu_slugs = $this->get_site_kit_submenu_slugs();

		$this->assertNotNull( $submenu_slugs, 'Site Kit submenu should be registered.' );
		$dashboard_index = array_search( 'googlesitekit-dashboard', $submenu_slugs, true );
		$features_index  = array_search( 'googlesitekit-features', $submenu_slugs, true );
		$settings_index  = array_search( 'googlesitekit-settings', $submenu_slugs, true );

		$this->assertGreaterThanOrEqual( 3, count( $submenu_slugs ), 'Site Kit submenu should include Dashboard, Add Features, and Settings items.' );
		$this->assertNotFalse( $dashboard_index, 'Dashboard submenu item should be present.' );
		$this->assertNotFalse( $features_index, 'Add Features submenu item should be present.' );
		$this->assertNotFalse( $settings_index, 'Settings submenu item should be present.' );
		$this->assertGreaterThan( $dashboard_index, $features_index, 'Add Features should appear after Dashboard.' );
		$this->assertGreaterThan( $features_index, $settings_index, 'Settings should appear after Add Features.' );
	}

	/**
	 * Set the `isAnalyticsSetupComplete` flag for the current user.
	 *
	 * @param bool|null $is_complete Value for isAnalyticsSetupComplete (true/false/null).
	 */
	private function set_analytics_setup_complete( $is_complete ) {
		global $wpdb;
		$meta_key = $wpdb->get_blog_prefix() . 'googlesitekit_initial_setup';
		$settings = get_user_meta( get_current_user_id(), $meta_key, true );
		$settings = is_array( $settings ) ? $settings : array();
		update_user_meta( get_current_user_id(), $meta_key, array_merge( $settings, array( 'isAnalyticsSetupComplete' => $is_complete ) ) );
	}

	/**
	 * Set the `hasSitePurposeAnswer` flag for the current user.
	 *
	 * @param bool|null $has_answer Value for hasSitePurposeAnswer (true/false/null).
	 */
	private function set_has_site_purpose_answer( $has_answer ) {
		global $wpdb;
		$meta_key = $wpdb->get_blog_prefix() . 'googlesitekit_initial_setup';
		$settings = get_user_meta( get_current_user_id(), $meta_key, true );
		$settings = is_array( $settings ) ? $settings : array();
		update_user_meta( get_current_user_id(), $meta_key, array_merge( $settings, array( 'hasSitePurposeAnswer' => $has_answer ) ) );
	}

	/**
	 * Saves a site purpose answer for the whole site.
	 *
	 * @since n.e.x.t
	 *
	 * @param array $values Values of the purpose answer.
	 */
	private function set_site_purpose_answer( $values = array( 'publish_blog' ) ) {
		( new Site_Specific_Answers( new Options( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) ) )->set(
			array(
				'purpose' => array(
					'scope'      => 'site',
					'values'     => $values,
					'answeredBy' => 1,
				),
			)
		);
	}

	/**
	 * Helper to load a screen (simulate load- hook) capturing redirect.
	 *
	 * @since 1.194.0 Takes the slug of the screen to load.
	 *
	 * @param string $screen_slug Slug of the screen to load, e.g. `googlesitekit-dashboard`.
	 * @return \Google\Site_Kit\Tests\Exception\RedirectException|null
	 */
	private function load_screen( $screen_slug ) {
		// The plugin registered its own Screens at plugin load, and that one would run its own callback on the same hook.
		remove_all_actions( 'admin_menu' );

		$this->register_screens();

		foreach ( array_keys( $this->force_get_property( $this->screens, 'screens' ) ) as $hook_suffix ) {
			if ( strpos( $hook_suffix, $screen_slug ) !== false ) {
				try {
					do_action( "load-{$hook_suffix}" );
				} catch ( \Google\Site_Kit\Tests\Exception\RedirectException $e ) {
					return $e;
				}
				return null;
			}
		}
		return null;
	}

	/**
	 * Builds the screens with the authentication of the current user, who signed in with a refresh token.
	 *
	 * @since 1.194.0
	 *
	 * @return Authentication Authentication of the current user.
	 */
	private function set_up_screens_with_refresh_token() {
		$context        = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() );
		$authentication = $this->create_signed_in_authentication( $context );

		$this->screens = new Screens( $context, new Assets( $context ), new Modules( $context ), $authentication );

		return $authentication;
	}

	public function data_token_errors_of_a_revoked_access() {
		return array(
			'missing delegation consent' => array(
				array(
					'error' => 'missing_delegation_consent',
					'code'  => 'test-proxy-access-code',
				),
			),
			'invalid grant'              => array(
				array( 'error' => 'invalid_grant' ),
			),
		);
	}

	/**
	 * @dataProvider data_token_errors_of_a_revoked_access
	 *
	 * @param array $token_response_body Body of the failed token refresh.
	 */
	public function test_splash_initialize__revoked_context_signs_out_a_user_whose_access_was_revoked( $token_response_body ) {
		$authentication       = $this->set_up_screens_with_refresh_token();
		$requests             = $this->fake_token_response( $authentication, 400, $token_response_body );
		$key_metrics_settings = new Key_Metrics_Settings( new User_Options( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) );
		$key_metrics_settings->set(
			array(
				'widgetSlugs'    => array( 'kmAnalyticsNewVisitors' ),
				'isWidgetHidden' => false,
			)
		);

		$_GET['googlesitekit_context'] = 'revoked';

		$redirect = $this->load_screen( 'googlesitekit-splash' );

		$this->assertFalse( $authentication->is_authenticated(), 'The user should be signed out when Google refuses to refresh their token.' );
		$this->assertSame( 'POST https://sitekit.withgoogle.com/o/oauth2/token/', $requests[0]->getMethod() . ' ' . $requests[0]->getUri(), 'The splash screen should refresh the token of a signed-in user.' );
		$this->assertNotNull( $redirect, 'The splash screen should reload once the user is signed out.' );
		$this->assertStringContainsString( 'googlesitekit_reset_session=1', $redirect->get_location(), 'The reloaded splash screen should not refresh the token again.' );
		$this->assertEquals(
			array(
				'widgetSlugs'    => array( 'kmAnalyticsNewVisitors' ),
				'isWidgetHidden' => false,
			),
			$key_metrics_settings->get(),
			'The Site Kit settings of the signed-out user, such as their selected key metrics, should stay.'
		);
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE ), 'The failed refresh should not leave an error code for a setup error notice.' );
	}

	public function data_token_responses_of_a_working_access() {
		return array(
			'refreshed token' => array(
				200,
				array(
					'access_token' => 'test-refreshed-access-token',
					'expires_in'   => 3599,
				),
			),
			'server error'    => array(
				500,
				array( 'error' => 'internal_error' ),
			),
		);
	}

	/**
	 * @dataProvider data_token_responses_of_a_working_access
	 *
	 * @param int   $token_response_status HTTP status of the token refresh.
	 * @param array $token_response_body   Body of the token refresh.
	 */
	public function test_splash_initialize__revoked_context_sends_a_user_whose_access_works_to_the_dashboard( $token_response_status, $token_response_body ) {
		$authentication = $this->set_up_screens_with_refresh_token();
		$requests       = $this->fake_token_response( $authentication, $token_response_status, $token_response_body );

		$_GET['googlesitekit_context'] = 'revoked';

		$redirect = $this->load_screen( 'googlesitekit-splash' );

		$this->assertCount( 1, $requests, 'The splash screen should refresh the token once.' );
		$this->assertSame( 'POST https://sitekit.withgoogle.com/o/oauth2/token/', $requests[0]->getMethod() . ' ' . $requests[0]->getUri(), 'The only request should refresh the token.' );
		$this->assertTrue( $authentication->is_authenticated(), 'The user should stay signed in when Google doesn’t refuse their token.' );
		$this->assertNotNull( $redirect, 'The splash screen should redirect a signed-in user.' );
		$this->assertStringContainsString( 'page=googlesitekit-dashboard', $redirect->get_location(), 'A signed-in user should be redirected to the dashboard.' );
		$this->assertFalse( get_user_option( OAuth_Client::OPTION_ERROR_CODE ), 'The refresh should not leave an error code for a setup error notice.' );
	}

	public function data_splash_requests_that_skip_the_revocation_check() {
		return array(
			'without the revoked context'    => array( array() ),
			'after the reset of the session' => array(
				array(
					'googlesitekit_context'       => 'revoked',
					'googlesitekit_reset_session' => '1',
				),
			),
		);
	}

	/**
	 * @dataProvider data_splash_requests_that_skip_the_revocation_check
	 *
	 * @param array $query_args Query arguments of the splash screen request.
	 */
	public function test_splash_initialize__no_token_refresh( $query_args ) {
		$authentication = $this->set_up_screens_with_refresh_token();
		$requests       = $this->fake_token_response( $authentication, 400, array( 'error' => 'missing_delegation_consent' ) );

		$_GET = $query_args;

		$this->load_screen( 'googlesitekit-splash' );

		$this->assertCount( 0, $requests, 'The splash screen should not refresh the token.' );
		$this->assertTrue( $authentication->is_authenticated(), 'The user should stay signed in when the splash screen doesn’t check their token.' );
	}

	public function test_splash_initialize__revoked_context_leaves_a_user_who_is_not_signed_in_on_the_splash_screen() {
		$authentication = $this->set_up_screens_with_refresh_token();
		$authentication->token()->delete();

		$_GET['googlesitekit_context'] = 'revoked';

		$this->assertNull( $this->load_screen( 'googlesitekit-splash' ), 'The splash screen should not check the token of a user who is not signed in, so it doesn’t reload.' );
	}

	public function test_dashboard_initialize__no_redirect_when_setup_complete() {
		$this->set_analytics_setup_complete( true );

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNull( $redirect, 'Should not redirect when Analytics setup is complete.' );
	}

	public function test_dashboard_initialize__redirect_to_key_metrics_setup_when_site_purpose_is_unanswered() {
		$this->set_analytics_setup_complete( true );
		$this->set_has_site_purpose_answer( false );

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNotNull( $redirect, 'Should redirect when the site purpose question is unanswered.' );
		$this->assertStringContainsString( 'page=googlesitekit-key-metrics-setup', $redirect->get_location(), 'Redirect should include key-metrics-setup page.' );
		$this->assertStringContainsString( 'showProgress=true', $redirect->get_location(), 'Redirect should include showProgress param.' );
	}

	public function test_dashboard_initialize__no_redirect_when_site_purpose_is_answered() {
		$this->set_analytics_setup_complete( true );
		$this->set_has_site_purpose_answer( true );

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNull( $redirect, 'Should not redirect when the site purpose question is answered.' );
	}

	public function test_dashboard_initialize__no_redirect_when_the_site_has_a_purpose_answer() {
		$this->set_analytics_setup_complete( true );
		$this->set_has_site_purpose_answer( false );
		$this->set_site_purpose_answer();

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNull( $redirect, 'Should not redirect to the site purpose question when the site already has an answer.' );
	}

	public function test_dashboard_initialize__redirect_to_key_metrics_setup_when_the_saved_site_purpose_answer_is_empty() {
		$this->set_analytics_setup_complete( true );
		$this->set_has_site_purpose_answer( false );
		$this->set_site_purpose_answer( array() );

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNotNull( $redirect, 'Should redirect to the site purpose question when the saved answer has no values.' );
		$this->assertStringContainsString( 'page=googlesitekit-key-metrics-setup', $redirect->get_location(), 'Redirect should include key-metrics-setup page.' );
	}

	public function test_dashboard_initialize__no_redirect_to_key_metrics_setup_for_an_intent() {
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );
		$this->set_analytics_setup_complete( true );
		$this->set_has_site_purpose_answer( false );

		$_GET['intent']      = 'ads-conversion-tracking';
		$_GET['intent_code'] = 'abc123';

		$this->assertNull( $this->load_screen( 'googlesitekit-dashboard' ), 'Should not redirect to Key Metrics setup when the request has an intent.' );
	}

	public function test_dashboard_initialize__no_redirect_to_analytics_setup_for_an_intent() {
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );
		$this->set_analytics_setup_complete( false );

		$_GET['intent']      = 'ads-conversion-tracking';
		$_GET['intent_code'] = 'abc123';

		$this->assertNull( $this->load_screen( 'googlesitekit-dashboard' ), 'Should not redirect to Analytics setup when the request has an intent.' );
	}

	public function test_dashboard_initialize__redirect_to_key_metrics_setup_for_an_unregistered_intent() {
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );
		$this->set_analytics_setup_complete( true );
		$this->set_has_site_purpose_answer( false );

		$_GET['intent']      = 'not-a-registered-intent';
		$_GET['intent_code'] = 'abc123';

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNotNull( $redirect, 'Should redirect when the intent is not registered.' );
		$this->assertStringContainsString( 'page=googlesitekit-key-metrics-setup', $redirect->get_location(), 'An unregistered intent should not skip the Key Metrics setup redirect.' );
	}

	public function test_dashboard_initialize__redirect_to_analytics_setup_screen_when_setup_incomplete_and_ga4_not_connected() {
		$this->set_analytics_setup_complete( false );

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNotNull( $redirect, 'Should redirect to the Analytics setup screen when setup is incomplete and Analytics is not connected.' );
		$this->assertStringContainsString( 'page=googlesitekit-dashboard', $redirect->get_location(), 'Redirect should include dashboard page.' );
		$this->assertStringContainsString( 'slug=analytics-4', $redirect->get_location(), 'Redirect should include analytics-4 slug.' );
		$this->assertStringContainsString( 'showProgress=true', $redirect->get_location(), 'Redirect should include showProgress.' );
		$this->assertStringContainsString( 'reAuth=true', $redirect->get_location(), 'Redirect should include reAuth.' );
	}

	public function test_dashboard_initialize__analytics_setup_screen_does_not_redirect_when_setup_incomplete() {
		$this->set_analytics_setup_complete( false );

		// Recreate Screens with MutableInput context so query params are accessible.
		$context        = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() );
		$assets         = new Assets( $context );
		$authentication = new Authentication( $context );
		$authentication->verification()->set( true );
		$authentication->get_oauth_client()->set_token( array( 'access_token' => 'test-access-token' ) );

		$this->screens = new Screens( $context, $assets, new Modules( $context ), $authentication );

		$_GET['slug']         = 'analytics-4';
		$_GET['reAuth']       = '1';
		$_GET['showProgress'] = '1';

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNull( $redirect, 'Analytics setup screen should not redirect.' );
	}

	public function test_dashboard_initialize__analytics_setup_screen_does_not_redirect_when_setup_incomplete_and_ga4_connected() {
		$this->set_analytics_setup_complete( false );

		// Recreate Screens with MutableInput context so query params are accessible.
		$context        = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() );
		$assets         = new Assets( $context );
		$authentication = new Authentication( $context );
		$authentication->verification()->set( true );
		$authentication->get_oauth_client()->set_token( array( 'access_token' => 'test-access-token' ) );

		$this->screens = new Screens( $context, $assets, new Modules( $context ), $authentication );

		$_GET['slug']         = 'analytics-4';
		$_GET['reAuth']       = '1';
		$_GET['showProgress'] = '1';

		// Activate the `analytics-4` module.
		update_option( Modules::OPTION_ACTIVE_MODULES, array( 'analytics-4' ) );

		// Provide minimal settings to consider it connected.
		update_option(
			'googlesitekit_analytics-4_settings',
			array(
				'accountID'       => '123',
				'propertyID'      => '456',
				'webDataStreamID' => '789',
				'measurementID'   => 'G-ABC',
			)
		);

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNull( $redirect, 'Analytics setup screen should not redirect.' );
	}

	public function test_dashboard_initialize__redirect_to_key_metrics_setup_screen_when_setup_incomplete_and_ga4_connected() {
		$this->set_analytics_setup_complete( false );

		// Activate the `analytics-4` module.
		update_option( Modules::OPTION_ACTIVE_MODULES, array( 'analytics-4' ) );

		// Provide minimal settings to consider it connected.
		update_option(
			'googlesitekit_analytics-4_settings',
			array(
				'accountID'       => '123',
				'propertyID'      => '456',
				'webDataStreamID' => '789',
				'measurementID'   => 'G-ABC',
			)
		);

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNotNull( $redirect, 'Should redirect to the Key Metrics setup screen when setup is incomplete and Analytics is connected.' );
		$this->assertStringContainsString( 'page=googlesitekit-key-metrics-setup', $redirect->get_location(), 'Redirect should include key-metrics-setup page.' );
		$this->assertStringContainsString( 'showProgress=true', $redirect->get_location(), 'Redirect should include showProgress param.' );
	}

	public function test_dashboard_initialize__redirect_to_key_metrics_setup_screen_when_setup_incomplete_and_ga4_connected_and_the_site_has_a_purpose_answer() {
		$this->set_analytics_setup_complete( false );
		$this->set_has_site_purpose_answer( false );
		$this->set_site_purpose_answer();

		// Activate the `analytics-4` module.
		update_option( Modules::OPTION_ACTIVE_MODULES, array( 'analytics-4' ) );

		// Provide minimal settings to consider it connected.
		update_option(
			'googlesitekit_analytics-4_settings',
			array(
				'accountID'       => '123',
				'propertyID'      => '456',
				'webDataStreamID' => '789',
				'measurementID'   => 'G-ABC',
			)
		);

		$redirect = $this->load_screen( 'googlesitekit-dashboard' );

		$this->assertNotNull( $redirect, 'Setting up Analytics should show the site purpose question even when the site already has an answer.' );
		$this->assertStringContainsString( 'page=googlesitekit-key-metrics-setup', $redirect->get_location(), 'Redirect should include key-metrics-setup page.' );
	}

	/**
	 * Rebuilds the Screens instance so query parameters are readable and the given intents are used.
	 *
	 * @param Intents $intents Intents instance to resolve the intent argument against.
	 */
	private function set_up_screens_with_intents( Intents $intents ) {
		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() );

		$this->screens = new Screens( $context, new Assets( $context ), new Modules( $context ), new Authentication( $context ), $intents );
	}

	/**
	 * Makes the given editor the current user, with Site Kit permissions of their own.
	 *
	 * @param int $user_id Editor to switch to.
	 * @return Dismissed_Items Dismissed items of the editor.
	 */
	private function switch_to_editor( $user_id ) {
		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );

		// The permissions registered at plugin load stay bound to the admin, so this user needs their own.
		remove_all_filters( 'map_meta_cap' );
		remove_all_filters( 'user_has_cap' );
		wp_set_current_user( $user_id );

		$user_options    = new User_Options( $context, $user_id );
		$authentication  = new Authentication( $context, null, $user_options );
		$modules         = new Modules( $context, null, $user_options, $authentication );
		$dismissed_items = new Dismissed_Items( $user_options );

		( new Permissions( $context, $authentication, $modules, $user_options, $dismissed_items ) )->register();

		return $dismissed_items;
	}

	/**
	 * Makes the given editor a view-only dashboard user and the current user.
	 *
	 * @param int $user_id Editor to switch to.
	 */
	private function switch_to_view_only_user( $user_id ) {
		( new Module_Sharing_Settings( new Options( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) ) )->set(
			array(
				'analytics-4' => array(
					'sharedRoles' => array( 'editor' ),
					'management'  => 'all_admins',
				),
			)
		);

		$dismissed_items = $this->switch_to_editor( $user_id );

		// Until the splash is dismissed a shared role lands on the splash screen instead of the dashboard.
		$dismissed_items->add( 'shared_dashboard_splash' );
	}

	/**
	 * Renders the dashboard screen and returns its markup.
	 *
	 * @return string Rendered screen markup, or an empty string if the screen was not registered.
	 */
	private function render_dashboard_screen() {
		// The plugin registered its own Screens at plugin load, and that one would render a second dashboard onto the same hook.
		remove_all_actions( 'admin_menu' );

		$this->screens->register();
		do_action( 'admin_menu' );

		foreach ( array_keys( $this->force_get_property( $this->screens, 'screens' ) ) as $hook_suffix ) {
			if ( false === strpos( $hook_suffix, 'googlesitekit-dashboard' ) ) {
				continue;
			}

			ob_start();

			try {
				do_action( $hook_suffix );
			} finally {
				// wp_die() throws out of do_action(), and the buffer has to close either way.
				$output = ob_get_clean();
			}

			return $output;
		}

		return '';
	}

	/**
	 * Builds an Intents instance holding the Ads conversion tracking intent.
	 *
	 * @return Intents Intents instance.
	 */
	private function get_intents_with_ads_intent() {
		$intents = new Intents();
		$intents->register_intent( new Ads_Conversion_Tracking_Intent() );

		return $intents;
	}

	public function test_dashboard_render__intent_and_code_fill_the_intent_attributes() {
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );

		$_GET['intent']      = Ads_Conversion_Tracking_Intent::INTENT_ID;
		$_GET['intent_code'] = 'abc123';

		$output = $this->render_dashboard_screen();

		$this->assertStringContainsString( 'data-intent-slug="ads-conversion-tracking"', $output, 'The intent slug should be rendered.' );
		$this->assertStringContainsString( 'data-intent-code="abc123"', $output, 'The intent code should be rendered.' );
	}

	public function data_requests_without_a_usable_intent() {
		return array(
			'no intent argument'    => array( array( 'intent_code' => 'abc123' ) ),
			'no code argument'      => array( array( 'intent' => Ads_Conversion_Tracking_Intent::INTENT_ID ) ),
			'intent nothing claims' => array(
				array(
					'intent'      => 'not-a-registered-intent',
					'intent_code' => 'abc123',
				),
			),
		);
	}

	/**
	 * @dataProvider data_requests_without_a_usable_intent
	 */
	public function test_dashboard_render__intent_attributes_stay_empty( $query_args ) {
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );

		foreach ( $query_args as $key => $value ) {
			$_GET[ $key ] = $value;
		}

		$output = $this->render_dashboard_screen();

		$this->assertStringContainsString( 'id="js-googlesitekit-main-dashboard"', $output, 'The ordinary dashboard should still render.' );
		$this->assertStringContainsString( 'data-intent-slug=""', $output, 'The intent slug should be empty.' );
		$this->assertStringContainsString( 'data-intent-code=""', $output, 'The intent code should be empty.' );
	}

	public function test_dashboard_render__intent_attributes_stay_empty_for_an_unavailable_intent() {
		$intents = new Intents();
		$intents->register_intent( new FakeIntent( 'unavailable-intent', false ) );
		$this->set_up_screens_with_intents( $intents );

		$_GET['intent']      = 'unavailable-intent';
		$_GET['intent_code'] = 'abc123';

		$output = $this->render_dashboard_screen();

		$this->assertStringContainsString( 'data-intent-slug=""', $output, 'An intent that reports itself unavailable should not be rendered.' );
		$this->assertStringContainsString( 'data-intent-code=""', $output, 'An intent that reports itself unavailable should not bring its code along.' );
	}

	public function test_dashboard_render__intent_attributes_stay_empty_for_a_view_only_user() {
		$this->switch_to_view_only_user( $this->factory()->user->create( array( 'role' => 'editor' ) ) );

		$this->assertTrue( current_user_can( Permissions::VIEW_DASHBOARD ), 'A view-only user should reach the dashboard.' );
		$this->assertFalse( current_user_can( Permissions::SETUP ), 'A view-only user should not be able to set up Site Kit.' );

		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );

		$_GET['intent']      = Ads_Conversion_Tracking_Intent::INTENT_ID;
		$_GET['intent_code'] = 'abc123';

		$output = $this->render_dashboard_screen();

		$this->assertStringContainsString( 'data-view-only="1"', $output, 'The dashboard should render in view-only mode.' );
		$this->assertStringContainsString( 'data-intent-slug=""', $output, 'A view-only user should get no intent slug.' );
		$this->assertStringContainsString( 'data-intent-code=""', $output, 'A view-only user should get no intent code.' );
	}

	public function test_dashboard_render__script_in_the_code_argument_is_escaped() {
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );

		$_GET['intent']      = Ads_Conversion_Tracking_Intent::INTENT_ID;
		$_GET['intent_code'] = '"><script>alert(1)</script>';

		$output = $this->render_dashboard_screen();

		$this->assertStringContainsString( 'data-intent-code="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"', $output, 'The payload should read as text inside the attribute.' );
		$this->assertStringNotContainsString( '<script>alert(1)</script>', $output, 'The payload should never reach the page as markup.' );
	}

	public function test_dashboard_render__the_code_argument_is_escaped_only_on_output() {
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );

		// A code that already reads like an entity comes out as `a&amp;amp;b`
		// if the value is escaped on the way in as well as on the way out.
		$_GET['intent']      = Ads_Conversion_Tracking_Intent::INTENT_ID;
		$_GET['intent_code'] = 'a&amp;b';

		$output = $this->render_dashboard_screen();

		$this->assertStringContainsString( 'data-intent-code="a&amp;b"', $output, 'The code should reach the attribute escaped once.' );
	}

	public function test_dashboard_render__script_in_the_intent_argument_renders_nothing() {
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );

		$_GET['intent']      = '"><script>alert(1)</script>';
		$_GET['intent_code'] = 'abc123';

		$output = $this->render_dashboard_screen();

		$this->assertStringContainsString( 'data-intent-slug=""', $output, 'A payload nothing claims should leave the slug empty.' );
		$this->assertStringNotContainsString( '<script>alert(1)</script>', $output, 'The payload should never reach the page as markup.' );
	}

	public function test_dashboard_render__module_slug_with_reauth_still_fills_the_setup_attribute() {
		update_option( Modules::OPTION_ACTIVE_MODULES, array( 'analytics-4' ) );

		$this->set_up_screens_with_intents( new Intents() );

		$_GET['slug']   = 'analytics-4';
		$_GET['reAuth'] = 'true';

		$output = $this->render_dashboard_screen();

		$this->assertStringContainsString( 'data-setup-module-slug="analytics-4"', $output, 'An active module slug should still reach the page.' );
	}

	public function test_dashboard_render__inactive_module_slug_still_ends_the_request() {
		$this->set_up_screens_with_intents( new Intents() );

		$_GET['slug']   = 'analytics-4';
		$_GET['reAuth'] = 'true';

		try {
			$this->render_dashboard_screen();
			$this->fail( 'An inactive module slug should end the request.' );
		} catch ( WPDieException $e ) {
			$this->assertStringContainsString( 'has not been activated', $e->getMessage(), 'The 403 message should say the module is not activated.' );
		}
	}

	/**
	 * Makes a new administrator who has not signed in with Google the current user.
	 */
	private function switch_to_signed_out_admin() {
		wp_set_current_user( $this->factory()->user->create( array( 'role' => 'administrator' ) ) );

		$this->assertFalse( current_user_can( Permissions::VIEW_DASHBOARD ), 'A signed-out admin should not reach the dashboard.' );
		$this->assertTrue( current_user_can( Permissions::VIEW_SPLASH ), 'A signed-out admin should reach the splash screen.' );
	}

	/**
	 * Denies access to the given screen and captures the redirect.
	 *
	 * @param string $screen_slug Slug of the screen to deny access to, e.g. `googlesitekit-dashboard`.
	 * @return \Google\Site_Kit\Tests\Exception\RedirectException|null
	 */
	private function deny_access( $screen_slug ) {
		global $plugin_page;

		// The plugin registered its own Screens at plugin load, and that one would redirect first.
		remove_all_actions( 'admin_page_access_denied' );

		$this->screens->register();

		$previous_plugin_page = $plugin_page;
		$plugin_page          = $screen_slug;

		try {
			do_action( 'admin_page_access_denied' );
		} catch ( \Google\Site_Kit\Tests\Exception\RedirectException $e ) {
			return $e;
		} finally {
			$plugin_page = $previous_plugin_page;
		}

		return null;
	}

	/**
	 * Wraps the wp_die() handler to record the arguments it is called with.
	 *
	 * Before WordPress 5.9 the test suite leaves the response code out of WPDieException, so tests read it from these arguments.
	 *
	 * @return stdClass Spy whose `args` property holds the message, title and arguments of the last wp_die() call.
	 */
	private function spy_on_wp_die_handler() {
		$spy = new stdClass();

		add_filter(
			'wp_die_handler',
			function ( $handler ) use ( $spy ) {
				return function ( ...$args ) use ( $handler, $spy ) {
					$spy->args = $args;

					return $handler( ...$args );
				};
			}
		);

		return $spy;
	}

	public function test_dashboard_access_denied__redirect_to_splash_with_the_intent_purpose() {
		$this->switch_to_signed_out_admin();
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );

		$_GET['intent']      = Ads_Conversion_Tracking_Intent::INTENT_ID;
		$_GET['intent_code'] = 'abc123';

		$redirect = $this->deny_access( 'googlesitekit-dashboard' );

		$this->assertNotNull( $redirect, 'Should redirect a signed-out admin to the splash screen.' );
		$this->assertStringContainsString( 'page=googlesitekit-splash', $redirect->get_location(), 'Redirect should go to the splash screen.' );
		$this->assertStringContainsString( 'purpose=intent', $redirect->get_location(), 'Redirect should keep the sign-in for the intent.' );
		$this->assertStringNotContainsString( 'intent_code=', $redirect->get_location(), 'The service adds the intent arguments back, so the redirect should not carry them.' );
	}

	/**
	 * @dataProvider data_requests_without_a_usable_intent
	 */
	public function test_dashboard_access_denied__redirect_to_splash_without_the_intent_purpose( $query_args ) {
		$this->switch_to_signed_out_admin();
		$this->set_up_screens_with_intents( $this->get_intents_with_ads_intent() );

		foreach ( $query_args as $key => $value ) {
			$_GET[ $key ] = $value;
		}

		$redirect = $this->deny_access( 'googlesitekit-dashboard' );

		$this->assertNotNull( $redirect, 'Should redirect a signed-out admin to the splash screen.' );
		$this->assertStringContainsString( 'page=googlesitekit-splash', $redirect->get_location(), 'Redirect should go to the splash screen.' );
		$this->assertStringNotContainsString( 'purpose=', $redirect->get_location(), 'A request without a usable intent should not get the intent purpose.' );
	}

	public function test_splash_access_denied__explain_the_intent_to_an_editor_without_dashboard_access() {
		$this->switch_to_editor( $this->factory()->user->create( array( 'role' => 'editor' ) ) );

		$this->assertFalse( current_user_can( Permissions::VIEW_SPLASH ), 'An editor with no shared role should not reach the splash screen.' );
		$this->assertFalse( current_user_can( Permissions::VIEW_DASHBOARD ), 'An editor with no shared role should not reach the dashboard.' );

		$this->set_up_screens_with_intents( new Intents() );

		$_GET['purpose'] = 'intent';

		$wp_die_handler_spy = $this->spy_on_wp_die_handler();

		try {
			$this->deny_access( 'googlesitekit-splash' );
			$this->fail( 'The request should end with the message.' );
		} catch ( WPDieException $error ) {
			$this->assertStringContainsString( 'You need administrator access to continue', $error->getMessage(), 'The message should say administrator access is needed.' );
			$this->assertStringContainsString( 'Only administrators of this site can sign in to Site Kit and finish this setup.', $error->getMessage(), 'The message should say why.' );
			$this->assertStringNotContainsString( 'page=googlesitekit-dashboard', $error->getMessage(), 'An editor who cannot use the dashboard should not get a link to it.' );

			list( , , $args ) = $wp_die_handler_spy->args;
			$this->assertSame( 403, $args['response'], 'The response should be a 403.' );
		}
	}

	public function test_splash_access_denied__explain_the_intent_to_a_view_only_user_with_a_link_to_the_dashboard() {
		$this->switch_to_view_only_user( $this->factory()->user->create( array( 'role' => 'editor' ) ) );

		$this->assertFalse( current_user_can( Permissions::VIEW_SPLASH ), 'A view-only user who dismissed the splash screen should not reach it again.' );
		$this->assertTrue( current_user_can( Permissions::VIEW_DASHBOARD ), 'A view-only user should reach the dashboard.' );

		$this->set_up_screens_with_intents( new Intents() );

		$_GET['purpose'] = 'intent';

		try {
			$this->deny_access( 'googlesitekit-splash' );
			$this->fail( 'The request should end with the message instead of redirecting to the dashboard.' );
		} catch ( WPDieException $e ) {
			$this->assertStringContainsString( 'You need administrator access to continue', $e->getMessage(), 'The message should say administrator access is needed.' );
			$this->assertStringContainsString( 'page=googlesitekit-dashboard', $e->getMessage(), 'A view-only user should get a link to the dashboard.' );
			$this->assertStringContainsString( 'Go to dashboard', $e->getMessage(), 'The link to the dashboard should be labeled.' );
		}
	}

	public function data_splash_requests_without_the_intent_purpose() {
		return array(
			'no purpose'      => array( array() ),
			'another purpose' => array( array( 'purpose' => 'something-else' ) ),
		);
	}

	/**
	 * @dataProvider data_splash_requests_without_the_intent_purpose
	 */
	public function test_splash_access_denied__redirect_a_view_only_user_to_the_dashboard_without_the_intent_purpose( $query_args ) {
		$this->switch_to_view_only_user( $this->factory()->user->create( array( 'role' => 'editor' ) ) );
		$this->set_up_screens_with_intents( new Intents() );

		foreach ( $query_args as $key => $value ) {
			$_GET[ $key ] = $value;
		}

		$redirect = $this->deny_access( 'googlesitekit-splash' );

		$this->assertNotNull( $redirect, 'Should redirect a view-only user to the dashboard.' );
		$this->assertStringContainsString( 'page=googlesitekit-dashboard', $redirect->get_location(), 'Redirect should go to the dashboard.' );
	}

	public function test_splash_access_denied__no_message_for_a_user_who_can_sign_in() {
		$this->switch_to_editor( $this->factory()->user->create( array( 'role' => 'editor' ) ) );

		// A site can give the capability to sign in to a role that can't otherwise reach the splash screen.
		add_filter(
			'user_has_cap',
			function ( $allcaps ) {
				$allcaps[ Permissions::AUTHENTICATE ] = true;

				return $allcaps;
			}
		);

		$this->assertTrue( current_user_can( Permissions::AUTHENTICATE ), 'The editor should be able to sign in.' );

		$this->set_up_screens_with_intents( new Intents() );

		$_GET['purpose'] = 'intent';

		$this->assertNull( $this->deny_access( 'googlesitekit-splash' ), 'A user who can sign in should get the usual WordPress error, not the message.' );
	}
}
