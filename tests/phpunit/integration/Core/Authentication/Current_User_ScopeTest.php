<?php
/**
 * Current_User_ScopeTest
 *
 * @package   Google\Site_Kit\Tests\Core\Authentication
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Authentication;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Assets_Service_Provider;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Authentication\Authentication_Service_Provider;
use Google\Site_Kit\Core\Authentication\Current_User_Scope;
use Google\Site_Kit\Core\Authentication\User_Scoped_Service;
use Google\Site_Kit\Core\DI\Container_Builder;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\Modules\Modules_Service_Provider;
use Google\Site_Kit\Core\Storage\Storage_Service_Provider;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Tests\TestCase;
use RuntimeException;

/**
 * @group Authentication
 */
class Current_User_ScopeTest extends TestCase {

	private $admin_id;
	private $editor_id;

	public function set_up() {
		parent::set_up();
		$this->admin_id  = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$this->editor_id = self::factory()->user->create( array( 'role' => 'editor' ) );
		wp_set_current_user( $this->admin_id );
	}

	public function test_run_as__switches_the_user_and_restores_it() {
		$user_options = new User_Options( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ), $this->admin_id );
		$scope        = new Current_User_Scope( $user_options, '__return_empty_array' );

		$seen = $scope->run_as(
			$this->editor_id,
			function () use ( $user_options ) {
				return array( get_current_user_id(), $user_options->get_user_id() );
			}
		);

		$this->assertSame( array( $this->editor_id, $this->editor_id ), $seen, 'The callback should run as the given user, in WordPress and in User_Options.' );
		$this->assertSame( $this->admin_id, get_current_user_id(), 'The WordPress user should be restored.' );
		$this->assertSame( $this->admin_id, $user_options->get_user_id(), 'User_Options should be restored.' );
	}

	public function test_run_as__resets_user_scoped_services_on_switch_and_restore() {
		$service = $this->get_counting_service();
		$scope   = new Current_User_Scope(
			new User_Options( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ), $this->admin_id ),
			function () use ( $service ) {
				return array( $service );
			}
		);

		$resets_during_callback = $scope->run_as(
			$this->editor_id,
			function () use ( $service ) {
				return $service->resets;
			}
		);

		$this->assertSame( 1, $resets_during_callback, 'User-scoped services should be reset before the callback runs.' );
		$this->assertSame( 2, $service->resets, 'User-scoped services should be reset again when the user is restored.' );
	}

	public function test_run_as__restores_the_user_when_the_callback_throws() {
		$user_options = new User_Options( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ), $this->admin_id );
		$scope        = new Current_User_Scope( $user_options, '__return_empty_array' );

		try {
			$scope->run_as(
				$this->editor_id,
				function () {
					throw new RuntimeException( 'boom' );
				}
			);
			$this->fail( 'The exception should reach the caller.' );
		} catch ( RuntimeException $e ) {
			$this->assertSame( $this->admin_id, get_current_user_id(), 'The WordPress user should be restored after an exception.' );
			$this->assertSame( $this->admin_id, $user_options->get_user_id(), 'User_Options should be restored after an exception.' );
		}
	}

	public function test_run_as__does_nothing_extra_for_the_current_user() {
		$service = $this->get_counting_service();
		$scope   = new Current_User_Scope(
			new User_Options( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ), $this->admin_id ),
			function () use ( $service ) {
				return array( $service );
			}
		);

		$this->assertSame( 'ran', $scope->run_as( $this->admin_id, fn() => 'ran' ), 'The callback should still run.' );
		$this->assertSame( 0, $service->resets, 'Running as the current user should not reset anything.' );
	}

	public function test_run_as__with_the_container__shares_one_authentication_and_drops_per_user_clients() {
		$builder   = new Container_Builder(
			array(
				Storage_Service_Provider::class,
				Assets_Service_Provider::class,
				Authentication_Service_Provider::class,
				Modules_Service_Provider::class,
			)
		);
		$container = $builder->build( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$authentication = $container->get( Authentication::class );
		$modules        = $container->get( Modules::class );
		$admin_client   = $authentication->get_oauth_client();

		$during = $container->get( Current_User_Scope::class )->run_as(
			$this->editor_id,
			function () use ( $authentication ) {
				return $authentication->get_oauth_client();
			}
		);

		$this->assertNotSame( $admin_client, $during, 'The OAuth client built for the previous user should not be reused.' );
		$this->assertNotSame( $during, $authentication->get_oauth_client(), 'The OAuth client built while switched should be dropped on restore.' );
		$this->assertSame( $authentication, $container->get( Authentication::class ), 'Authentication should stay one shared instance.' );
		$this->assertSame( $modules, $container->get( Modules::class ), 'Modules should stay one shared instance.' );
		$this->assertSame( $this->admin_id, $container->get( User_Options::class )->get_user_id(), 'The shared User_Options should be restored.' );
	}

	private function get_counting_service() {
		return new class() implements User_Scoped_Service {
			public $resets = 0;
			public function reset_user_state(): void {
				++$this->resets;
			}
		};
	}
}
