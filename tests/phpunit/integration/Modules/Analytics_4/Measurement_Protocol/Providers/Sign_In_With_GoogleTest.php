<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\Sign_In_With_GoogleTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers;

use Exception;
use Google\Site_Kit\Context;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Sign_In_With_Google;
use Google\Site_Kit\Modules\Sign_In_With_Google\Settings as Sign_In_With_Google_Settings;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 * @group Analytics_4
 */
class Sign_In_With_GoogleTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * Sign in with Google provider instance.
	 *
	 * @var Sign_In_With_Google
	 */
	private $sign_in_with_google;

	public function set_up() {
		parent::set_up();

		$this->sign_in_with_google = new Sign_In_With_Google( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	public function tear_down() {
		unset( $_SERVER['HTTP_REFERER'] );

		parent::tear_down();
	}

	public function test_is_active() {
		$this->assertFalse( $this->sign_in_with_google->is_active(), 'The provider should not be active without a client ID.' );

		update_option( Sign_In_With_Google_Settings::OPTION, array( 'clientID' => '1234567890.googleusercontent.com' ) );

		$this->assertTrue( $this->sign_in_with_google->is_active(), 'The provider should be active with a client ID.' );
	}

	public function test_get_debug_data__returns_event_names() {
		$this->assertSame( 'sign_up', $this->sign_in_with_google->get_debug_data(), 'The debug data should list `sign_up`.' );
	}

	public function test_register_hooks__adds_sign_up_event_for_new_account() {
		$this->sign_in_with_google->register_hooks( $this->create_event_collector_mock() );

		// Every registration form fires `user_register`, so this fails if the provider adds an event on that action too.
		$user_id = $this->factory()->user->create();
		$this->assertSame( array(), $this->added_events, 'An account that a registration form creates should add no event.' );

		do_action( 'googlesitekit_sign_in_with_google_user_created', $user_id );

		$this->assertCount( 1, $this->added_events, 'A new account should add one event.' );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), 'A new account should add `sign_up`.' );
		$this->assertSame( "sign_up:user:$user_id", $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the user ID.' );
		$this->assertSame( 10, $this->added_events[0]->get_specificity(), 'The `sign_up` of Sign in with Google should have specificity 10, so it replaces the `sign_up` of `Accounts`.' );
		$this->assertSame(
			array(
				'method'                       => 'google',
				'googlesitekit_event_provider' => 'sign-in-with-google',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `google` method and the `sign-in-with-google` provider alone.'
		);
	}

	public function test_register_hooks__adds_page_of_referer_to_sign_up_event() {
		$this->sign_in_with_google->register_hooks( $this->create_event_collector_mock() );
		$page_id                 = $this->factory()->post->create(
			array(
				'post_type'  => 'page',
				'post_title' => 'My account',
			)
		);
		$_SERVER['HTTP_REFERER'] = "http://example.org/?page_id=$page_id&utm_source=newsletter";

		do_action( 'googlesitekit_sign_in_with_google_user_created', 12 );

		$this->assertSame(
			array(
				array(
					'method'                       => 'google',
					'googlesitekit_event_provider' => 'sign-in-with-google',
					'page_location'                => "http://example.org/?page_id=$page_id",
					'page_title'                   => 'My account',
				),
			),
			array_map( fn ( Event $event ) => $event->get_params(), $this->added_events ),
			'A sign-up from the My Account page should have the permalink and the title of that page.'
		);
	}

	public function test_register_hooks__throws_no_error_when_adding_event_throws() {
		$collector = $this->createMock( Event_Collector::class );
		$collector->expects( $this->once() )->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->sign_in_with_google->register_hooks( $collector );
		$error = null;

		try {
			do_action( 'googlesitekit_sign_in_with_google_user_created', 12 );
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'An error while adding the event should not reach the code that fires the action.' );
	}

	public function test_register_hooks__adds_no_event_for_user_created_action_with_no_user_id() {
		$this->sign_in_with_google->register_hooks( $this->create_event_collector_mock() );

		// `do_action()` passes `''` in place of no argument.
		do_action( 'googlesitekit_sign_in_with_google_user_created' );
		do_action( 'googlesitekit_sign_in_with_google_user_created', 0 );
		do_action( 'googlesitekit_sign_in_with_google_user_created', array( 'email' => 'visitor@example.com' ) );

		$this->assertSame( array(), $this->added_events, 'A `googlesitekit_sign_in_with_google_user_created` call with no user ID should add no event.' );
	}
}
