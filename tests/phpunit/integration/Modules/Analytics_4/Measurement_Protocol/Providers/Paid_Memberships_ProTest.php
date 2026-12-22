<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\Paid_Memberships_ProTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers;

use Exception;
use Google\Site_Kit\Context;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Paid_Memberships_Pro;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 * @group Analytics_4
 */
class Paid_Memberships_ProTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * Paid Memberships Pro provider instance.
	 *
	 * @var Paid_Memberships_Pro
	 */
	private $paid_memberships_pro;

	public function set_up() {
		parent::set_up();

		$this->paid_memberships_pro = new Paid_Memberships_Pro( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	/**
	 * @runInSeparateProcess
	 */
	public function test_is_active() {
		$this->assertFalse( $this->paid_memberships_pro->is_active(), 'The provider should not be active before `PMPRO_VERSION` is defined.' );

		// Fake the constant that Paid Memberships Pro defines as it loads.
		define( 'PMPRO_VERSION', '3.9.4' );

		$this->assertTrue( $this->paid_memberships_pro->is_active(), 'The provider should be active once `PMPRO_VERSION` is defined.' );
	}

	/**
	 * @dataProvider data_actions
	 *
	 * @param string $hook_name Name of the action.
	 * @param array  $args      Arguments that Paid Memberships Pro passes to the action.
	 */
	public function test_register_hooks__adds_sign_up_event_for_new_account( $hook_name, $args ) {
		$this->paid_memberships_pro->register_hooks( $this->create_event_collector_mock( array( 'sign_up:user:12' ) ) );

		do_action( $hook_name, ...$args );

		$this->assertCount( 1, $this->added_events, "`$hook_name` for a new account should add one event." );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), "`$hook_name` for a new account should add `sign_up`." );
		$this->assertSame( 'sign_up:user:12', $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the user ID, the first argument of the action.' );
		$this->assertSame( 20, $this->added_events[0]->get_specificity(), 'The `sign_up` of Paid Memberships Pro should have specificity 20, so it replaces the `sign_up` of `Accounts`.' );
		$this->assertSame(
			array(
				'method'                       => 'paid-memberships-pro',
				'googlesitekit_event_provider' => 'paid-memberships-pro',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `paid-memberships-pro` method and provider alone.'
		);
	}

	public function test_register_hooks__adds_no_event_for_existing_member() {
		$this->paid_memberships_pro->register_hooks( $this->create_event_collector_mock() );

		// A member who is signed in buys another level, so this checkout creates no account.
		do_action( 'pmpro_after_checkout', 12, (object) array( 'user_id' => 12 ) );

		$this->assertSame( array(), $this->added_events, 'The checkout of an existing member should add no event.' );
	}

	/**
	 * @dataProvider data_actions
	 *
	 * @param string $hook_name Name of the action.
	 * @param array  $args      Arguments that Paid Memberships Pro passes to the action.
	 */
	public function test_register_hooks__throws_no_error_when_adding_event_throws( $hook_name, $args ) {
		$collector = $this->createMock( Event_Collector::class );
		$collector->method( 'has' )->willReturn( true );
		$collector->expects( $this->once() )->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->paid_memberships_pro->register_hooks( $collector );
		$error = null;

		try {
			do_action( $hook_name, ...$args );
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, "An error while adding the event should not reach the code that fires `$hook_name`." );
	}

	public function data_actions() {
		return array(
			'pmpro_checkout_before_user_auth' => array( 'pmpro_checkout_before_user_auth', array( 12 ) ),
			// The second argument is the checkout's `MemberOrder`.
			'pmpro_after_checkout'            => array( 'pmpro_after_checkout', array( 12, (object) array( 'user_id' => 12 ) ) ),
		);
	}
}
