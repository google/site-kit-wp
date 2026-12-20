<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\Ultimate_MemberTest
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
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Ultimate_Member;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 * @group Analytics_4
 */
class Ultimate_MemberTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * Ultimate Member provider instance.
	 *
	 * @var Ultimate_Member
	 */
	private $ultimate_member;

	public function set_up() {
		parent::set_up();

		$this->ultimate_member = new Ultimate_Member( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	/**
	 * @runInSeparateProcess
	 */
	public function test_is_active() {
		$this->assertFalse( $this->ultimate_member->is_active(), 'The provider should not be active before `UM_VERSION` is defined.' );

		// Fake the constant that Ultimate Member defines as it loads.
		define( 'UM_VERSION', '2.14.3' );

		$this->assertTrue( $this->ultimate_member->is_active(), 'The provider should be active once `UM_VERSION` is defined.' );
	}

	/**
	 * @dataProvider data_actions
	 *
	 * @param string $hook_name Name of the action.
	 * @param array  $args      Arguments that Ultimate Member passes to the action.
	 */
	public function test_register_hooks__adds_sign_up_event_for_new_account( $hook_name, $args ) {
		$this->ultimate_member->register_hooks( $this->create_event_collector_mock( array( 'sign_up:user:12' ) ) );

		do_action( $hook_name, ...$args );

		$this->assertCount( 1, $this->added_events, "`$hook_name` for a new account should add one event." );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), "`$hook_name` for a new account should add `sign_up`." );
		$this->assertSame( 'sign_up:user:12', $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the user ID, the first argument of the action.' );
		$this->assertSame( 20, $this->added_events[0]->get_specificity(), 'The `sign_up` of Ultimate Member should have specificity 20, so it replaces the `sign_up` of `Accounts`.' );
		$this->assertSame(
			array(
				'method'                       => 'ultimate-member',
				'googlesitekit_event_provider' => 'ultimate-member',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `ultimate-member` method and provider alone.'
		);
	}

	public function test_register_hooks__adds_no_event_for_user_an_administrator_adds() {
		$this->ultimate_member->register_hooks( $this->create_event_collector_mock() );

		// Fails if the provider adds `sign_up` with no `sign_up` of `Accounts` stored, as for a user that an
		// administrator adds. Ultimate Member passes no form data then.
		do_action( 'um_post_registration_approved_hook', 12, array( 'user_login' => 'member' ), null );

		$this->assertSame( array(), $this->added_events, 'A user that an administrator adds should add no event.' );
	}

	/**
	 * @dataProvider data_actions
	 *
	 * @param string $hook_name Name of the action.
	 * @param array  $args      Arguments that Ultimate Member passes to the action.
	 */
	public function test_register_hooks__throws_no_error_when_adding_event_throws( $hook_name, $args ) {
		$collector = $this->createMock( Event_Collector::class );
		$collector->method( 'has' )->willReturn( true );
		$collector->expects( $this->once() )->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->ultimate_member->register_hooks( $collector );
		$error = null;

		try {
			do_action( $hook_name, ...$args );
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, "An error while adding the event should not reach the code that fires `$hook_name`." );
	}

	public function data_actions() {
		// The user ID, the submitted data and the data of the registration form.
		$args = array( 12, array( 'user_login' => 'member' ), array( 'form_id' => 34 ) );

		return array(
			'track_approved_user_registration'    => array( 'track_approved_user_registration', $args ),
			'track_pending_user_registration'     => array( 'track_pending_user_registration', $args ),
			'track_checkmail_user_registration'   => array( 'track_checkmail_user_registration', $args ),
			'um_post_registration_approved_hook'  => array( 'um_post_registration_approved_hook', $args ),
			'um_post_registration_pending_hook'   => array( 'um_post_registration_pending_hook', $args ),
			'um_post_registration_checkmail_hook' => array( 'um_post_registration_checkmail_hook', $args ),
		);
	}
}
