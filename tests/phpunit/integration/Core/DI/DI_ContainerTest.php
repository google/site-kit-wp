<?php
/**
 * DI_ContainerTest
 *
 * @package   Google\Site_Kit\Tests\Core\DI
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\DI;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\DI\Container_Builder;
use Google\Site_Kit\Core\DI\DI_Container;
use Google\Site_Kit\Core\DI\Exception\Container_Exception;
use Google\Site_Kit\Core\DI\Exception\Not_Found_Exception;
use Google\Site_Kit\Core\DI\Service_Provider;
use Google\Site_Kit\Tests\TestCase;
use RuntimeException;
use stdClass;

/**
 * @group DI
 */
class DI_ContainerTest extends TestCase {

	public function test_set_value() {
		$container = new DI_Container();
		$container->set_value( 'answer', 42 );

		$this->assertTrue( $container->has( 'answer' ), 'The container should have the value entry.' );
		$this->assertSame( 42, $container->get( 'answer' ), 'The container should return the stored value.' );
	}

	public function test_set_service__is_shared_and_lazy() {
		$container = new DI_Container();
		$calls     = 0;
		$container->set_service(
			'service',
			function () use ( &$calls ) {
				++$calls;
				return new stdClass();
			}
		);

		$this->assertSame( 0, $calls, 'The service should not be built before it is requested.' );
		$this->assertSame( $container->get( 'service' ), $container->get( 'service' ), 'A service should be shared.' );
		$this->assertSame( 1, $calls, 'A service should be built once.' );
	}

	public function test_set_factory__builds_every_time() {
		$container = new DI_Container();
		$container->set_factory( 'factory', stdClass::class );

		$this->assertNotSame( $container->get( 'factory' ), $container->get( 'factory' ), 'A factory should build a new instance on every get().' );
	}

	public function test_creator_receives_container() {
		$container = new DI_Container();
		$container->set_value( 'name', 'Site Kit' );
		$container->set_service(
			'greeting',
			function ( DI_Container $c ) {
				return 'Hello, ' . $c->get( 'name' );
			}
		);

		$this->assertSame( 'Hello, Site Kit', $container->get( 'greeting' ), 'The creator should receive the container.' );
	}

	public function test_duplicate_id_throws() {
		$container = new DI_Container();
		$container->set_value( 'id', 1 );

		$this->expectException( Container_Exception::class );
		$container->set_service( 'id', stdClass::class );
	}

	public function test_invalid_creator_throws() {
		$this->expectException( Container_Exception::class );
		( new DI_Container() )->set_service( 'id', 'Not\\A\\Class' );
	}

	public function test_missing_entry_throws() {
		$this->expectException( Not_Found_Exception::class );
		( new DI_Container() )->get( 'missing' );
	}

	public function test_circular_dependency_reports_the_path() {
		$container = new DI_Container();
		$container->set_service(
			'a',
			function ( $c ) {
				return $c->get( 'b' );
			}
		);
		$container->set_service(
			'b',
			function ( $c ) {
				return $c->get( 'a' );
			}
		);

		$this->expectException( Container_Exception::class );
		$this->expectExceptionMessage( 'Circular dependency: a -> b -> a' );
		$container->get( 'a' );
	}

	public function test_creator_errors_are_wrapped() {
		$container = new DI_Container();
		$container->set_service(
			'broken',
			function () {
				throw new RuntimeException( 'boom' );
			}
		);

		try {
			$container->get( 'broken' );
			$this->fail( 'A creator error should be re-thrown.' );
		} catch ( Container_Exception $e ) {
			$this->assertStringContainsString( 'broken', $e->getMessage(), 'The message should name the entry.' );
			$this->assertInstanceOf( RuntimeException::class, $e->getPrevious(), 'The original error should be kept as previous.' );
		}
	}

	public function test_replace() {
		$container = new DI_Container();
		$container->set_service( 'service', stdClass::class );
		$replacement = new stdClass();
		$container->replace(
			'service',
			function () use ( $replacement ) {
				return $replacement;
			}
		);

		$this->assertSame( $replacement, $container->get( 'service' ), 'The replaced creator should be used.' );
	}

	public function test_replace__after_build_throws() {
		$container = new DI_Container();
		$container->set_service( 'service', stdClass::class );
		$container->get( 'service' );

		$this->expectException( Container_Exception::class );
		$container->replace( 'service', stdClass::class );
	}

	public function test_seal_prevents_changes() {
		$container = new DI_Container();
		$container->set_service( 'service', stdClass::class );
		$container->seal();

		$this->assertTrue( $container->is_sealed(), 'The container should report being sealed.' );
		$this->expectException( Container_Exception::class );
		$container->replace( 'service', stdClass::class );
	}

	public function test_builder_applies_overrides_and_seals() {
		$provider = new class() implements Service_Provider {
			public function define_services( DI_Container $container ): void {
				$container->set_service( 'service', stdClass::class );
			}
			public function get_plugin_load_services(): array {
				return array();
			}
			public function get_init_services(): array {
				return array( 'service' );
			}
		};
		$fake     = new stdClass();

		$container = ( new Container_Builder( array( $provider ) ) )->build(
			new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ),
			array(
				'service' => function () use ( $fake ) {
					return $fake;
				},
			)
		);

		$this->assertSame( $fake, $container->get( 'service' ), 'The override should replace the provider entry.' );
		$this->assertInstanceOf( Context::class, $container->get( Context::class ), 'The builder should add the context.' );
		$this->assertTrue( $container->is_sealed(), 'The built container should be sealed.' );
	}
}
