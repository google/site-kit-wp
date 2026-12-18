<?php
/**
 * Asset_EnqueuerTest
 *
 * @package   Google\Site_Kit\Tests\Core\Assets
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Assets;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Asset_Enqueuer;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Assets
 */
class Asset_EnqueuerTest extends TestCase {

	/**
	 * Enqueuer under test.
	 *
	 * @var Asset_Enqueuer
	 */
	private $enqueuer;

	public function set_up() {
		parent::set_up();

		$this->enqueuer = new Asset_Enqueuer( new Assets( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) );

		foreach ( array_keys( Asset_Enqueuer::CONTEXT_BY_HOOK ) as $hook ) {
			remove_all_actions( $hook );
		}
	}

	// Moved from AssetsTest::test_register(): only users who can use Site Kit get the enqueue hooks.
	public function test_register__adds_hooks_only_for_users_who_can_use_site_kit() {
		$this->enqueuer->register();
		$this->assertFalse( has_action( 'enqueue_block_editor_assets', array( $this->enqueuer, 'enqueue_for_current_hook' ) ), 'A user who cannot use Site Kit should not get the block editor hook.' );

		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$this->enqueuer->register();
		$this->assertNotFalse( has_action( 'enqueue_block_editor_assets', array( $this->enqueuer, 'enqueue_for_current_hook' ) ), 'An administrator should get the block editor hook.' );
		$this->assertNotFalse( has_action( 'admin_enqueue_scripts', array( $this->enqueuer, 'enqueue_for_current_hook' ) ), 'An administrator should get the admin hook.' );
	}

	// Moved from AssetsTest::test_register_enqueue_block_assets().
	public function test_register__adds_block_assets_hook_only_in_admin() {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		$this->assertFalse( is_admin(), 'Should not be in admin context initially.' );
		$this->enqueuer->register();
		$this->assertFalse( has_action( 'enqueue_block_assets' ), 'The block assets hook should not be added outside the admin.' );

		set_current_screen( 'dashboard' );
		$this->enqueuer->register();
		$this->assertNotFalse( has_action( 'enqueue_block_assets' ), 'The block assets hook should be added in the admin.' );
	}

	public function test_enqueue_for_current_hook__enqueues_the_hook_context() {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		set_current_screen( 'post.php' );
		$this->enqueuer->register();

		$this->assertFalse( wp_script_is( 'googlesitekit-block-tracking', 'enqueued' ), 'The post editor asset should not be enqueued before the hook runs.' );

		do_action( 'enqueue_block_editor_assets' );

		$this->assertTrue( wp_script_is( 'googlesitekit-block-tracking', 'enqueued' ), 'The block editor hook should enqueue the post editor context.' );
	}
}
