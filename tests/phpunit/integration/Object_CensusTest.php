<?php
/**
 * Object_CensusTest
 *
 * Spike-only measurement: counts the distinct Site Kit objects reachable from
 * WordPress hooks after Site Kit has booted on `init`. Not intended to merge.
 *
 * Run with: vendor/bin/phpunit --group spike-census
 *
 * @package   Google\Site_Kit\Tests
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests;

use Google\Site_Kit\Plugin;
use ReflectionFunction;
use ReflectionObject;

/**
 * @group spike-census
 */
class Object_CensusTest extends TestCase {

	use Fake_Site_Connection_Trait;
	use UserAuthenticationTrait;

	protected static $backup_instance;

	public static function wpSetUpBeforeClass() {
		self::$backup_instance = Plugin::instance();
	}

	public function tear_down() {
		parent::tear_down();
		$this->force_set_property( 'Google\Site_Kit\Plugin', 'instance', self::$backup_instance );
	}

	public function test_census() { // phpcs:ignore Generic.Metrics.CyclomaticComplexity.MaxExceeded -- Spike-only measurement.
		$admin = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $admin );

		// Boot a fresh plugin and look only at the callbacks it adds.
		remove_all_actions( 'init' );
		remove_all_actions( 'googlesitekit_init' );
		$before = $this->callback_keys();

		$plugin = new Plugin( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$plugin->register();
		do_action( 'init' );

		$seen  = array();
		$queue = array();
		foreach ( $GLOBALS['wp_filter'] as $name => $hook ) {
			foreach ( $hook->callbacks as $priority => $callbacks ) {
				foreach ( $callbacks as $key => $callback ) {
					if ( isset( $before[ "$name|$priority|$key" ] ) ) {
						continue;
					}
					$fn = $callback['function'];
					if ( is_array( $fn ) && is_object( $fn[0] ) ) {
						$queue[] = $fn[0];
					} elseif ( $fn instanceof \Closure ) {
						$queue[] = $fn;
					}
				}
			}
		}

		while ( $queue ) {
			$item = array_pop( $queue );
			if ( $item instanceof \Closure ) {
				$ref      = new ReflectionFunction( $item );
				$this_obj = $ref->getClosureThis();
				if ( $this_obj ) {
					$queue[] = $this_obj;
				}
				foreach ( $ref->getStaticVariables() as $var ) {
					$this->enqueue( $var, $queue );
				}
				continue;
			}
			$id = spl_object_id( $item );
			if ( isset( $seen[ $id ] ) ) {
				continue;
			}
			$seen[ $id ] = $item;
			for ( $ref = new ReflectionObject( $item ); $ref; $ref = $ref->getParentClass() ) {
				foreach ( $ref->getProperties() as $prop ) {
					if ( $prop->isStatic() ) {
						continue;
					}
					$prop->setAccessible( true );
					if ( $prop->isInitialized( $item ) ) {
						$this->enqueue( $prop->getValue( $item ), $queue );
					}
				}
			}
		}

		$counts = array();
		foreach ( $seen as $obj ) {
			$class = get_class( $obj );
			if ( 0 === strpos( $class, 'Google\\Site_Kit\\' ) && 0 !== strpos( $class, 'Google\\Site_Kit_Dependencies' ) ) {
				$short            = str_replace( 'Google\\Site_Kit\\', '', $class );
				$counts[ $short ] = ( $counts[ $short ] ?? 0 ) + 1;
			}
		}
		arsort( $counts );

		$watch = array( 'Core\\Authentication\\Authentication', 'Core\\Modules\\Modules', 'Core\\Assets\\Assets', 'Core\\Storage\\User_Options', 'Core\\Storage\\Options', 'Context', 'Core\\Authentication\\Clients\\OAuth_Client' );
		$lines = array( sprintf( 'Site Kit objects reachable from hooks: %d (%d classes)', array_sum( $counts ), count( $counts ) ) );
		foreach ( $watch as $class ) {
			$lines[] = sprintf( '  %-45s %d', $class, $counts[ $class ] ?? 0 );
		}
		$lines[] = '  Top 10:';
		foreach ( array_slice( $counts, 0, 10, true ) as $class => $n ) {
			$lines[] = sprintf( '    %-43s %d', $class, $n );
		}
		$out = getenv( 'GOOGLESITEKIT_CENSUS_OUT' );
		if ( $out ) {
			file_put_contents( $out, implode( "\n", $lines ) . "\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
		}
		fwrite( STDERR, "\n" . implode( "\n", $lines ) . "\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fwrite

		$this->assertNotEmpty( $counts, 'The census should find Site Kit objects.' );
	}

	private function callback_keys() {
		$keys = array();
		foreach ( $GLOBALS['wp_filter'] as $name => $hook ) {
			foreach ( $hook->callbacks as $priority => $callbacks ) {
				foreach ( array_keys( $callbacks ) as $key ) {
					$keys[ "$name|$priority|$key" ] = true;
				}
			}
		}
		return $keys;
	}

	private function enqueue( $value, array &$queue ) {
		if ( is_object( $value ) ) {
			$queue[] = $value;
		} elseif ( is_array( $value ) ) {
			array_walk_recursive(
				$value,
				function ( $v ) use ( &$queue ) {
					if ( is_object( $v ) ) {
						$queue[] = $v;
					}
				}
			);
		}
	}
}
