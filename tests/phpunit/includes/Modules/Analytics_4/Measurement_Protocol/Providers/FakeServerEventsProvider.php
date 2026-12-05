<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\FakeServerEventsProvider
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Server_Events_Provider;

/**
 * Provider that is never active, because it keeps the base class's `is_active()`.
 *
 * Its public methods call the protected `get_referer_params()` and `run_safely()` of the base class.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class FakeServerEventsProvider extends Server_Events_Provider {

	/**
	 * Gets the names of the events that the provider sends.
	 *
	 * @since n.e.x.t
	 *
	 * @return array List of event names.
	 */
	public function get_event_names() {
		return array( 'fake_event' );
	}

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
	 * Gets the params of `Server_Events_Provider::get_referer_params()`.
	 *
	 * @since n.e.x.t
	 *
	 * @return array Params of the page the referer names.
	 */
	public function call_get_referer_params() {
		return $this->get_referer_params();
	}

	/**
	 * Runs a callback through `Server_Events_Provider::run_safely()`.
	 *
	 * @since n.e.x.t
	 *
	 * @param callable $callback Callback to run.
	 */
	public function call_run_safely( callable $callback ) {
		$this->run_safely( $callback );
	}
}
