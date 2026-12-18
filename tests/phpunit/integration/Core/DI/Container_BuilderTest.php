<?php
/**
 * Container_BuilderTest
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
use Google\Site_Kit\Core\DI\Service_Provider;
use Google\Site_Kit\Tests\TestCase;
use stdClass;

/**
 * @group DI
 */
class Container_BuilderTest extends TestCase {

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
