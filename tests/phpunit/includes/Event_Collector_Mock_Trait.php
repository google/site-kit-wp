<?php
/**
 * Trait Google\Site_Kit\Tests\Event_Collector_Mock_Trait
 *
 * @package   Google\Site_Kit\Tests
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

/**
 * Trait for an `Event_Collector` mock that records the events a provider adds, and whose `has()` is true for the
 * dedupe keys a test names.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
trait Event_Collector_Mock_Trait {

	/**
	 * Each event passed to `add()` of the mock, in order.
	 *
	 * @since n.e.x.t
	 * @var Event[]
	 */
	protected $added_events = array();

	/**
	 * Creates an `Event_Collector` mock that records each event passed to `add()` in `$added_events`.
	 *
	 * Its `has()` returns true for each of the given dedupe keys alone, as the real collector does for the events it
	 * stores. The real collector keeps no event in a test, which has no Analytics connection or visitor session.
	 *
	 * @since n.e.x.t
	 *
	 * @param string[] $stored_keys Optional. Dedupe keys of the events that the collector stores already. Default none.
	 * @return Event_Collector Mock of the collector.
	 */
	protected function create_event_collector_mock( array $stored_keys = array() ) {
		$collector = $this->createMock( Event_Collector::class );
		$collector->method( 'add' )->willReturnCallback(
			function ( Event $event ) {
				$this->added_events[] = $event;
			}
		);
		$collector->method( 'has' )->willReturnCallback(
			fn ( $dedupe_key ) => in_array( $dedupe_key, $stored_keys, true )
		);

		return $collector;
	}
}
