<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\Server_Events_ProvidersTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Context;
use Google\Site_Kit\Modules\Analytics_4\Conversion_Reporting\Conversion_Reporting_Events_Sync;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Accounts;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Comments;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Server_Events_Providers;
use Google\Site_Kit\Tests\TestCase;
use LogicException;
use WP_Post;

/**
 * @group Modules
 * @group Analytics_4
 */
class Server_Events_ProvidersTest extends TestCase {

	public function test_get_active_providers__returns_comments_and_accounts() {
		$active_providers = ( new Server_Events_Providers( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->get_active_providers();

		$this->assertSame( array( 'comments', 'accounts' ), array_keys( $active_providers ), 'The active providers should be `comments` and `accounts`.' );
		$this->assertInstanceOf( Comments::class, $active_providers['comments'], 'The `comments` provider should be a `Comments` instance.' );
		$this->assertInstanceOf( Accounts::class, $active_providers['accounts'], 'The `accounts` provider should be an `Accounts` instance.' );
	}

	public function test_get_active_providers__sends_no_event_that_conversion_reporting_detects() {
		$event_names = array();

		foreach ( ( new Server_Events_Providers( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->get_active_providers() as $provider ) {
			$event_names = array_merge( $event_names, $provider->get_event_names() );
		}

		$this->assertSame(
			array(),
			array_values( array_intersect( $event_names, Conversion_Reporting_Events_Sync::EVENT_NAMES ) ),
			'An event that Site Kit sends from the server should not be in `EVENT_NAMES`, or Site Kit would show it as a detected event.'
		);
	}

	public function test_get_active_providers__skips_inactive_provider() {
		$providers = new class( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) extends Server_Events_Providers {
			const PROVIDERS = array( 'fake' => FakeServerEventsProvider::class );
		};

		$this->assertSame( array(), $providers->get_active_providers(), 'A provider whose `is_active()` returns false should not be returned.' );
	}

	public function test_get_active_providers__throws_for_class_that_does_not_extend_provider() {
		$providers = new class( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) extends Server_Events_Providers {
			const PROVIDERS = array( 'post' => WP_Post::class );
		};

		$this->expectException( LogicException::class );

		$providers->get_active_providers();
	}

	public function test_get_active_providers__throws_for_class_that_does_not_exist() {
		$providers = new class( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) extends Server_Events_Providers {
			const PROVIDERS = array( 'missing' => 'Google\Site_Kit\Tests\Missing_Provider' );
		};

		$this->expectException( LogicException::class );

		$providers->get_active_providers();
	}

	public function test_register__adds_comment_post_and_user_register_callbacks() {
		remove_all_actions( 'comment_post' );
		remove_all_actions( 'user_register' );

		( new Server_Events_Providers( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->register( $this->createMock( Event_Collector::class ) );

		$this->assertTrue( has_action( 'comment_post' ), 'The `comments` provider should hook to `comment_post`.' );
		$this->assertTrue( has_action( 'user_register' ), 'The `accounts` provider should hook to `user_register`.' );
	}
}
