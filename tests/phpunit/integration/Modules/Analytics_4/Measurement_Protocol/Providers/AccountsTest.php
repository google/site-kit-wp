<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\AccountsTest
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
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Accounts;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;
use Throwable;

/**
 * @group Modules
 * @group Analytics_4
 */
class AccountsTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * Accounts provider instance.
	 *
	 * @var Accounts
	 */
	private $accounts;

	public function set_up() {
		parent::set_up();

		$this->accounts = new Accounts( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	public function tear_down() {
		unset( $_SERVER['HTTP_REFERER'] );

		parent::tear_down();
	}

	public function test_register_hooks__adds_sign_up_event_for_new_account() {
		$this->accounts->register_hooks( $this->create_event_collector_mock() );

		$user_id = wp_insert_user(
			array(
				'user_login' => 'visitor',
				'user_pass'  => 'password',
			)
		);

		$this->assertCount( 1, $this->added_events, 'A new account should add one event.' );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), 'A new account should add `sign_up`.' );
		$this->assertSame( "sign_up:user:$user_id", $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the user ID.' );
		$this->assertSame( 0, $this->added_events[0]->get_specificity(), 'The `sign_up` of the `accounts` provider should have specificity 0, so a plugin provider can replace it.' );
		$this->assertSame(
			array(
				'method'                       => 'wordpress',
				'googlesitekit_event_provider' => 'accounts',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `wordpress` method and the `accounts` provider alone.'
		);
	}

	public function test_register_hooks__adds_page_of_referer_to_sign_up_event() {
		$this->accounts->register_hooks( $this->create_event_collector_mock() );
		$post_id = $this->factory()->post->create( array( 'post_title' => 'Travel tips' ) );
		// Fails if the provider looks the post up from the address without its query string,
		// which with plain permalinks names the static front page.
		update_option( 'show_on_front', 'page' );
		update_option( 'page_on_front', $this->factory()->post->create( array( 'post_type' => 'page' ) ) );
		$_SERVER['HTTP_REFERER'] = "http://example.org/?p=$post_id&utm_source=newsletter";

		$this->factory()->user->create();

		$this->assertCount( 1, $this->added_events, 'A new account should add one event.' );
		$this->assertSame(
			array(
				'method'                       => 'wordpress',
				'googlesitekit_event_provider' => 'accounts',
				'page_location'                => "http://example.org/?p=$post_id",
				'page_title'                   => 'Travel tips',
			),
			$this->added_events[0]->get_params(),
			'`sign_up` should have the permalink and the title of the post that `?p=` names, not of the front page.'
		);
	}

	public function test_register_hooks__adds_sign_up_event_without_title_for_referer_to_post_that_does_not_exist() {
		$this->accounts->register_hooks( $this->create_event_collector_mock() );
		// Fails if the provider calls `get_post_status()` with no post, which then reads this global post.
		$GLOBALS['post']         = $this->factory()->post->create_and_get();
		$_SERVER['HTTP_REFERER'] = 'http://example.org/?p=999999';

		$this->factory()->user->create();

		$this->assertSame(
			array(
				array(
					'method'                       => 'wordpress',
					'googlesitekit_event_provider' => 'accounts',
					'page_location'                => 'http://example.org/',
				),
			),
			array_map( fn ( Event $event ) => $event->get_params(), $this->added_events ),
			'A referer whose `?p=` names no post should still add `sign_up`, with the address and no title.'
		);
	}

	public function test_register_hooks__throws_no_error_when_adding_event_throws() {
		$collector = $this->createMock( Event_Collector::class );
		$collector->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->accounts->register_hooks( $collector );
		$error = null;

		try {
			$this->factory()->user->create();
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'An error while adding the event should not reach `wp_insert_user()`.' );
	}

	public function test_register_hooks__adds_no_event_and_throws_no_error_for_user_register_with_no_arguments() {
		// WordPress 6.0 and later add `wp_maybe_update_user_counts()` to `user_register`, which
		// `has_action()` would find with no provider added.
		remove_all_actions( 'user_register' );
		$this->accounts->register_hooks( $this->create_event_collector_mock() );
		$this->assertTrue( has_action( 'user_register' ), 'The provider should add a callback to `user_register`.' );
		$error = null;

		try {
			// Fails if the provider reads the argument of `user_register` outside `run_safely()`.
			// `do_action()` would pass `''` in place of no argument.
			do_action_ref_array( 'user_register', array() );
		} catch ( Throwable $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'A `user_register` call with no arguments should not throw an error.' );
		$this->assertSame( array(), $this->added_events, 'A `user_register` call with no arguments should add no event.' );
	}

	public function test_register_hooks__adds_no_event_for_user_register_with_no_user_id() {
		// The callbacks WordPress adds to `user_register` would get these values too.
		remove_all_actions( 'user_register' );
		$this->accounts->register_hooks( $this->create_event_collector_mock() );

		// `do_action()` passes `''` in place of no argument.
		do_action( 'user_register' );
		do_action( 'user_register', 0 );
		do_action( 'user_register', array( 'user_login' => 'visitor' ) );

		$this->assertSame( array(), $this->added_events, 'A `user_register` call with no user ID should add no event.' );
	}

	public function test_get_debug_data__returns_event_names() {
		$this->assertSame( 'sign_up', $this->accounts->get_debug_data(), 'The debug data should list `sign_up`.' );
	}
}
