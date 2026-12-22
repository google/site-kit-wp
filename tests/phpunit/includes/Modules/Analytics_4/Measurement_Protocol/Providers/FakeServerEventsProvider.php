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
 * Its public methods call the protected `get_event_params()`, `get_referer_params()`, `is_request_for_later_part()` and
 * `run_safely()` of the base class.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class FakeServerEventsProvider extends Server_Events_Provider {

	/**
	 * Provider slug.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = 'fake';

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
	 * Gets the params of `Server_Events_Provider::get_event_params()`.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $method Value of the `method` param.
	 * @return array Params of an event that has a `method`.
	 */
	public function call_get_event_params( $method ) {
		return $this->get_event_params( $method );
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
	 * Gets the result of `Server_Events_Provider::is_request_for_later_part()`.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if the request asks for a part of a file that does not start at its first byte, otherwise false.
	 */
	public function call_is_request_for_later_part() {
		return $this->is_request_for_later_part();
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
