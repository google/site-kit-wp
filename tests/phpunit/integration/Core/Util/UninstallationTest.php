<?php
/**
 * UninstallationTest
 *
 * @package   Google\Site_Kit\Tests\Core\Util
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Util;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Email_Reporting\Email_Reporting_Scheduler;
use Google\Site_Kit\Core\Authentication\Google_Proxy;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Util\Uninstallation;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Sync_Measurement_Protocol_Secret;
use Google\Site_Kit\Tests\TestCase;
use Google\Site_Kit\Tests\Fake_Site_Connection_Trait;
use Google\Site_Kit\Core\User\Email_Reporting_Settings as User_Email_Reporting_Settings;
use WP_Error;

/**
 * @group Util
 */
class UninstallationTest extends TestCase {
	use Fake_Site_Connection_Trait;

	private $google_proxy;
	private $uninstallation;
	private $issued_delete_site_request;

	public function set_up() {
		parent::set_up();

		$context              = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$this->google_proxy   = new Google_Proxy( $context );
		$this->uninstallation = new Uninstallation( $context );

		$this->issued_delete_site_request = false;
	}

	public function test_register() {
		remove_all_actions( 'googlesitekit_uninstallation' );
		$this->uninstallation->register();
		$this->assertTrue( has_action( 'googlesitekit_uninstallation' ), 'Uninstallation action should be registered.' );
	}

	public function test_scheduled_events_include_email_reporting_hooks() {
		$this->assertContains( Email_Reporting_Scheduler::ACTION_INITIATOR, Uninstallation::SCHEDULED_EVENTS, 'Initiator hook should be cleared on uninstall/reset/deactivation.' );
		$this->assertContains( Email_Reporting_Scheduler::ACTION_WORKER, Uninstallation::SCHEDULED_EVENTS, 'Worker hook should be cleared on uninstall/reset/deactivation.' );
		$this->assertContains( Email_Reporting_Scheduler::ACTION_FALLBACK, Uninstallation::SCHEDULED_EVENTS, 'Fallback hook should be cleared on uninstall/reset/deactivation.' );
		$this->assertContains( Email_Reporting_Scheduler::ACTION_MONITOR, Uninstallation::SCHEDULED_EVENTS, 'Monitor hook should be cleared on uninstall/reset/deactivation.' );
		$this->assertContains( Email_Reporting_Scheduler::ACTION_CLEANUP, Uninstallation::SCHEDULED_EVENTS, 'Cleanup hook should be cleared on uninstall/reset/deactivation.' );
	}

	public function test_scheduled_events_include_measurement_protocol_secret_sync() {
		$this->assertContains( Sync_Measurement_Protocol_Secret::CRON_ACTION, Uninstallation::SCHEDULED_EVENTS, 'The Measurement Protocol secret check should be cleared on uninstall/reset/deactivation.' );
	}

	public function test_uninstall_using_proxy() {
		remove_all_actions( 'googlesitekit_uninstallation' );
		$this->uninstallation->register();

		$this->fake_proxy_site_connection();
		add_filter( 'pre_http_request', array( $this, 'check_proxy_delete_site_url' ), 10, 3 );
		do_action( 'googlesitekit_uninstallation' );

		// Assert HTTP request to proxy was made.
		$this->assertTrue( $this->issued_delete_site_request, 'Delete site request should be issued when using proxy.' );
	}

	public function test_uninstall_not_using_proxy() {
		remove_all_actions( 'googlesitekit_uninstallation' );
		$this->uninstallation->register();

		$this->fake_site_connection();
		add_filter( 'pre_http_request', array( $this, 'check_proxy_delete_site_url' ), 10, 3 );
		do_action( 'googlesitekit_uninstallation' );

		// Assert no HTTP request was made.
		$this->assertFalse( $this->issued_delete_site_request, 'Delete site request should not be issued when not using proxy.' );
	}

	public function test_clear_scheduled_events__uninstall() {
		$this->set_scheduled_events();

		// Assert scheduled events were set.
		foreach ( Uninstallation::SCHEDULED_EVENTS as $event ) {
			$this->assertNotEmpty( wp_next_scheduled( $event ), 'Scheduled event should be set before uninstallation.' );
		}

		remove_all_actions( 'googlesitekit_uninstallation' );

		$this->uninstallation->register();

		do_action( 'googlesitekit_uninstallation' );

		// Assert scheduled events were cleared.
		foreach ( Uninstallation::SCHEDULED_EVENTS as $event ) {
			$this->assertEmpty( wp_next_scheduled( $event ), 'Scheduled event should be cleared after uninstallation.' );
		}
	}

	public function test_clear_scheduled_events__email_reporting_events_with_args() {
		$worker_timestamp = time();

		wp_schedule_single_event( time() + 50, Email_Reporting_Scheduler::ACTION_INITIATOR, array( User_Email_Reporting_Settings::FREQUENCY_WEEKLY ) );
		wp_schedule_single_event( time() + 50, Email_Reporting_Scheduler::ACTION_WORKER, array( 'batch', User_Email_Reporting_Settings::FREQUENCY_WEEKLY, $worker_timestamp ) );
		wp_schedule_single_event( time() + 50, Email_Reporting_Scheduler::ACTION_FALLBACK, array( User_Email_Reporting_Settings::FREQUENCY_WEEKLY ) );

		remove_all_actions( 'googlesitekit_uninstallation' );
		$this->uninstallation->register();
		do_action( 'googlesitekit_uninstallation' );

		$this->assertFalse( wp_next_scheduled( Email_Reporting_Scheduler::ACTION_INITIATOR, array( User_Email_Reporting_Settings::FREQUENCY_WEEKLY ) ), 'Initiator event with args should be cleared.' );
		$this->assertFalse( wp_next_scheduled( Email_Reporting_Scheduler::ACTION_WORKER, array( 'batch', User_Email_Reporting_Settings::FREQUENCY_WEEKLY, $worker_timestamp ) ), 'Worker event with args should be cleared.' );
		$this->assertFalse( wp_next_scheduled( Email_Reporting_Scheduler::ACTION_FALLBACK, array( User_Email_Reporting_Settings::FREQUENCY_WEEKLY ) ), 'Fallback event with args should be cleared.' );
	}

	public function test_clear_scheduled_events__reset() {
		$this->set_scheduled_events();

		// Assert scheduled events were set.
		foreach ( Uninstallation::SCHEDULED_EVENTS as $event ) {
			$this->assertNotEmpty( wp_next_scheduled( $event ), 'Scheduled event should be set before reset.' );
		}

		remove_all_actions( 'googlesitekit_reset' );

		$this->uninstallation->register();

		do_action( 'googlesitekit_reset' );

		// Assert scheduled events were cleared.
		foreach ( Uninstallation::SCHEDULED_EVENTS as $event ) {
			$this->assertEmpty( wp_next_scheduled( $event ), 'Scheduled event should be cleared after reset.' );
		}
	}

	public function test_clear_scheduled_events__deactivation() {
		$this->set_scheduled_events();

		// Assert scheduled events were set.
		foreach ( Uninstallation::SCHEDULED_EVENTS as $event ) {
			$this->assertNotEmpty( wp_next_scheduled( $event ), 'Scheduled event should be set before deactivation.' );
		}

		remove_all_actions( 'googlesitekit_deactivation' );

		$this->uninstallation->register();

		do_action( 'googlesitekit_deactivation' );

		// Assert scheduled events were cleared.
		foreach ( Uninstallation::SCHEDULED_EVENTS as $event ) {
			$this->assertEmpty( wp_next_scheduled( $event ), 'Scheduled event should be cleared after deactivation.' );
		}
	}

	public function check_proxy_delete_site_url( $preempt, $args, $url ) {
		if ( $this->google_proxy->url( Google_Proxy::OAUTH2_DELETE_SITE_URI ) === $url ) {
			$this->issued_delete_site_request = true;
		}
		return $preempt;
	}

	private function set_scheduled_events() {
		foreach ( Uninstallation::SCHEDULED_EVENTS as $event ) {
			wp_schedule_event( time(), 'daily', $event );
		}
	}
}
