<?php
/**
 * Registration_SnapshotTest
 *
 * @package   Google\Site_Kit\Tests
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Admin\Screens;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use Google\Site_Kit\Core\Util\Feature_Flags;
use Google\Site_Kit\Plugin;

/**
 * Snapshots what Site Kit registers with WordPress: REST routes, the hooks it
 * fires, admin pages, option and cron names, and asset handles.
 *
 * This is a change detector, not a compatibility promise. Most of these are
 * internal contracts with Site Kit's own JS, stored data, and cron, and they
 * may change. The snapshot makes every change visible in review, so it can be
 * checked as intended. The only API supported for external use is covered by
 * Supported_REST_EndpointsTest.
 *
 * The lists are compared with `fixtures/registration-snapshot.json`. When a
 * change is intended, regenerate the fixture by running this test with
 * `GOOGLESITEKIT_UPDATE_REGISTRATION_SNAPSHOT=1`.
 *
 * @group Root
 */
class Registration_SnapshotTest extends TestCase {

	use RestTestTrait;

	const FIXTURE = __DIR__ . '/fixtures/registration-snapshot.json';

	/**
	 * Plugin instance backup.
	 *
	 * @var Plugin
	 */
	protected static $backup_instance;

	/**
	 * The surface collected for the whole class, keyed by section.
	 *
	 * @var array
	 */
	protected static $surface = array();

	public static function wpSetUpBeforeClass() {
		self::$backup_instance = Plugin::instance();
	}

	public static function tear_down_after_class() {
		if ( getenv( 'GOOGLESITEKIT_UPDATE_REGISTRATION_SNAPSHOT' ) && ! empty( self::$surface ) ) {
			ksort( self::$surface );
			file_put_contents( // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
				self::FIXTURE,
				wp_json_encode( self::$surface, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES ) . "\n"
			);
		}
		parent::tear_down_after_class();
	}

	public function tear_down() {
		parent::tear_down();
		$this->force_set_property( 'Google\Site_Kit\Plugin', 'instance', self::$backup_instance );
		unset( $GLOBALS['wp_rest_server'] );
	}

	public function test_rest_routes() {
		$this->boot_with_everything_enabled();
		$this->register_rest_routes();

		$routes = array();
		foreach ( rest_get_server()->get_routes() as $path => $handlers ) {
			if ( 0 !== strpos( $path, '/' . REST_Routes::REST_ROOT ) ) {
				continue;
			}
			foreach ( $handlers as $handler ) {
				foreach ( array_keys( array_filter( $handler['methods'] ) ) as $method ) {
					$routes[ "$method $path" ] = $this->describe_permission_callback( $handler['permission_callback'] ?? null );
				}
			}
		}
		ksort( $routes );

		$this->assertSurfaceMatches( 'rest_routes', $routes );
	}

	public function test_hooks_fired() {
		$hooks = array();
		foreach ( $this->get_php_sources() as $source ) {
			preg_match_all(
				'/\b(do_action|apply_filters)(?:_ref_array|_deprecated)?\(\s*([\'"])(googlesitekit[^\'"]*)\2\s*(\.)?/',
				$source,
				$matches,
				PREG_SET_ORDER
			);
			foreach ( $matches as $match ) {
				// Dynamic parts of a hook name become `*`.
				$name           = preg_replace( '/\{?\$[^}\'"]+\}?/', '*', $match[3] );
				$name          .= empty( $match[4] ) ? '' : '*';
				$type           = 'do_action' === $match[1] ? 'action' : 'filter';
				$hooks[ $name ] = $type;
			}
		}
		ksort( $hooks );

		$this->assertSurfaceMatches( 'hooks_fired', $hooks );
	}

	public function test_admin_page_slugs() {
		$this->enable_all_features();
		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$screens = new Screens( $context );

		$get_screens = new \ReflectionMethod( $screens, 'get_screens' );
		$get_screens->setAccessible( true );

		$slugs = array_values(
			array_map(
				function ( $screen ) {
					return $screen->get_slug();
				},
				$get_screens->invoke( $screens )
			)
		);
		sort( $slugs );

		$this->assertSurfaceMatches( 'admin_page_slugs', $slugs );
	}

	public function test_option_and_cron_names() {
		$names = array();
		foreach ( $this->get_php_sources() as $source ) {
			preg_match_all( '/const ([A-Z_]*(?:OPTION|CRON)[A-Z_]*)\s*=\s*\'(googlesitekit[a-z0-9_-]*)\'/', $source, $matches, PREG_SET_ORDER );
			foreach ( $matches as $match ) {
				$names[ $match[2] ] = false !== strpos( $match[1], 'CRON' ) ? 'cron' : 'option';
			}
		}
		ksort( $names );

		$this->assertSurfaceMatches( 'option_and_cron_names', $names );
	}

	public function test_asset_handles() {
		$this->boot_with_everything_enabled();

		$assets     = new Assets( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$get_assets = new \ReflectionMethod( $assets, 'get_assets' );
		$get_assets->setAccessible( true );

		$handles = array_keys( $get_assets->invoke( $assets ) );
		sort( $handles );

		$this->assertSurfaceMatches( 'asset_handles', $handles );
	}

	/**
	 * Boots a fresh plugin instance with every feature flag on and every module active.
	 */
	private function boot_with_everything_enabled() {
		$this->enable_all_features();

		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$this->force_active_modules( $context );

		remove_all_filters( 'googlesitekit_rest_routes' );
		remove_all_filters( 'googlesitekit_assets' );
		remove_all_actions( 'init' );
		remove_all_actions( 'googlesitekit_init' );

		$plugin = new Plugin( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$plugin->register();
		do_action( 'init' );
	}

	private function enable_all_features() {
		foreach ( Feature_Flags::get_available_features() as $feature ) {
			$this->enable_feature( $feature );
		}
	}

	private function force_active_modules( Context $context ) {
		$modules = new Modules( $context );
		$slugs   = array_keys( $modules->get_available_modules() );
		add_filter(
			'option_' . Modules::OPTION_ACTIVE_MODULES,
			function () use ( $slugs ) {
				return $slugs;
			}
		);
		add_filter(
			'default_option_' . Modules::OPTION_ACTIVE_MODULES,
			function () use ( $slugs ) {
				return $slugs;
			}
		);
	}

	private function describe_permission_callback( $callback ) {
		if ( empty( $callback ) ) {
			return 'none';
		}
		if ( '__return_true' === $callback ) {
			return 'public';
		}
		return 'checked';
	}

	/**
	 * Gets the contents of every PHP file in `includes/`.
	 *
	 * @return string[] File contents.
	 */
	private function get_php_sources() {
		static $sources = null;
		if ( null === $sources ) {
			$sources  = array();
			$iterator = new \RecursiveIteratorIterator(
				new \RecursiveDirectoryIterator( TESTS_PLUGIN_DIR . '/includes', \FilesystemIterator::SKIP_DOTS )
			);
			foreach ( $iterator as $file ) {
				if ( 'php' === $file->getExtension() ) {
					$sources[] = file_get_contents( $file->getPathname() ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents, WordPressVIPMinimum.Performance.FetchingRemoteData.FileGetContentsUnknown -- Local plugin files.
				}
			}
		}
		return $sources;
	}

	private function assertSurfaceMatches( $section, array $actual ) {
		self::$surface[ $section ] = $actual;

		if ( getenv( 'GOOGLESITEKIT_UPDATE_REGISTRATION_SNAPSHOT' ) ) {
			$this->assertNotEmpty( $actual, "The $section list should not be empty." );
			return;
		}

		$this->assertFileExists( self::FIXTURE, 'The registration snapshot fixture should exist. Run with GOOGLESITEKIT_UPDATE_REGISTRATION_SNAPSHOT=1 to create it.' );
		$fixture = json_decode( file_get_contents( self::FIXTURE ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents, WordPressVIPMinimum.Performance.FetchingRemoteData.FileGetContentsUnknown -- Local plugin files.

		$this->assertSame(
			$fixture[ $section ] ?? null,
			$actual,
			"What Site Kit registers ($section) changed. If the change is intended, regenerate the fixture with GOOGLESITEKIT_UPDATE_REGISTRATION_SNAPSHOT=1."
		);
	}
}
