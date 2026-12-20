<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\LearnDashTest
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
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\LearnDash;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 * @group Analytics_4
 */
class LearnDashTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * LearnDash provider instance.
	 *
	 * @var LearnDash
	 */
	private $learndash;

	/**
	 * ID of an account that the test creates before the provider adds its callback to `user_register`.
	 *
	 * @var int
	 */
	private $user_id;

	public function set_up() {
		parent::set_up();

		$this->learndash = new LearnDash( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
		$this->user_id   = $this->factory()->user->create();
	}

	/**
	 * @runInSeparateProcess
	 */
	public function test_is_active() {
		$this->assertFalse( $this->learndash->is_active(), 'The provider should not be active before `LEARNDASH_VERSION` is defined.' );

		// Fake the constant that LearnDash defines as it loads.
		define( 'LEARNDASH_VERSION', '4.25.0' );

		$this->assertTrue( $this->learndash->is_active(), 'The provider should be active once `LEARNDASH_VERSION` is defined.' );
	}

	public function test_register_hooks__adds_sign_up_event_for_new_account() {
		// LearnDash marks an account of its registration form with this meta.
		update_user_meta( $this->user_id, 'ld_register_form', '1' );
		$this->learndash->register_hooks( $this->create_event_collector_mock( array( "sign_up:user:{$this->user_id}" ) ) );

		do_action( 'user_register', $this->user_id, array() );

		$this->assertCount( 1, $this->added_events, 'An account of the LearnDash registration form should add one event.' );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), 'An account of the LearnDash registration form should add `sign_up`.' );
		$this->assertSame( "sign_up:user:{$this->user_id}", $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the user ID, the first argument of `user_register`.' );
		$this->assertSame( 20, $this->added_events[0]->get_specificity(), 'The `sign_up` of LearnDash should have specificity 20, so it replaces the `sign_up` of `Accounts`.' );
		$this->assertSame(
			array(
				'method'                       => 'learndash',
				'googlesitekit_event_provider' => 'learndash',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `learndash` method and provider alone.'
		);
	}

	public function test_register_hooks__adds_sign_up_event_after_callbacks_at_priority_10() {
		$this->learndash->register_hooks( $this->create_event_collector_mock( array( "sign_up:user:{$this->user_id}" ) ) );
		// A stand-in for the callback of LearnDash that marks the account at priority 10. It is added after the
		// provider's callback, so the provider runs after it by its priority alone.
		add_action( 'user_register', fn ( $user_id ) => update_user_meta( $user_id, 'ld_register_form', '1' ), 10 );

		do_action( 'user_register', $this->user_id, array() );

		$this->assertCount( 1, $this->added_events, 'An account that a callback at priority 10 marks should add one event.' );
	}

	public function test_register_hooks__adds_no_event_for_account_without_registration_form_meta() {
		$this->learndash->register_hooks( $this->create_event_collector_mock( array( "sign_up:user:{$this->user_id}" ) ) );

		// Another registration form, such as the one of WordPress, saves no `ld_register_form` meta.
		do_action( 'user_register', $this->user_id, array() );

		$this->assertSame( array(), $this->added_events, 'An account with no `ld_register_form` meta should add no event.' );
	}

	public function test_register_hooks__throws_no_error_when_adding_event_throws() {
		update_user_meta( $this->user_id, 'ld_register_form', '1' );
		$collector = $this->createMock( Event_Collector::class );
		$collector->method( 'has' )->willReturn( true );
		$collector->expects( $this->once() )->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->learndash->register_hooks( $collector );
		$error = null;

		try {
			do_action( 'user_register', $this->user_id, array() );
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'An error while adding the event should not reach the code that fires `user_register`.' );
	}
}
