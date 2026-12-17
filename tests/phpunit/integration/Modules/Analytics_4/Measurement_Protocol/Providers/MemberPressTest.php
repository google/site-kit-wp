<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\MemberPressTest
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
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\MemberPress;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 * @group Analytics_4
 */
class MemberPressTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * MemberPress provider instance.
	 *
	 * @var MemberPress
	 */
	private $memberpress;

	public function set_up() {
		parent::set_up();

		$this->memberpress = new MemberPress( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	/**
	 * @runInSeparateProcess
	 */
	public function test_is_active() {
		$this->assertFalse( $this->memberpress->is_active(), 'The provider should not be active before `MEPR_VERSION` is defined.' );

		// Fake the constant that MemberPress defines as it loads.
		define( 'MEPR_VERSION', '1.12.0' );

		$this->assertTrue( $this->memberpress->is_active(), 'The provider should be active once `MEPR_VERSION` is defined.' );
	}

	public function test_register_hooks__adds_sign_up_event_for_new_account() {
		$this->memberpress->register_hooks( $this->create_event_collector_mock( array( 'sign_up:user:12' ) ) );

		// A stand-in for the `MeprTransaction` of the signup.
		do_action( 'mepr-signup', (object) array( 'user_id' => 12 ) );

		$this->assertCount( 1, $this->added_events, 'The signup of a new account should add one event.' );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), 'The signup of a new account should add `sign_up`.' );
		$this->assertSame( 'sign_up:user:12', $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the `user_id` of the transaction.' );
		$this->assertSame( 20, $this->added_events[0]->get_specificity(), 'The `sign_up` of MemberPress should have specificity 20, so it replaces the `sign_up` of `Accounts`.' );
		$this->assertSame(
			array(
				'method'                       => 'memberpress',
				'googlesitekit_event_provider' => 'memberpress',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `memberpress` method and provider alone.'
		);
	}

	public function test_register_hooks__adds_no_event_for_existing_member() {
		$this->memberpress->register_hooks( $this->create_event_collector_mock() );

		// A member who is signed in signs up for another membership, so this signup creates no account.
		do_action( 'mepr-signup', (object) array( 'user_id' => 12 ) );

		$this->assertSame( array(), $this->added_events, 'The signup of an existing member should add no event.' );
	}

	public function test_register_hooks__throws_no_error_when_adding_event_throws() {
		$collector = $this->createMock( Event_Collector::class );
		$collector->method( 'has' )->willReturn( true );
		$collector->expects( $this->once() )->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->memberpress->register_hooks( $collector );
		$error = null;

		try {
			do_action( 'mepr-signup', (object) array( 'user_id' => 12 ) );
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'An error while adding the event should not reach the code that fires `mepr-signup`.' );
	}
}
