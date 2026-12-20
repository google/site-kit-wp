<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\LifterLMSTest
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
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\LifterLMS;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 * @group Analytics_4
 */
class LifterLMSTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * LifterLMS provider instance.
	 *
	 * @var LifterLMS
	 */
	private $lifterlms;

	public function set_up() {
		parent::set_up();

		$this->lifterlms = new LifterLMS( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	/**
	 * @runInSeparateProcess
	 */
	public function test_is_active() {
		$this->assertFalse( $this->lifterlms->is_active(), 'The provider should not be active before `LLMS_VERSION` is defined.' );

		// Fake the constant that LifterLMS defines as it loads.
		define( 'LLMS_VERSION', '11.1.5' );

		$this->assertTrue( $this->lifterlms->is_active(), 'The provider should be active once `LLMS_VERSION` is defined.' );
	}

	public function test_register_hooks__adds_sign_up_event_for_new_account() {
		$this->lifterlms->register_hooks( $this->create_event_collector_mock( array( 'sign_up:user:12' ) ) );

		do_action( 'lifterlms_user_registered', 12, array( 'email_address' => 'student@example.com' ), 'registration' );

		$this->assertCount( 1, $this->added_events, 'A new account should add one event.' );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), 'A new account should add `sign_up`.' );
		$this->assertSame( 'sign_up:user:12', $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the user ID, the first argument of the action.' );
		$this->assertSame( 20, $this->added_events[0]->get_specificity(), 'The `sign_up` of LifterLMS should have specificity 20, so it replaces the `sign_up` of `Accounts`.' );
		$this->assertSame(
			array(
				'method'                       => 'lifterlms',
				'googlesitekit_event_provider' => 'lifterlms',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `lifterlms` method and provider alone.'
		);
	}

	public function test_register_hooks__adds_no_event_without_sign_up_of_user() {
		$this->lifterlms->register_hooks( $this->create_event_collector_mock() );

		do_action( 'lifterlms_user_registered', 12, array( 'email_address' => 'student@example.com' ), 'registration' );

		$this->assertSame( array(), $this->added_events, 'With no `sign_up` of the user in the collector, `lifterlms_user_registered` should add no event.' );
	}

	public function test_register_hooks__throws_no_error_when_adding_event_throws() {
		$collector = $this->createMock( Event_Collector::class );
		$collector->method( 'has' )->willReturn( true );
		$collector->expects( $this->once() )->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->lifterlms->register_hooks( $collector );
		$error = null;

		try {
			do_action( 'lifterlms_user_registered', 12, array( 'email_address' => 'student@example.com' ), 'registration' );
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'An error while adding the event should not reach the code that fires `lifterlms_user_registered`.' );
	}
}
