<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\Easy_Digital_DownloadsTest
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
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Easy_Digital_Downloads;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;
use Throwable;

/**
 * @group Modules
 * @group Analytics_4
 */
class Easy_Digital_DownloadsTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * Easy Digital Downloads provider instance.
	 *
	 * @var Easy_Digital_Downloads
	 */
	private $edd;

	public function set_up() {
		parent::set_up();

		$this->edd = new Easy_Digital_Downloads( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	public function tear_down() {
		unset( $_SERVER['HTTP_REFERER'], $_SERVER['HTTP_RANGE'], $_SERVER['HTTP_X_PLAYBACK_SESSION_ID'] );

		parent::tear_down();
	}

	/**
	 * @runInSeparateProcess
	 */
	public function test_is_active() {
		$this->assertFalse( $this->edd->is_active(), 'The provider should not be active before `EDD_VERSION` is defined.' );

		// Fake the constant that Easy Digital Downloads defines as it loads.
		define( 'EDD_VERSION', '3.7.3' );

		$this->assertTrue( $this->edd->is_active(), 'The provider should be active once `EDD_VERSION` is defined.' );
	}

	public function test_register_hooks__adds_sign_up_event_for_new_customer() {
		$this->edd->register_hooks( $this->create_event_collector_mock() );

		do_action( 'edd_insert_user', 12, array( 'user_login' => 'customer' ) );

		$this->assertCount( 1, $this->added_events, 'A new customer should add one event.' );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), 'A new customer should add `sign_up`.' );
		$this->assertSame( 'sign_up:user:12', $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the user ID.' );
		$this->assertSame( 10, $this->added_events[0]->get_specificity(), 'The `sign_up` of Easy Digital Downloads should have specificity 10, so it replaces the `sign_up` of `Accounts`.' );
		$this->assertSame(
			array(
				'method'                       => 'easy-digital-downloads',
				'googlesitekit_event_provider' => 'easy-digital-downloads',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `easy-digital-downloads` method and provider alone.'
		);
	}

	/**
	 * @dataProvider data_user_ids_that_are_not_numbers
	 *
	 * @param mixed $user_id Value that `edd_insert_user` passes in place of a user ID.
	 */
	public function test_register_hooks__adds_no_sign_up_event_for_user_id_that_is_not_a_number( $user_id ) {
		$this->edd->register_hooks( $this->create_event_collector_mock() );

		do_action( 'edd_insert_user', $user_id );

		$this->assertSame( array(), $this->added_events, 'A user ID that is not a number should add no `sign_up`.' );
	}

	public function data_user_ids_that_are_not_numbers() {
		return array(
			// Easy Digital Downloads before 3.7.2 passes the query args of any `?edd_action=insert_user` request.
			'query args' => array( array( 'edd_action' => 'insert_user' ) ),
			// PHPUnit turns the "Array to string conversion" warning of the query args into an error, which
			// `run_safely()` catches, so only this case fails without the check.
			'text'       => array( 'insert_user' ),
		);
	}

	public function test_register_hooks__adds_product_download_event_for_download() {
		$this->edd->register_hooks( $this->create_event_collector_mock() );

		do_action( 'edd_process_download_headers', 'http://example.org/wp-content/uploads/edd/guide.pdf', '34', 'customer@example.com', 56 );

		$this->assertCount( 1, $this->added_events, 'A download should add one event.' );
		$this->assertSame( 'product_download', $this->added_events[0]->get_name(), 'A download should add `product_download`.' );
		$this->assertSame( 'product_download:download:34', $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `product_download` should have the download ID, the second argument of the action.' );
		$this->assertSame( 0, $this->added_events[0]->get_specificity(), 'The `product_download` of Easy Digital Downloads should have the default specificity, 0.' );
		$this->assertSame(
			array(
				'method'                       => 'easy-digital-downloads',
				'googlesitekit_event_provider' => 'easy-digital-downloads',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `product_download` should have the `easy-digital-downloads` method and provider alone.'
		);
	}

	public function test_register_hooks__adds_page_of_referer_to_product_download_event() {
		$this->edd->register_hooks( $this->create_event_collector_mock() );
		$page_id                 = $this->factory()->post->create(
			array(
				'post_type'  => 'page',
				'post_title' => 'Purchase Confirmation',
			)
		);
		$_SERVER['HTTP_REFERER'] = "http://example.org/?page_id=$page_id&payment_key=abc123";

		do_action( 'edd_process_download_headers', 'http://example.org/wp-content/uploads/edd/guide.pdf', '34', 'customer@example.com', 56 );

		$this->assertSame(
			array(
				array(
					'method'                       => 'easy-digital-downloads',
					'googlesitekit_event_provider' => 'easy-digital-downloads',
					'page_location'                => "http://example.org/?page_id=$page_id",
					'page_title'                   => 'Purchase Confirmation',
				),
			),
			array_map( fn ( Event $event ) => $event->get_params(), $this->added_events ),
			'With plain permalinks, a download from the purchase confirmation page should have the permalink and the title of that page, with no `payment_key`.'
		);
	}

	public function test_register_hooks__adds_no_product_download_event_for_later_part_of_file() {
		$this->edd->register_hooks( $this->create_event_collector_mock() );
		$_SERVER['HTTP_RANGE'] = 'bytes=1024-';

		do_action( 'edd_process_download_headers', 'http://example.org/wp-content/uploads/edd/guide.pdf', '34', 'customer@example.com', 56 );

		$this->assertSame( array(), $this->added_events, 'A request for a later part of the file should add no `product_download`.' );
	}

	public function test_register_hooks__adds_no_product_download_event_for_request_from_apple_media_player() {
		$this->edd->register_hooks( $this->create_event_collector_mock() );
		$_SERVER['HTTP_RANGE']                 = 'bytes=0-1';
		$_SERVER['HTTP_X_PLAYBACK_SESSION_ID'] = '7413D8AD-9E39-4817-884B-9DDF16DDF58F';

		do_action( 'edd_process_download_headers', 'http://example.org/wp-content/uploads/edd/lesson.mp4', '34', 'customer@example.com', 56 );

		$this->assertSame( array(), $this->added_events, "A request from Apple's media player, with an `X-Playback-Session-Id` header, should add no `product_download`." );
	}

	/**
	 * @dataProvider data_actions
	 *
	 * @param string $hook_name Name of the action.
	 * @param array  $args      Arguments that Easy Digital Downloads passes to the action.
	 */
	public function test_register_hooks__throws_no_error_when_adding_event_throws( $hook_name, $args ) {
		$collector = $this->createMock( Event_Collector::class );
		$collector->expects( $this->once() )->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->edd->register_hooks( $collector );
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
			'edd_insert_user'              => array( 'edd_insert_user', array( 12, array( 'user_login' => 'customer' ) ) ),
			'edd_process_download_headers' => array( 'edd_process_download_headers', array( 'http://example.org/wp-content/uploads/edd/guide.pdf', '34', 'customer@example.com', 56 ) ),
		);
	}

	public function test_register_hooks__throws_no_error_for_download_with_too_few_arguments() {
		$this->edd->register_hooks( $this->create_event_collector_mock() );
		$this->assertTrue( has_action( 'edd_process_download_headers' ), 'The provider should hook `edd_process_download_headers`.' );
		$error = null;

		try {
			do_action( 'edd_process_download_headers' );
		} catch ( Throwable $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'An `edd_process_download_headers` call with no argument should not throw an error.' );
		$this->assertSame( array(), $this->added_events, 'An `edd_process_download_headers` call with no argument should add no event.' );
	}
}
