<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\Tutor_LMSTest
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
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Tutor_LMS;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;
use WP_User;

/**
 * @group Modules
 * @group Analytics_4
 */
class Tutor_LMSTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * Tutor LMS provider instance.
	 *
	 * @var Tutor_LMS
	 */
	private $tutor_lms;

	public function set_up() {
		parent::set_up();

		$this->tutor_lms = new Tutor_LMS( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	/**
	 * @runInSeparateProcess
	 */
	public function test_is_active() {
		$this->assertFalse( $this->tutor_lms->is_active(), 'The provider should not be active before `TUTOR_VERSION` is defined.' );

		// Fake the constant that Tutor LMS defines as it loads.
		define( 'TUTOR_VERSION', '4.2.4' );

		$this->assertTrue( $this->tutor_lms->is_active(), 'The provider should be active once `TUTOR_VERSION` is defined.' );
	}

	/**
	 * @dataProvider data_actions
	 *
	 * @param string $hook_name Name of the action.
	 * @param array  $args      Arguments that Tutor LMS passes to the action.
	 */
	public function test_register_hooks__adds_sign_up_event_for_new_account( $hook_name, $args ) {
		$this->tutor_lms->register_hooks( $this->create_event_collector_mock( array( 'sign_up:user:12' ) ) );

		do_action( $hook_name, ...$args );

		$this->assertCount( 1, $this->added_events, "`$hook_name` for a new account should add one event." );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), "`$hook_name` for a new account should add `sign_up`." );
		$this->assertSame( 'sign_up:user:12', $this->added_events[0]->get_dedupe_key(), "The dedupe key of `sign_up` should have the ID of the user that `$hook_name` passes." );
		$this->assertSame( 20, $this->added_events[0]->get_specificity(), 'The `sign_up` of Tutor LMS should have specificity 20, so it replaces the `sign_up` of `Accounts`.' );
		$this->assertSame(
			array(
				'method'                       => 'tutor-lms',
				'googlesitekit_event_provider' => 'tutor-lms',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `tutor-lms` method and provider alone.'
		);
	}

	public function test_register_hooks__adds_no_event_for_instructor_application() {
		$this->tutor_lms->register_hooks( $this->create_event_collector_mock() );

		// A user who is signed in applies to teach, so this application creates no account.
		do_action( 'tutor_new_instructor_after', 12 );

		$this->assertSame( array(), $this->added_events, 'The instructor application of an existing user should add no event.' );
	}

	/**
	 * @dataProvider data_actions
	 *
	 * @param string $hook_name Name of the action.
	 * @param array  $args      Arguments that Tutor LMS passes to the action.
	 */
	public function test_register_hooks__throws_no_error_when_adding_event_throws( $hook_name, $args ) {
		$collector = $this->createMock( Event_Collector::class );
		$collector->method( 'has' )->willReturn( true );
		$collector->expects( $this->once() )->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->tutor_lms->register_hooks( $collector );
		$error = null;

		try {
			do_action( $hook_name, ...$args );
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, "An error while adding the event should not reach the code that fires `$hook_name`." );
	}

	public function data_actions() {
		$user     = new WP_User();
		$user->ID = 12;

		return array(
			// The second argument of the two actions of Tutor LMS 4 is the result of its check of the consent fields.
			'tutor_new_user_registered'       => array( 'tutor_new_user_registered', array( $user, array() ) ),
			'tutor_new_instructor_registered' => array( 'tutor_new_instructor_registered', array( 12, array() ) ),
			'tutor_after_student_signup'      => array( 'tutor_after_student_signup', array( 12 ) ),
			'tutor_new_instructor_after'      => array( 'tutor_new_instructor_after', array( 12 ) ),
		);
	}
}
