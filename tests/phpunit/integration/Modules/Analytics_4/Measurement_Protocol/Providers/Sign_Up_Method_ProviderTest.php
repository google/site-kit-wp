<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\Sign_Up_Method_ProviderTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Context;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Sign_Up_Method_Provider;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 * @group Analytics_4
 */
class Sign_Up_Method_ProviderTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * Provider instance, of a subclass whose slug is `fake-sign-up`.
	 *
	 * @var Sign_Up_Method_Provider
	 */
	private $provider;

	public function set_up() {
		parent::set_up();

		$this->provider = new class( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) ) extends Sign_Up_Method_Provider {
			/**
			 * Provider slug.
			 *
			 * @since n.e.x.t
			 */
			const SLUG = 'fake-sign-up';

			/**
			 * Registers no hooks.
			 *
			 * @since n.e.x.t
			 *
			 * @param Event_Collector $collector Collector of the request's server-side events.
			 */
			public function register_hooks( Event_Collector $collector ) {
			}

			/**
			 * Runs `Sign_Up_Method_Provider::upgrade_sign_up()`.
			 *
			 * @since n.e.x.t
			 *
			 * @param Event_Collector $collector Collector of the request's server-side events.
			 * @param mixed           $user_id   User ID of the new account.
			 */
			public function call_upgrade_sign_up( Event_Collector $collector, $user_id ) {
				$this->upgrade_sign_up( $collector, $user_id );
			}
		};
	}

	public function tear_down() {
		unset( $_SERVER['HTTP_REFERER'] );

		parent::tear_down();
	}

	public function test_get_debug_data__returns_event_names() {
		$this->assertSame( 'sign_up', $this->provider->get_debug_data(), 'The debug data should list `sign_up`.' );
	}

	public function test_upgrade_sign_up__adds_sign_up_event_with_slug_as_method() {
		$this->provider->call_upgrade_sign_up( $this->create_event_collector_mock( array( 'sign_up:user:12' ) ), 12 );

		$this->assertCount( 1, $this->added_events, 'A user whose `sign_up` the collector stores should add one event.' );
		$this->assertSame( 'sign_up', $this->added_events[0]->get_name(), 'A user whose `sign_up` the collector stores should add `sign_up`.' );
		$this->assertSame( 'sign_up:user:12', $this->added_events[0]->get_dedupe_key(), 'The dedupe key of `sign_up` should have the user ID, as the key of the `sign_up` of `Accounts` does.' );
		$this->assertSame( 20, $this->added_events[0]->get_specificity(), 'The `sign_up` should have specificity 20, so it replaces the `sign_up` of `Accounts`, `Ecommerce_Provider` and `Sign_In_With_Google`.' );
		$this->assertSame(
			array(
				'method'                       => 'fake-sign-up',
				'googlesitekit_event_provider' => 'fake-sign-up',
			),
			$this->added_events[0]->get_params(),
			'With no referer, `sign_up` should have the provider slug as its method and provider alone.'
		);
	}

	public function test_upgrade_sign_up__adds_page_of_referer() {
		$page_id                 = $this->factory()->post->create(
			array(
				'post_type'  => 'page',
				'post_title' => 'Register',
			)
		);
		$_SERVER['HTTP_REFERER'] = "http://example.org/?page_id=$page_id&utm_source=newsletter";

		$this->provider->call_upgrade_sign_up( $this->create_event_collector_mock( array( 'sign_up:user:12' ) ), 12 );

		$this->assertSame(
			array(
				array(
					'method'                       => 'fake-sign-up',
					'googlesitekit_event_provider' => 'fake-sign-up',
					'page_location'                => "http://example.org/?page_id=$page_id",
					'page_title'                   => 'Register',
				),
			),
			array_map( fn ( Event $event ) => $event->get_params(), $this->added_events ),
			'A sign-up from the Register page should have the permalink and the title of that page.'
		);
	}

	public function test_upgrade_sign_up__adds_no_event_without_sign_up_of_user() {
		$this->provider->call_upgrade_sign_up( $this->create_event_collector_mock(), 12 );

		$this->assertSame( array(), $this->added_events, 'A user whose `sign_up` the collector does not store should add no event.' );
	}
}
