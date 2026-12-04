<?php
/**
 * AssetsTest
 *
 * @package   Google\Site_Kit\Tests\Core\Assets
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Assets;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Core\Assets\Script_Data;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Dismissals\Dismissed_Items;
use Google\Site_Kit\Core\Modules\Module_Sharing_Settings;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Tests\Fake_Site_Connection_Trait;
use Google\Site_Kit\Tests\FakeInstalledPlugins;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Assets
 */
class AssetsTest extends TestCase {

	use Fake_Site_Connection_Trait;
	use FakeInstalledPlugins;

	/**
	 * @var Assets
	 */
	private $assets;

	// The actions and filters below only get registered for users that can
	// authorize with Site Kit.
	private $authorized_actions = array(
		'admin_print_scripts',
		'wp_print_scripts',
		'admin_print_styles',
		'wp_print_styles',
		'enqueue_block_editor_assets',
	);

	private $authorized_filters = array(
		// Both script_loader_tag and style_loader_tag are hooked by add_amp_dev_mode_attributes
		// which requires authorization, however script_loader_tag is also filtered
		// to apply script_execution attributes for all users, so it must be excluded here.
		'style_loader_tag',
	);

	public function set_up() {
		parent::set_up();

		$this->assets = new Assets( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
	}

	public function tear_down() {
		parent::tear_down();
		unset( $_GET['loggedout'] );
		// Ensure registered post types are cleaned up.
		if ( post_type_exists( 'product' ) ) {
			unregister_post_type( 'product' );
		}
		if ( post_type_exists( 'digital_product' ) ) {
			unregister_post_type( 'digital_product' );
		}
	}

	public function test_register() {
		$actions_to_test = array(
			'admin_enqueue_scripts',
			'wp_enqueue_scripts',
		);
		foreach ( $actions_to_test as $hook ) {
			remove_all_actions( $hook );
		}

		foreach ( $this->authorized_actions as $hook ) {
			remove_all_actions( $hook );
		}
		foreach ( $this->authorized_filters as $hook ) {
			remove_all_filters( $hook );
		}

		$this->assets->register();

		foreach ( $actions_to_test as $hook ) {
			$this->assertTrue( has_action( $hook ), "Failed asserting that action was added to {$hook}." );
		}

		// Without a user that can authenticate with Site Kit, these hooks
		// should not have been added.
		foreach ( $this->authorized_actions as $hook ) {
			$this->assertFalse( has_action( $hook ), "Failed asserting that action was not added to {$hook}." );
		}
		foreach ( $this->authorized_filters as $hook ) {
			$this->assertFalse( has_filter( $hook ), "Failed asserting that filter was not added to {$hook}." );
		}

		// For a user that can authenticate, ensure the hooks are added.
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );
		$this->assets->register();
		foreach ( $this->authorized_actions as $hook ) {
			$this->assertTrue( has_action( $hook ), "Failed asserting that action was added to {$hook}." );
		}
		foreach ( $this->authorized_filters as $hook ) {
			$this->assertTrue( has_filter( $hook ), "Failed asserting that filter was added to {$hook}." );
		}
	}

	public function test_register__deletes_the_shared_cache_on_the_screen_after_the_user_logs_out() {
		remove_all_actions( 'login_head' );
		wp_set_current_user( 0 );
		$_GET['loggedout'] = 'true';

		$this->assets->register();

		$output = $this->capture_action( 'login_head' );

		$this->assertStringContainsString( '<script', $output, 'The screen WordPress shows after the user logs out should have a script, for a user who can no longer use Site Kit.' );
		$this->assertStringContainsString( 'localStorage', $output, 'The script should delete items from `localStorage`.' );
		$this->assertStringContainsString( '/^googlesitekit_[^_]+_[^_]+_.*::/', $output, 'The script should delete only the items the API cache shares between the tabs of a login session.' );
	}

	public function test_register__does_not_delete_the_shared_cache_on_another_login_screen() {
		remove_all_actions( 'login_head' );
		wp_set_current_user( 0 );
		unset( $_GET['loggedout'] );

		$this->assets->register();

		$this->assertStringNotContainsString( 'localStorage', $this->capture_action( 'login_head' ), 'The login screen should not delete the shared cache, unless the user just logged out.' );
	}

	public function test_register_enqueue_block_assets() {
		remove_all_actions( 'enqueue_block_assets' );

		// Ensure the current user can authenticate.
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );

		// First, ensure that the action is not added when not in admin context.
		$this->assertFalse( is_admin(), 'Should not be in admin context initially.' );
		$this->assets->register();
		$this->assertFalse( has_action( 'enqueue_block_assets' ), 'Failed asserting that action was not added to enqueue_block_assets.' );

		// Now, set admin context and ensure the action is added.
		set_current_screen( 'dashboard' );
		$this->assertTrue( is_admin(), 'Should be in admin context after setting current screen.' );
		$this->assets->register();
		$this->assertTrue( has_action( 'enqueue_block_assets' ), 'Failed asserting that action was added to enqueue_block_assets.' );
	}

	public function test_register_dashboard_sharing() {
		// For a user that can view shared dashboard, ensure the hooks are added.
		$contributor = $this->factory()->user->create_and_get( array( 'role' => 'contributor' ) );

		$context         = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$settings        = new Module_Sharing_Settings( new Options( $context ) );
		$user_options    = new User_Options( $context, $contributor->ID );
		$dismissed_items = new Dismissed_Items( $user_options );
		$authentication  = new Authentication( $context, null, $user_options );
		$modules         = new Modules( $context, null, $user_options, $authentication );
		$dismissed_items = new Dismissed_Items( $user_options );
		$permissions     = new Permissions( $context, $authentication, $modules, $user_options, $dismissed_items );

		$dismissed_items->add( 'shared_dashboard_splash', 0 );
		$test_sharing_settings = array(
			'analytics-4'    => array(
				'sharedRoles' => array( 'contributor' ),
				'management'  => 'all_admins',
			),
			'search-console' => array(
				'management' => 'owner',
			),
		);
		$settings->set( $test_sharing_settings );
		$permissions->register();

		// Make sure SiteKit is setup.
		$this->fake_proxy_site_connection();
		add_filter( 'googlesitekit_setup_complete', '__return_true', 100 );
		$this->assertTrue( $authentication->is_setup_completed(), 'Site Kit should be set up for dashboard sharing test.' );

		wp_set_current_user( $contributor->ID );
		$this->assets->register();
		foreach ( $this->authorized_actions as $hook ) {
			$this->assertTrue( has_action( $hook ), "Failed asserting that action was added to {$hook}." );
		}
		foreach ( $this->authorized_filters as $hook ) {
			$this->assertTrue( has_filter( $hook ), "Failed asserting that filter was added to {$hook}." );
		}
	}

	/**
	 * @dataProvider data_dashboard_sharing_settings
	 *
	 * @param array     $sharing_settings  Sharing settings option value.
	 * @param \stdClass $expected_settings Expected `settings` value in the inline data.
	 */
	public function test_get_inline_dashboard_sharing_data__settings( $sharing_settings, $expected_settings ) {
		remove_all_actions( 'wp_print_scripts' );
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );

		// Remove the filter that adds default sharing settings for PageSpeed Insights, which is active in tests.
		remove_all_filters( 'option_' . Module_Sharing_Settings::OPTION );

		$settings = new Module_Sharing_Settings( new Options( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) );
		$settings->set( $sharing_settings );

		$this->assets->register();
		$this->assets->enqueue_asset( 'googlesitekit-dashboard-sharing-data' );
		do_action( 'wp_print_scripts' );

		$script = wp_scripts()->get_data( 'googlesitekit-dashboard-sharing-data', 'data' );
		$data   = json_decode( substr( $script, strlen( 'var _googlesitekitDashboardSharingData = ' ), -1 ) );

		$this->assertEquals( $expected_settings, $data->settings, 'Dashboard sharing inline data should output `settings` as a JSON object.' );
	}

	public function data_dashboard_sharing_settings() {
		return array(
			'no sharing settings'   => array(
				array(),
				new \stdClass(),
			),
			'with sharing settings' => array(
				array(
					'search-console' => array(
						'sharedRoles' => array( 'editor' ),
						'management'  => 'owner',
					),
				),
				(object) array(
					'search-console' => (object) array(
						'sharedRoles' => array( 'editor' ),
						'management'  => 'owner',
					),
				),
			),
		);
	}

	public function test_has_registered_assets_prevents_duplicate_registration() {
		// Ensure the current user can authenticate.
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );
		set_current_screen( 'dashboard' );

		// Use reflection to access the private `has_registered_assets()` method.
		$reflection = $this->get_accessible_method( $this->assets, 'has_registered_assets' );

		// Initially, `has_registered_assets()` should return false.
		$this->assertFalse( $reflection->invoke( $this->assets ), '`has_registered_assets()` should return false before registration.' );

		// Verify that no assets are registered.
		$this->assertFalse( wp_script_is( 'googlesitekit-commons', 'registered' ), 'Script should not be registered.' );

		// Trigger registration twice to simulate scenarios where both hooks fire.
		// In certain WordPress contexts (e.g., the site editor when editing pages),
		// both `admin_enqueue_scripts` and `wp_enqueue_scripts` can fire, causing
		// `register_assets()` to be called multiple times. This test ensures the
		// `has_registered_assets()` check properly prevents duplicate registration.
		$this->assets->register();
		do_action( 'admin_enqueue_scripts' );

		// After the first registration, `has_registered_assets()` should return true.
		$this->assertTrue( $reflection->invoke( $this->assets ), '`has_registered_assets()` should return true after first registration.' );

		// Verify that assets are registered.
		$this->assertTrue( wp_script_is( 'googlesitekit-commons', 'registered' ), 'Script should be registered after first registration.' );

		// Trigger the second hook - should not cause re-registration.
		do_action( 'wp_enqueue_scripts' );

		// `has_registered_assets()` should still return true, preventing re-registration.
		$this->assertTrue( $reflection->invoke( $this->assets ), '`has_registered_assets()` should still return true after second hook fires.' );

		// Verify that assets are still registered.
		$this->assertTrue( wp_script_is( 'googlesitekit-commons', 'registered' ), 'Script should still be registered after second hook fires.' );
	}

	public function test_register__includes_assets_added_after_register() {
		// A user who can use Site Kit gets the extra hooks that `register()` only adds for such users.
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );
		set_current_screen( 'dashboard' );
		remove_all_actions( 'admin_enqueue_scripts' );

		$this->assets->register();

		add_filter(
			'googlesitekit_assets',
			function ( $assets ) {
				$assets[] = new Script_Data(
					'googlesitekit-test-late-data',
					array(
						'global'        => '_googlesitekitTestLateData',
						'data_callback' => '__return_empty_array',
					)
				);
				return $assets;
			}
		);

		do_action( 'admin_enqueue_scripts' );

		$this->assertTrue( wp_script_is( 'googlesitekit-test-late-data', 'registered' ), 'An asset added through the `googlesitekit_assets` filter after `Assets::register()` should be registered.' );
	}

	public function test_register__amp_dev_mode_attributes() {
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );
		remove_all_filters( 'script_loader_tag' );
		remove_all_filters( 'style_loader_tag' );

		$assets = new Assets( $this->get_amp_primary_context() );
		$assets->register();

		add_filter(
			'googlesitekit_assets',
			function ( $assets ) {
				$assets[] = new Script_Data(
					'googlesitekit-test-late-data',
					array(
						'global'        => '_googlesitekitTestLateData',
						'data_callback' => '__return_empty_array',
					)
				);
				return $assets;
			}
		);

		$script_tag = '<script src="https://example.com/script.js"></script>'; // phpcs:ignore WordPress.WP.EnqueuedResources.NonEnqueuedScript
		$style_tag  = '<link rel="stylesheet" href="https://example.com/style.css" />'; // phpcs:ignore WordPress.WP.EnqueuedResources.NonEnqueuedStylesheet

		$this->assertStringContainsString( '<script data-ampdevmode ', apply_filters( 'script_loader_tag', $script_tag, 'googlesitekit-commons' ), 'A Site Kit script should get the `data-ampdevmode` attribute.' );
		$this->assertStringContainsString( '<script data-ampdevmode ', apply_filters( 'script_loader_tag', $script_tag, 'googlesitekit-test-late-data' ), 'A script added after `Assets::register()` should get the `data-ampdevmode` attribute.' );
		$this->assertStringContainsString( '<link data-ampdevmode ', apply_filters( 'style_loader_tag', $style_tag, 'googlesitekit-admin-css' ), 'A Site Kit stylesheet should get the `data-ampdevmode` attribute.' );
		$this->assertSame( $script_tag, apply_filters( 'script_loader_tag', $script_tag, 'other-script' ), 'A script that is not a Site Kit asset should not change.' );
		$this->assertSame( $style_tag, apply_filters( 'style_loader_tag', $style_tag, 'other-style' ), 'A stylesheet that is not a Site Kit asset should not change.' );
	}

	public function test_enqueue_asset_with_unknown() {
		$this->assertFalse( wp_script_is( 'unknown_script', 'enqueued' ), 'Unknown script should not be enqueued initially.' );
		$this->assets->enqueue_asset( 'unknown_script' );
		$this->assertFalse( wp_script_is( 'unknown_script', 'enqueued' ), 'Unknown script should not be enqueued after attempting to enqueue it.' );
	}

	public function test_enqueue_fonts() {
		$this->setExpectedDeprecated( Assets::class . '::enqueue_fonts' );
		remove_all_actions( 'login_enqueue_scripts' );

		add_action( 'login_enqueue_scripts', array( $this->assets, 'enqueue_fonts' ) );
		do_action( 'login_enqueue_scripts' );

		// Ensure the method does not execute its logic twice (via the above once check).
		do_action( 'login_enqueue_scripts' );

		$this->assertTrue( has_action( 'login_head' ), 'Fonts should be enqueued on login head.' );
	}

	public function test_run_before_print_callbacks() {
		remove_all_actions( 'wp_print_scripts' );
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );
		$this->assets->register();

		// Enqueue script that has 'googlesitekit-commons' as dependency.
		$this->assets->enqueue_asset( 'googlesitekit-main-dashboard' );

		// Ensure that 'googlesitekit-commons' is enqueued too.
		$this->assertTrue( wp_script_is( 'googlesitekit-main-dashboard', 'enqueued' ), 'Main dashboard script should be enqueued.' );
		$this->assertTrue( wp_script_is( 'googlesitekit-commons', 'enqueued' ), 'Commons script should be enqueued as dependency.' );

		do_action( 'wp_print_scripts' );

		// Ensure that before_print callback for 'googlesitekit-commons' was run (its localized script should be there).
		$localized_script = wp_scripts()->get_data( 'googlesitekit-commons', 'data' );
		$this->assertStringContainsString( 'var _googlesitekitLegacyData = ', $localized_script, 'Legacy data should be localized in commons script.' );
	}

	/**
	 * @dataProvider features_badge_data_provider
	 */
	public function test_get_inline_features_badge_data( $reset_session ) {
		$this->enable_feature( 'featureDiscoveryHub' );

		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );

		wp_set_current_user( $admin_id );

		$this->fake_proxy_site_connection();

		remove_all_filters( 'googlesitekit_setup_complete' );

		$authentication = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$authentication->verification()->set( true );
		$authentication->get_oauth_client()->set_token( array( 'access_token' => 'test-access-token' ) );

		$input = new \Google\Site_Kit\Tests\MutableInput();

		$_GET['googlesitekit_reset_session'] = $reset_session;

		$this->assets = new Assets( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, $input ) );

		add_filter(
			'googlesitekit_connected_modules',
			function () {
				return array(
					'search-console' => new \stdClass(),
					'analytics-4'    => new \stdClass(),
				);
			}
		);
		$this->assets->register();
		$this->assets->enqueue_asset( 'googlesitekit-features-badge-data' );

		do_action( 'wp_print_scripts' );

		$script = wp_scripts()->get_data( 'googlesitekit-features-badge-data', 'data' );
		$data   = json_decode( substr( $script, strlen( 'var _googlesitekitFeaturesBadgeData = ' ), -1 ), true );

		unset( $_GET['googlesitekit_reset_session'] );

		$this->assertSame(
			array(
				'connectedModules' => array( 'search-console', 'analytics-4' ),
				'pluginVersion'    => GOOGLESITEKIT_VERSION,
				'resetSession'     => (bool) $reset_session,
				'userID'           => $admin_id,
			),
			$data,
			'Badge data should contain the current fingerprint and session reset state.'
		);
	}

	public function features_badge_data_provider() {
		return array(
			'normal session' => array( null ),
			'reset session'  => array( '1' ),
		);
	}

	/**
	 * @dataProvider features_badge_assets_provider
	 */
	public function test_features_badge_assets( $role, $enabled, $expected ) {
		if ( $enabled ) {
			$this->enable_feature( 'featureDiscoveryHub' );
		}

		wp_set_current_user( $this->factory()->user->create( array( 'role' => $role ) ) );

		$this->fake_proxy_site_connection();

		remove_all_filters( 'googlesitekit_setup_complete' );

		$authentication = new Authentication( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$authentication->verification()->set( true );
		$authentication->get_oauth_client()->set_token( array( 'access_token' => 'test-access-token' ) );

		set_current_screen( 'edit.php' );
		remove_all_actions( 'admin_enqueue_scripts' );

		$this->assets->register();

		do_action( 'admin_enqueue_scripts' );

		$this->assertSame( $expected, wp_script_is( 'googlesitekit-features-badge', 'enqueued' ), 'Badge should only load for administrators with the feature enabled.' );
		$this->assertSame( $expected, wp_script_is( 'googlesitekit-features-badge-data', 'registered' ), 'Badge data should only be registered for eligible users.' );

		if ( $expected ) {
			$this->assertSame(
				array( 'googlesitekit-i18n', 'googlesitekit-features-badge-data' ),
				wp_scripts()->registered['googlesitekit-features-badge']->deps,
				'Global badge must not depend on React or Site Kit data stores.'
			);
		}
	}

	public function features_badge_assets_provider() {
		return array(
			'admin enabled'  => array( 'administrator', true, true ),
			'admin disabled' => array( 'administrator', false, false ),
			'editor enabled' => array( 'editor', true, false ),
		);
	}

	private function get_inline_base_data() {
		remove_all_actions( 'wp_print_scripts' );
		$admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin_id );
		$this->assets->register();

		$this->assets->enqueue_asset( 'googlesitekit-base-data' );
		do_action( 'wp_print_scripts' );

		$localized_script = wp_scripts()->get_data( 'googlesitekit-base-data', 'data' );

		$json = substr( $localized_script, strlen( 'var _googlesitekitBaseData = ' ) );
		$json = substr( $json, 0, -1 ); // Remove the trailing semicolon.

		return json_decode( $json, true );
	}

	public function test_base_data__reference_date_default() {
		$data = $this->get_inline_base_data();
		$this->assertEquals( null, $data['referenceDate'], 'Reference date should be null by default.' );
	}

	public function test_base_data__reference_date_filter() {
		add_filter(
			'googlesitekit_reference_date',
			function () {
				return '2020-01-01';
			}
		);

		$data = $this->get_inline_base_data();
		$this->assertEquals( '2020-01-01', $data['referenceDate'], 'Reference date should match filter value.' );
	}

	public function test_base_data__product_post_type__no_products() {
		$data = $this->get_inline_base_data();
		$this->assertTrue( empty( $data['productPostType'] ), 'Product post type should be empty when no products exist.' );
	}

	public function test_base_data__product_post_type() {
		register_post_type( 'product', array( 'public' => true ) );

		$data = $this->get_inline_base_data();

		$this->assertEquals( 'product', $data['productPostType'], 'Product post type should be set to default product type.' );
	}

	public function test_base_data__product_post_type__filtered_to_digital_product() {
		register_post_type( 'digital_product', array( 'public' => true ) );

		add_filter( 'googlesitekit_product_post_type', fn() => 'digital_product' );

		$data = $this->get_inline_base_data();

		$this->assertEquals( 'digital_product', $data['productPostType'], '`productPostType` should be `digital_product`, the post type that the `googlesitekit_product_post_type` filter returns.' );
	}

	public function test_base_data__product_path_prefix__no_product_post_type() {
		$this->set_permalink_structure( '/%postname%/' );

		$data = $this->get_inline_base_data();

		$this->assertNull( $data['productPathPrefix'], '`productPathPrefix` should be `null` when the site has no product post type.' );
	}

	public function test_base_data__product_path_prefix__plain_permalinks() {
		$this->set_permalink_structure( '' );
		register_post_type( 'product', array( 'public' => true ) );

		$data = $this->get_inline_base_data();

		$this->assertNull( $data['productPathPrefix'], '`productPathPrefix` should be `null` when the site uses plain permalinks.' );
	}

	public function test_base_data__product_path_prefix() {
		$this->set_permalink_structure( '/%postname%/' );
		register_post_type( 'product', array( 'public' => true ) );

		$data = $this->get_inline_base_data();

		$this->assertEquals( '/product/', $data['productPathPrefix'], '`productPathPrefix` should be the path before the product slug in a product URL.' );
	}

	public function test_base_data__product_path_prefix__rewrite_tag_in_slug() {
		$this->set_permalink_structure( '/%postname%/' );
		register_post_type(
			'product',
			array(
				'public'  => true,
				'rewrite' => array(
					'slug'       => 'shop/%product_cat%',
					'with_front' => false,
				),
			)
		);

		$data = $this->get_inline_base_data();

		$this->assertEquals( '/shop/', $data['productPathPrefix'], '`productPathPrefix` should end before `%product_cat%`, the first rewrite tag of the product permalink structure.' );
	}

	public function test_base_data__product_path_prefix__rewrite_tag_at_start_of_slug() {
		$this->set_permalink_structure( '/%postname%/' );
		register_post_type(
			'product',
			array(
				'public'  => true,
				'rewrite' => array(
					'slug'       => '%product_cat%',
					'with_front' => false,
				),
			)
		);

		$data = $this->get_inline_base_data();

		$this->assertNull( $data['productPathPrefix'], '`productPathPrefix` should be `null` when the product permalink structure starts with a rewrite tag, such as `%product_cat%`.' );
	}

	public function test_base_data__product_path_prefix__home_in_subdirectory() {
		$this->set_permalink_structure( '/%postname%/' );
		add_filter( 'pre_option_home', fn() => 'http://example.org/blog' );
		register_post_type( 'product', array( 'public' => true ) );

		$data = $this->get_inline_base_data();

		$this->assertEquals( '/blog/product/', $data['productPathPrefix'], '`productPathPrefix` should start with the path of the home URL.' );
	}

	public function test_base_data__product_path_prefix__reference_site_url() {
		$this->set_permalink_structure( '/%postname%/' );
		add_filter( 'googlesitekit_site_url', fn() => 'https://example.com/shop-site' );
		register_post_type( 'product', array( 'public' => true ) );

		$data = $this->get_inline_base_data();

		$this->assertEquals( '/shop-site/product/', $data['productPathPrefix'], '`productPathPrefix` should start with the path of the reference site URL.' );
	}

	public function test_base_data__using_plain_permalinks() {
		$this->set_permalink_structure( '' );

		$data = $this->get_inline_base_data();

		$this->assertTrue( $data['usingPlainPermalinks'], '`usingPlainPermalinks` should be `true` when the site uses plain permalinks.' );
	}

	public function test_base_data__using_plain_permalinks__permalink_structure() {
		$this->set_permalink_structure( '/%postname%/' );

		$data = $this->get_inline_base_data();

		$this->assertFalse( $data['usingPlainPermalinks'], '`usingPlainPermalinks` should be `false` when the site has a permalink structure.' );
	}

	public function test_base_data__woocommerce_not_installed() {
		$this->set_installed_plugins( array() );

		$data = $this->get_inline_base_data();

		$this->assertFalse( $data['wooCommerceActive'], 'wooCommerceActive should be false when WooCommerce is not installed.' );
		$this->assertFalse( $data['wooCommerceInstalled'], 'wooCommerceInstalled should be false when WooCommerce is not installed.' );
	}

	public function test_base_data__woocommerce_installed_but_not_active() {
		$this->set_installed_plugins(
			array( 'woocommerce/woocommerce.php' => array( 'Name' => 'WooCommerce' ) )
		);

		$data = $this->get_inline_base_data();

		$this->assertFalse( $data['wooCommerceActive'], 'wooCommerceActive should be false when WooCommerce is installed but not active.' );
		$this->assertTrue( $data['wooCommerceInstalled'], 'wooCommerceInstalled should be true when WooCommerce is installed but not active.' );
	}

	/**
	 * `class_alias()` cannot be undone within a process, so this must run in isolation
	 * to avoid making `WooCommerce` exist for every other test in the suite.
	 *
	 * @runInSeparateProcess
	 */
	public function test_base_data__woocommerce_active() {
		// Fake the existence of the `WooCommerce` class.
		if ( ! class_exists( 'WooCommerce' ) ) {
			class_alias( __CLASS__, 'WooCommerce' );
		}

		$data = $this->get_inline_base_data();

		$this->assertTrue( $data['wooCommerceActive'], 'wooCommerceActive should be true when the WooCommerce class exists.' );
	}
}
