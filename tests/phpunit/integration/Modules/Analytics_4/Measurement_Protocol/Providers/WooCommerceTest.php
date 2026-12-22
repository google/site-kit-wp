<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\WooCommerceTest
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
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\WooCommerce;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;
use Throwable;

/**
 * @group Modules
 * @group Analytics_4
 */
class WooCommerceTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * WooCommerce provider instance.
	 *
	 * @var WooCommerce
	 */
	private $woocommerce;

	public function set_up() {
		parent::set_up();

		$this->woocommerce = new WooCommerce( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	public function tear_down() {
		unset( $_SERVER['HTTP_REFERER'], $_SERVER['HTTP_RANGE'], $_SERVER['HTTP_X_PLAYBACK_SESSION_ID'] );
		// The test framework resets the permalink structure only for core tests. The reset also drops the endpoint
		// that the referer test adds.
		$this->set_permalink_structure( '' );

		parent::tear_down();
	}

	/**
	 * @runInSeparateProcess
	 */
	public function test_is_active() {
		$this->assertFalse( $this->woocommerce->is_active(), 'The provider should not be active before the `WooCommerce` class exists.' );

		// Fake the existence of the `WooCommerce` class.
		class_alias( __CLASS__, 'WooCommerce' );

		$this->assertTrue( $this->woocommerce->is_active(), 'The provider should be active once the `WooCommerce` class exists.' );
	}

	public function test_get_debug_data__returns_event_names() {
		$this->assertSame( 'sign_up, product_download', $this->woocommerce->get_debug_data(), 'The debug data should list `sign_up` and `product_download`.' );
	}

	public function test_register_hooks__adds_sign_up_event_for_new_customer() {
		$this->woocommerce->register_hooks( $this->create_event_collector_mock() );

		do_action( 'woocommerce_created_customer', 12, array( 'user_login' => 'customer' ), false );

		$this->assertCount( 1, $this->added_events, 'A new customer should add one event.' );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), 'A new customer should add `sign_up`.' );
		$this->assertSame( 'sign_up:user:12', $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the customer ID.' );
		$this->assertSame( 10, $this->added_events[0]->get_specificity(), 'The `sign_up` of WooCommerce should have specificity 10, so it replaces the `sign_up` of `Accounts`.' );
		$this->assertSame(
			array(
				'method'                       => 'woocommerce',
				'googlesitekit_event_provider' => 'woocommerce',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the `woocommerce` method and provider alone.'
		);
	}

	public function test_register_hooks__adds_product_download_event_for_download() {
		$this->woocommerce->register_hooks( $this->create_event_collector_mock() );

		do_action( 'woocommerce_download_product', 'customer@example.com', 'wc_order_abc123', 34, 12, 'a1b2c3d4', 56 );

		$this->assertCount( 1, $this->added_events, 'A download should add one event.' );
		$this->assertSame( 'product_download', $this->added_events[0]->get_name(), 'A download should add `product_download`.' );
		$this->assertSame( 'product_download:download:a1b2c3d4', $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `product_download` should have the download ID, the fifth argument of the action.' );
		$this->assertSame( 0, $this->added_events[0]->get_specificity(), 'The `product_download` of WooCommerce should have the default specificity, 0.' );
		$this->assertSame(
			array(
				'method'                       => 'woocommerce',
				'googlesitekit_event_provider' => 'woocommerce',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `product_download` should have the `woocommerce` method and provider alone.'
		);
	}

	public function test_register_hooks__adds_page_of_referer_to_product_download_event() {
		$this->woocommerce->register_hooks( $this->create_event_collector_mock() );
		$this->factory()->post->create(
			array(
				'post_type'  => 'page',
				'post_title' => 'My account',
				'post_name'  => 'my-account',
			)
		);
		// `set_permalink_structure()` drops each endpoint added before it. WooCommerce adds the endpoints of the
		// My Account page, such as `downloads`, with `add_rewrite_endpoint()`.
		$this->set_permalink_structure( '/%postname%/' );
		add_rewrite_endpoint( 'downloads', EP_PAGES );
		flush_rewrite_rules();
		$_SERVER['HTTP_REFERER'] = 'http://example.org/my-account/downloads/';

		do_action( 'woocommerce_download_product', 'customer@example.com', 'wc_order_abc123', 34, 12, 'a1b2c3d4', 56 );

		$this->assertSame(
			array(
				array(
					'method'                       => 'woocommerce',
					'googlesitekit_event_provider' => 'woocommerce',
					'page_location'                => 'http://example.org/my-account/',
					'page_title'                   => 'My account',
				),
			),
			array_map( fn ( Event $event ) => $event->get_params(), $this->added_events ),
			'A download from the downloads endpoint of the My Account page should have the address and the title of that page.'
		);
	}

	public function test_register_hooks__adds_no_product_download_event_for_later_part_of_file() {
		$this->woocommerce->register_hooks( $this->create_event_collector_mock() );
		$_SERVER['HTTP_RANGE'] = 'bytes=1024-';

		do_action( 'woocommerce_download_product', 'customer@example.com', 'wc_order_abc123', 34, 12, 'a1b2c3d4', 56 );

		$this->assertSame( array(), $this->added_events, 'A request for a later part of the file should add no `product_download`.' );
	}

	public function test_register_hooks__adds_product_download_event_for_range_from_first_byte() {
		// Fails if the check for Apple's media player reads the `Range` header in place of `X-Playback-Session-Id`.
		$this->woocommerce->register_hooks( $this->create_event_collector_mock() );
		$_SERVER['HTTP_RANGE'] = 'bytes=0-';

		do_action( 'woocommerce_download_product', 'customer@example.com', 'wc_order_abc123', 34, 12, 'a1b2c3d4', 56 );

		$this->assertCount( 1, $this->added_events, 'A request from the first byte of the file, with no `X-Playback-Session-Id` header, should add one event.' );
	}

	public function test_register_hooks__adds_no_product_download_event_for_request_from_apple_media_player() {
		$this->woocommerce->register_hooks( $this->create_event_collector_mock() );
		$_SERVER['HTTP_RANGE']                 = 'bytes=0-1';
		$_SERVER['HTTP_X_PLAYBACK_SESSION_ID'] = '7413D8AD-9E39-4817-884B-9DDF16DDF58F';

		do_action( 'woocommerce_download_product', 'customer@example.com', 'wc_order_abc123', 34, 12, 'a1b2c3d4', 56 );

		$this->assertSame( array(), $this->added_events, "A request from Apple's media player, with an `X-Playback-Session-Id` header, should add no `product_download`." );
	}

	/**
	 * @dataProvider data_actions
	 *
	 * @param string $hook_name Name of the action.
	 * @param array  $args      Arguments that WooCommerce passes to the action.
	 */
	public function test_register_hooks__throws_no_error_when_adding_event_throws( $hook_name, $args ) {
		$collector = $this->createMock( Event_Collector::class );
		$collector->expects( $this->once() )->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->woocommerce->register_hooks( $collector );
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
			'woocommerce_created_customer' => array( 'woocommerce_created_customer', array( 12, array( 'user_login' => 'customer' ), false ) ),
			'woocommerce_download_product' => array( 'woocommerce_download_product', array( 'customer@example.com', 'wc_order_abc123', 34, 12, 'a1b2c3d4', 56 ) ),
		);
	}

	public function test_register_hooks__throws_no_error_for_download_with_too_few_arguments() {
		$this->woocommerce->register_hooks( $this->create_event_collector_mock() );
		$this->assertTrue( has_action( 'woocommerce_download_product' ), 'The provider should hook `woocommerce_download_product`.' );
		$error = null;

		try {
			do_action( 'woocommerce_download_product', 'customer@example.com', 'wc_order_abc123' );
		} catch ( Throwable $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'A `woocommerce_download_product` call with two arguments should not throw an error.' );
		$this->assertSame( array(), $this->added_events, 'A `woocommerce_download_product` call with two arguments should add no event.' );
	}
}
