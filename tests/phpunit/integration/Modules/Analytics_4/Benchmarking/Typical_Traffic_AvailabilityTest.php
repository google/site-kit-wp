<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Benchmarking\Typical_Traffic_AvailabilityTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Benchmarking
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Benchmarking;

use DateTimeImmutable;
use DateTimeZone;
use Google\Site_Kit\Modules\Analytics_4\Benchmarking\Period_Baseline;
use Google\Site_Kit\Modules\Analytics_4\Benchmarking\Typical_Traffic_Availability;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Analytics_4
 */
class Typical_Traffic_AvailabilityTest extends TestCase {

	/**
	 * The service's availability fixtures, copied unchanged from
	 * `internal/ai/testdata/typical_traffic_availability.json` in the service.
	 */
	const FIXTURES_PATH = __DIR__ . '/fixtures/typical-traffic-availability.json';

	/**
	 * The number of cases the service's availability fixtures have.
	 */
	const FIXTURE_CASE_COUNT = 30;

	public function test_data_availability_fixtures__provides_every_case() {
		$this->assertCount(
			self::FIXTURE_CASE_COUNT,
			$this->data_availability_fixtures(),
			'The data provider should provide every case of the service\'s availability fixtures.'
		);
	}

	/**
	 * @dataProvider data_availability_fixtures
	 *
	 * @param array $fixture_case The case: the range's length, the days of history up to its end date, the end date, and the expected availability.
	 */
	public function test_get__matches_the_availability_fixture( array $fixture_case ) {
		// The fixture leaves out a date the site has no history for. The
		// service's rules have no longest period and no low traffic state, no
		// fixture's period is longer than 364 days, and every fixture's site
		// has over 100 visits a day.
		$expected = array_merge(
			array(
				'band_available_from'        => null,
				'key_factors_available_from' => null,
				'range_too_long'             => false,
				'low_traffic'                => false,
			),
			$fixture_case['expected']
		);

		$availability = Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_daily_rows( $fixture_case['end_date'], $fixture_case['history_days'] ) ),
			$fixture_case['end_date'],
			$fixture_case['range_days']
		);

		ksort( $expected );
		ksort( $availability );

		$this->assertSame( $expected, $availability, 'The availability should match the fixture of the service.' );
	}

	public function data_availability_fixtures() {
		$cases = array();

		foreach ( json_decode( file_get_contents( self::FIXTURES_PATH ), true ) as $fixture_case ) {
			$cases[ "{$fixture_case['range_days']} days, {$fixture_case['history_days']} of history" ] = array( $fixture_case );
		}

		return $cases;
	}

	public function test_get__waits_for_the_band_and_the_previous_period_of_a_28_day_period() {
		$availability = fn( $history_days ) => Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_daily_rows( '2026-09-15', $history_days ) ),
			'2026-09-15',
			28
		);

		$this->assertFalse( $availability( 55 )['key_factors_available'], 'A 28-day period should have no key factors while a day of the previous period is before the history.' );
		$this->assertFalse( $availability( 55 )['insight_request_allowed'], 'A 28-day period should get no insight request without its key factors.' );
		$this->assertTrue( $availability( 56 )['insight_request_allowed'], 'A 28-day period should get an insight request once the previous period is in the history.' );
		$this->assertFalse( $availability( 82 )['performance_insight_available'], 'A 28-day period should show no analysis without its band.' );
		$this->assertTrue( $availability( 83 )['band_available'], 'A 28-day period should have a band from 83 days of history.' );
		$this->assertTrue( $availability( 83 )['performance_insight_available'], 'A 28-day period should show the analysis with its band and its request.' );
		$this->assertSame( '2026-09-15', $availability( 83 )['band_available_from'], 'With 83 days of history, the band should be available from the end date.' );
	}

	public function test_get__has_the_band_of_a_90_day_period_before_its_key_factors() {
		$availability = Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_daily_rows( '2026-09-15', 145 ) ),
			'2026-09-15',
			90
		);

		$this->assertTrue( $availability['band_available'], 'A 90-day period should have its band from 145 days of history.' );
		$this->assertFalse( $availability['key_factors_available'], 'A 90-day period should have no key factors before 180 days of history.' );
		$this->assertFalse( $availability['insight_request_allowed'], 'A 90-day period should get no insight request before its key factors.' );
		$this->assertFalse( $availability['performance_insight_available'], 'A 90-day period should show no analysis without its insight request, band or not.' );
		$this->assertSame( '2026-10-20', $availability['key_factors_available_from'], 'The key factors should be available five weeks later, once the history holds 180 days.' );
	}

	/**
	 * @dataProvider data_period_lengths_around_the_longest_insight_period
	 *
	 * @param int  $period_days    The period's length in days.
	 * @param bool $range_too_long Whether the period is too long for the insight.
	 */
	public function test_get__requests_no_insight_for_a_period_longer_than_364_days( $period_days, $range_too_long ) {
		// History for the band and the key factor cards of the longest period.
		$availability = Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_daily_rows( '2026-09-15', 2 * 365 ) ),
			'2026-09-15',
			$period_days
		);

		$this->assertTrue( $availability['band_available'], "A $period_days-day period should have its band." );
		$this->assertTrue( $availability['key_factors_available'], "A $period_days-day period should have its key factors." );
		$this->assertSame( $range_too_long, $availability['range_too_long'], "A $period_days-day period should be too long for the insight only above 364 days." );
		$this->assertSame( ! $range_too_long, $availability['insight_request_allowed'], "A $period_days-day period should get an insight request only up to 364 days." );
		$this->assertSame( ! $range_too_long, $availability['performance_insight_available'], "A $period_days-day period should show the analysis only up to 364 days." );
	}

	public function data_period_lengths_around_the_longest_insight_period() {
		return array(
			'364 days' => array( 364, false ),
			'365 days' => array( 365, true ),
		);
	}

	public function test_get__counts_the_history_from_the_first_day_with_visits() {
		$daily_rows = array_merge(
			array_map(
				fn( $row ) => array_merge( $row, array( 'visits' => 0 ) ),
				$this->get_daily_rows( '2026-07-21', 30 )
			),
			$this->get_daily_rows( '2026-09-15', 56 )
		);

		$availability = Typical_Traffic_Availability::get( Period_Baseline::from_daily_series( $daily_rows ), '2026-09-15', 28 );

		$this->assertTrue( $availability['key_factors_available'], 'The 56 days with visits should give a 28-day period its key factors.' );
		$this->assertSame( '2026-09-15', $availability['key_factors_available_from'], 'The history should count from the first day with visits.' );
	}

	public function test_get__has_no_dates_without_history() {
		$availability = Typical_Traffic_Availability::get( new Period_Baseline( array() ), '2026-09-15', 28 );

		$this->assertNull( $availability['band_available_from'], 'A site without history should have no date for the band.' );
		$this->assertNull( $availability['key_factors_available_from'], 'A site without history should have no date for the key factors.' );
		$this->assertFalse( $availability['band_available'], 'A site without history should have no band.' );
		$this->assertFalse( $availability['insight_request_allowed'], 'A site without history should get no insight request.' );
		$this->assertFalse( $availability['low_traffic'], 'A site without history should have no traffic to call low, so its parts say they wait for history.' );
	}

	/**
	 * @dataProvider data_period_lengths
	 *
	 * @param int $period_days The period's length in days.
	 */
	public function test_get__has_low_traffic_under_3_visits_on_every_day_of_the_period_and_the_period_before_it( $period_days ) {
		// A year of 100 visits a day, then 0, 1 or 2 visits on each day of the
		// period before the period and of the period.
		$availability = Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_rows_with_visits( '2026-09-15', array_merge( array_fill( 0, 365, 100 ), array_map( fn( $day ) => $day % 3, range( 1, 2 * $period_days ) ) ) ) ),
			'2026-09-15',
			$period_days
		);

		$this->assertTrue( $availability['low_traffic'], "A $period_days-day period should have low traffic with under 3 visits on every day of it and of the period before it, whatever the history before them." );
		$this->assertFalse( $availability['band_available'], "A $period_days-day period of a site with low traffic should have no band." );
		$this->assertFalse( $availability['key_factors_available'], "A $period_days-day period of a site with low traffic should have no key factors." );
		$this->assertFalse( $availability['insight_request_allowed'], "A $period_days-day period of a site with low traffic should get no insight request." );
		$this->assertFalse( $availability['performance_insight_available'], "A $period_days-day period of a site with low traffic should show no analysis." );
		$this->assertNotNull( $availability['band_available_from'], 'The band\'s date should count the history alone.' );
		$this->assertNotNull( $availability['key_factors_available_from'], 'The key factors\' date should count the history alone.' );
	}

	/**
	 * @dataProvider data_period_lengths
	 *
	 * @param int $period_days The period's length in days.
	 */
	public function test_get__has_no_low_traffic_with_3_visits_on_a_day_of_the_period( $period_days ) {
		// A year of 2 visits a day, then 2 visits on each day of the period
		// but its first, which has 3.
		$availability = Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_rows_with_visits( '2026-09-15', array_merge( array_fill( 0, 365, 2 ), array( 3 ), array_fill( 0, $period_days - 1, 2 ) ) ) ),
			'2026-09-15',
			$period_days
		);

		$this->assertFalse( $availability['low_traffic'], "A $period_days-day period with 3 visits on one of its days should not have low traffic." );
		$this->assertTrue( $availability['band_available'], "A $period_days-day period should have its band." );
		$this->assertTrue( $availability['key_factors_available'], "A $period_days-day period should have its key factors." );
		$this->assertTrue( $availability['insight_request_allowed'], "A $period_days-day period should get an insight request." );
	}

	/**
	 * @dataProvider data_period_lengths
	 *
	 * @param int $period_days The period's length in days.
	 */
	public function test_get__has_no_low_traffic_with_3_visits_on_a_day_of_the_period_before_it( $period_days ) {
		// A year of 2 visits a day, then 2 visits on each day of the period
		// before the period but its first, which has 3, and 0 visits on each
		// day of the period, as when a site loses its tag.
		$availability = Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_rows_with_visits( '2026-09-15', array_merge( array_fill( 0, 365, 2 ), array( 3 ), array_fill( 0, $period_days - 1, 2 ), array_fill( 0, $period_days, 0 ) ) ) ),
			'2026-09-15',
			$period_days
		);

		$this->assertFalse( $availability['low_traffic'], "A $period_days-day period whose previous period has 3 visits on one of its days should not have low traffic, so the band can show the drop." );
		$this->assertTrue( $availability['band_available'], "A $period_days-day period should have its band." );
		$this->assertTrue( $availability['key_factors_available'], "A $period_days-day period should have its key factors." );
		$this->assertTrue( $availability['insight_request_allowed'], "A $period_days-day period should get an insight request." );
	}

	public function data_period_lengths() {
		return array(
			'7 days'  => array( 7 ),
			'28 days' => array( 28 ),
			'90 days' => array( 90 ),
		);
	}

	public function test_get__has_no_low_traffic_with_3_visits_on_every_day_of_the_period() {
		// A year of 1 visit a day, then 3 visits on each day of the period.
		$availability = Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_rows_with_visits( '2026-09-15', array_merge( array_fill( 0, 365, 1 ), array_fill( 0, 28, 3 ) ) ) ),
			'2026-09-15',
			28
		);

		$this->assertFalse( $availability['low_traffic'], 'A period with 3 visits on every day should not have low traffic, whatever the days before it.' );
		$this->assertTrue( $availability['band_available'], 'The period should have its band.' );
		$this->assertTrue( $availability['key_factors_available'], 'The period should have its key factors.' );
	}

	/**
	 * @dataProvider data_short_histories
	 *
	 * @param int  $visits      The visits on each day of the history.
	 * @param bool $low_traffic Whether the site has low traffic.
	 */
	public function test_get__reads_a_period_that_starts_before_the_history_over_its_own_days( $visits, $low_traffic ) {
		// 5 days of history in a 28-day period.
		$availability = Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_rows_with_visits( '2026-09-15', array_fill( 0, 5, $visits ) ) ),
			'2026-09-15',
			28
		);

		$this->assertSame( $low_traffic, $availability['low_traffic'], "$visits visits on each of the 5 days of history should have low traffic only under 3." );
	}

	public function data_short_histories() {
		return array(
			'2 visits a day' => array( 2, true ),
			'3 visits a day' => array( 3, false ),
		);
	}

	/**
	 * @dataProvider data_history_starts_in_the_period_before_the_period
	 *
	 * @param int  $first_day_visits The visits on the first day of the history.
	 * @param bool $low_traffic      Whether the site has low traffic.
	 */
	public function test_get__reads_a_period_before_the_period_that_starts_before_the_history_over_its_own_days( $first_day_visits, $low_traffic ) {
		// 30 days of history for a 28-day period, so the period before it has
		// 2 days of history: the first, then a day of 2 visits. The period has
		// 2 visits on each day.
		$availability = Typical_Traffic_Availability::get(
			new Period_Baseline( $this->get_rows_with_visits( '2026-09-15', array_merge( array( $first_day_visits ), array_fill( 0, 29, 2 ) ) ) ),
			'2026-09-15',
			28
		);

		$this->assertSame( $low_traffic, $availability['low_traffic'], "$first_day_visits visits on the first day of history, in the period before the period, should have low traffic only under 3." );
	}

	public function data_history_starts_in_the_period_before_the_period() {
		return array(
			'2 visits on the first day' => array( 2, true ),
			'3 visits on the first day' => array( 3, false ),
		);
	}

	/**
	 * Builds daily rows that end on a day, one for each number of visits.
	 *
	 * @param string $end_date The last day, as `YYYY-MM-DD`.
	 * @param int[]  $visits   The visits of each day, oldest first.
	 * @return array List of rows, oldest first, each with `date` and `visits`.
	 */
	private function get_rows_with_visits( $end_date, array $visits ) {
		$end   = new DateTimeImmutable( $end_date, new DateTimeZone( 'UTC' ) );
		$count = count( $visits );

		return array_map(
			fn( $position, $day_visits ) => array(
				'date'   => $end->modify( '-' . ( $count - 1 - $position ) . ' days' )->format( 'Y-m-d' ),
				'visits' => $day_visits,
			),
			array_keys( $visits ),
			$visits
		);
	}

	/**
	 * Builds daily rows for a number of days that end on a day, with visits
	 * that vary over the week, as the service's availability cases have them.
	 *
	 * @param string $end_date     The last day, as `YYYY-MM-DD`.
	 * @param int    $history_days The number of days.
	 * @return array List of rows, oldest first, each with `date` and `visits`.
	 */
	private function get_daily_rows( $end_date, $history_days ) {
		$end = new DateTimeImmutable( $end_date, new DateTimeZone( 'UTC' ) );

		return array_map(
			fn( $position ) => array(
				'date'   => $end->modify( '-' . ( $history_days - 1 - $position ) . ' days' )->format( 'Y-m-d' ),
				'visits' => 100 + $position % 7,
			),
			$history_days > 0 ? range( 0, $history_days - 1 ) : array()
		);
	}
}
