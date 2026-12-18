<?php
/**
 * BootTest
 *
 * @package   Google\Site_Kit\Tests\Core\DI
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\DI;

use Google\Site_Kit\Core\Assets\Asset_Enqueuer;
use Google\Site_Kit\Core\Assets\Assets_Service_Provider;
use Google\Site_Kit\Core\Storage\Storage_Service_Provider;
use Google\Site_Kit\Tests\RestTestTrait;
use Google\Site_Kit\Tests\TestCase;

/**
 * Shows the isolated tier: no plugin booted at bootstrap, and a test boots only what it needs.
 *
 * Runs in phpunit.isolated.xml.
 *
 * @group DI
 */
class BootTest extends TestCase {

	use RestTestTrait;

	public function test_nothing_is_booted_at_bootstrap() {
		$this->assertTrue( defined( 'GOOGLESITEKIT_TESTS_SKIP_BOOT' ), 'This test belongs to the isolated config.' );
		$this->assertFalse( has_filter( 'googlesitekit_rest_routes' ), 'No Site Kit service should have added hooks before the test boots any.' );
	}

	public function test_boot__registers_only_the_given_providers() {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		// Permissions isn't booted, so its capability mapping doesn't exist: grant the capability explicitly.
		$this->grant_dashboard_permission();

		$container = $this->boot( array( Storage_Service_Provider::class, Assets_Service_Provider::class ) );

		$this->assertNotFalse(
			has_action( 'admin_enqueue_scripts', array( $container->get( Asset_Enqueuer::class ), 'enqueue_for_current_hook' ) ),
			'The booted Assets provider should register the enqueuer.'
		);
		$this->assertFalse( has_filter( 'googlesitekit_rest_routes' ), 'Providers that were not booted should add no hooks.' );
	}
}
