<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Sync_Measurement_Protocol_Secret
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol;

use Google\Site_Kit\Core\Conversion_Tracking\Conversion_Tracking_Settings;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Modules\Analytics_4;

/**
 * Class that checks the Measurement Protocol secret once a day, as the Analytics module owner.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Sync_Measurement_Protocol_Secret {

	/**
	 * Cron action of the daily check.
	 *
	 * @since n.e.x.t
	 */
	const CRON_ACTION = 'googlesitekit_cron_sync_measurement_protocol_secret';

	/**
	 * Analytics_4 instance.
	 *
	 * @since n.e.x.t
	 * @var Analytics_4
	 */
	private $analytics_4;

	/**
	 * User_Options instance.
	 *
	 * @since n.e.x.t
	 * @var User_Options
	 */
	private $user_options;

	/**
	 * Conversion_Tracking_Settings instance.
	 *
	 * @since n.e.x.t
	 * @var Conversion_Tracking_Settings
	 */
	private $conversion_tracking_settings;

	/**
	 * Measurement_Protocol_Secret instance.
	 *
	 * @since n.e.x.t
	 * @var Measurement_Protocol_Secret
	 */
	private $measurement_protocol_secret;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param Analytics_4                  $analytics_4                  Analytics 4 instance.
	 * @param User_Options                 $user_options                 User_Options instance.
	 * @param Conversion_Tracking_Settings $conversion_tracking_settings Conversion_Tracking_Settings instance.
	 * @param Measurement_Protocol_Secret  $measurement_protocol_secret  Measurement_Protocol_Secret instance.
	 */
	public function __construct(
		Analytics_4 $analytics_4,
		User_Options $user_options,
		Conversion_Tracking_Settings $conversion_tracking_settings,
		Measurement_Protocol_Secret $measurement_protocol_secret
	) {
		$this->analytics_4                  = $analytics_4;
		$this->user_options                 = $user_options;
		$this->conversion_tracking_settings = $conversion_tracking_settings;
		$this->measurement_protocol_secret  = $measurement_protocol_secret;
	}

	/**
	 * Registers functionality through WordPress hooks.
	 *
	 * @since n.e.x.t
	 */
	public function register() {
		add_action(
			self::CRON_ACTION,
			function () {
				$this->synchronize();
			}
		);
	}

	/**
	 * Schedules the check to run now, when it can run and no run is scheduled.
	 *
	 * @since n.e.x.t
	 */
	public function maybe_schedule() {
		if ( $this->can_sync() && ! wp_next_scheduled( self::CRON_ACTION ) ) {
			wp_schedule_single_event( time(), self::CRON_ACTION );
		}
	}

	/**
	 * Clears the scheduled check, and schedules one to run now when the check can run.
	 *
	 * @since n.e.x.t
	 */
	public function reschedule() {
		wp_clear_scheduled_hook( self::CRON_ACTION );
		$this->maybe_schedule();
	}

	/**
	 * Checks whether Analytics is connected and conversion tracking is on.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if the check can run, otherwise false.
	 */
	protected function can_sync() {
		return $this->analytics_4->is_connected() && $this->conversion_tracking_settings->is_conversion_tracking_enabled();
	}

	/**
	 * Cron callback that checks the stored secret as the Analytics module owner, or reuses the "Site Kit by Google" secret when none is stored.
	 *
	 * @since n.e.x.t
	 */
	protected function synchronize() {
		if ( ! $this->can_sync() ) {
			return;
		}

		// Scheduled before the check, so a check that throws still leaves the next day's run.
		wp_schedule_single_event( time() + DAY_IN_SECONDS, self::CRON_ACTION );

		$owner_id     = $this->analytics_4->get_owner_id();
		$restore_user = $this->user_options->switch_user( $owner_id );

		try {
			if ( user_can( $owner_id, Permissions::VIEW_AUTHENTICATED_DASHBOARD ) ) {
				// The stored secret decides the request, because a save of the settings page can leave the `measurementProtocolSecretID` setting out of date.
				if ( empty( $this->measurement_protocol_secret->get_api_secret() ) ) {
					$this->measurement_protocol_secret->adopt();
				} else {
					$this->measurement_protocol_secret->refresh();
				}
			}
		} finally {
			$restore_user();
		}
	}
}
