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
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Easy_Digital_Downloads;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\LearnDash;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\LifterLMS;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\MemberPress;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Paid_Memberships_Pro;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Server_Events_Providers;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Sign_In_With_Google;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Tutor_LMS;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Ultimate_Member;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\WooCommerce;
use Google\Site_Kit\Modules\Sign_In_With_Google\Settings as Sign_In_With_Google_Settings;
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

	/**
	 * @runInSeparateProcess
	 */
	public function test_get_active_providers__returns_woocommerce_and_easy_digital_downloads_when_active() {
		// Fake WooCommerce and Easy Digital Downloads, by the class and the constant each provider checks for.
		class_alias( __CLASS__, 'WooCommerce' );
		define( 'EDD_VERSION', '3.7.3' );

		$active_providers = ( new Server_Events_Providers( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->get_active_providers();

		// PHPUnit cannot report a failed `assertSame()` from a separate process, so the slugs are compared with `===`.
		$this->assertTrue(
			array( 'comments', 'accounts', 'woocommerce', 'easy-digital-downloads' ) === array_keys( $active_providers ),
			'With WooCommerce and Easy Digital Downloads active, the active providers should be `comments`, `accounts`, `woocommerce` and `easy-digital-downloads`.'
		);
		$this->assertInstanceOf( WooCommerce::class, $active_providers['woocommerce'], 'The `woocommerce` provider should be a `WooCommerce` instance.' );
		$this->assertInstanceOf( Easy_Digital_Downloads::class, $active_providers['easy-digital-downloads'], 'The `easy-digital-downloads` provider should be an `Easy_Digital_Downloads` instance.' );
	}

	public function test_get_active_providers__returns_sign_in_with_google_with_client_id() {
		update_option( Sign_In_With_Google_Settings::OPTION, array( 'clientID' => '1234567890-abc.apps.googleusercontent.com' ) );

		$active_providers = ( new Server_Events_Providers( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->get_active_providers();

		$this->assertSame(
			array( 'comments', 'accounts', 'sign-in-with-google' ),
			array_keys( $active_providers ),
			'With a client ID for Sign in with Google, the active providers should be `comments`, `accounts`, and `sign-in-with-google`.'
		);
		$this->assertInstanceOf( Sign_In_With_Google::class, $active_providers['sign-in-with-google'], 'The `sign-in-with-google` provider should be a `Sign_In_With_Google` instance.' );
	}

	/**
	 * @runInSeparateProcess
	 */
	public function test_get_active_providers__returns_lms_and_membership_providers_when_active() {
		// Fake each plugin by the constant its provider checks for.
		define( 'UM_VERSION', '2.14.3' );
		define( 'PMPRO_VERSION', '3.9.4' );
		define( 'TUTOR_VERSION', '4.2.4' );
		define( 'LEARNDASH_VERSION', '4.25.0' );
		define( 'MEPR_VERSION', '1.12.0' );
		define( 'LLMS_VERSION', '11.1.5' );

		$active_providers = ( new Server_Events_Providers( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->get_active_providers();

		// PHPUnit cannot report a failed `assertSame()` from a separate process, so the providers are compared with `===`.
		$this->assertTrue(
			array(
				'comments'             => Comments::class,
				'accounts'             => Accounts::class,
				'ultimate-member'      => Ultimate_Member::class,
				'paid-memberships-pro' => Paid_Memberships_Pro::class,
				'tutor-lms'            => Tutor_LMS::class,
				'learndash'            => LearnDash::class,
				'memberpress'          => MemberPress::class,
				'lifterlms'            => LifterLMS::class,
			) === array_map( 'get_class', $active_providers ),
			'With the six plugins active, the active providers should be `comments`, `accounts` and the provider of each plugin, in that order.'
		);
	}

	public function test_providers__send_no_event_that_conversion_reporting_detects() {
		$event_names = array();

		foreach ( Server_Events_Providers::PROVIDERS as $provider_class ) {
			$event_names = array_merge( $event_names, ( new $provider_class( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->get_event_names() );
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
