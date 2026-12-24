<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Benchmarking\Typical_Traffic_Availability
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Benchmarking
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Benchmarking;

use DateTimeImmutable;
use DateTimeZone;

/**
 * Says which parts of the typical traffic view show for a site and a selected
 * period.
 *
 * This is a port of the Site Kit Service's `TypicalTrafficAvailabilityFor()`,
 * `internal/ai/typical_traffic_availability.go`, which §8 of the service's
 * `docs/benchmarking_feature_design.md` specifies (*When each part shows*).
 * The daily visits line always shows, and each other part waits for its own
 * history, counted from the site's first day of data through the period's
 * last day:
 *
 * - The band needs `d + 55` days, the history `Period_Baseline` fits it on.
 * - The key factor cards need a period of at least 7 days, and every day of
 *   the period before it.
 * - The benchmarking insight is requested with the key factor cards, since
 *   its driver describes the change they show, whether the band shows or not.
 * - The insight's analysis compares the period with the band, so it shows
 *   with the band and the request.
 *
 * Two rules are the plugin's own:
 *
 * - The service writes the insight for a period of up to 364 days, and
 *   refuses a longer one, but its rules have no longest period, since its
 *   dashboards only send periods of 7, 14, 28 or 90 days. The plugin's custom
 *   date ranges can be longer, so a period longer than 364 days is too long
 *   for the insight: it has the band and the key factor cards, but the insight
 *   isn't requested.
 * - A site with too little traffic has no band, no key factor cards and no
 *   insight, however long its history: the line alone shows, with a notice
 *   that says why. At a few visits a day, the band is so wide that it holds
 *   almost any number of visits, and a card can name a change of a handful of
 *   visits. Time fixes a short history, but not a low volume. Traffic is low
 *   only when it was low in the period before the period too, so a site
 *   whose traffic has just dropped, such as one that lost its tag, keeps the
 *   band that shows the drop. The service's rules have no such state, and
 *   the threshold is provisional until product decides it (D12 of the
 *   scenarios doc).
 *
 * @since 1.194.0
 * @access private
 * @ignore
 */
class Typical_Traffic_Availability {

	/**
	 * The visits a day under which every day of the period, and of the period
	 * before it, must stay for the site to have low traffic.
	 *
	 * @since 1.194.0
	 */
	const LOW_TRAFFIC_VISITS_PER_DAY = 3;

	/**
	 * Gets which parts of the typical traffic view show for the period that
	 * ends on a day.
	 *
	 * The keys are those of the service's availability fixtures, so the rules
	 * can be checked against them.
	 *
	 * @since 1.194.0
	 * @since n.e.x.t Traffic is low only when it was low in the period before the period too.
	 *
	 * @param Period_Baseline $period_baseline The model of the site's daily series, from its first day with visits on.
	 * @param string          $end_date        The period's last day, as `YYYY-MM-DD`.
	 * @param int             $period_days     The period's length in days. A length that is not above `0` is read as 28, as `Period_Baseline` reads it.
	 * @return array {
	 *     Which parts show. A date is null when the site has no history up to
	 *     and including the period's last day. The dates count the history
	 *     alone, so a site with low traffic still has them.
	 *
	 *     @type bool        $range_too_short               Whether the period is shorter than 7 days, too short for the key factor cards and the insight.
	 *     @type bool        $band_available                Whether every day of the period has its band, which is also when the insight request carries a baseline: never for a site with low traffic.
	 *     @type string|null $band_available_from           The first last day of a period of this length with a band, as `YYYY-MM-DD`.
	 *     @type bool        $key_factors_available         Whether the period is long enough for the key factor cards, and every day of the period before it is in the history: never for a site with low traffic.
	 *     @type string|null $key_factors_available_from    The first last day of a period of this length whose previous period is in the history, as `YYYY-MM-DD`.
	 *     @type bool        $insight_request_allowed       Whether the insight is requested: with the key factor cards, for a period of up to 364 days.
	 *     @type bool        $performance_insight_available Whether the insight's analysis shows: with the band and the request.
	 *     @type bool        $last_year_available           Whether last year's two windows are in the history, so the band can mention the season.
	 *     @type bool        $range_too_long                Whether the period is longer than 364 days, too long for the insight, which the service caps at 364 days. The service's rules don't have it.
	 *     @type bool        $low_traffic                   Whether the site has too little traffic for the band, the key factor cards and the insight: under 3 visits on every day of the period and of the period before it. The service's rules don't have it.
	 * }
	 */
	public static function get( Period_Baseline $period_baseline, $end_date, $period_days ) {
		$days                = Period_Baseline::get_period_days( $period_days );
		$history_days        = $period_baseline->get_history_days( $end_date );
		$band_history_days   = Period_Baseline::get_min_band_history_days( $days );
		$range_too_short     = $days < Insight_Request_Builder::MIN_PERIOD_DAYS;
		$low_traffic         = self::is_low_traffic( $period_baseline, $end_date, $days );
		$band_available      = ! $low_traffic && $history_days >= $band_history_days;
		$key_factors_history = 2 * $days;
		$key_factors         = ! $low_traffic && ! $range_too_short && $history_days >= $key_factors_history;
		$range_too_long      = $days > Insight_Request_Builder::MAX_PERIOD_DAYS;
		$insight_request     = $key_factors && ! $range_too_long;

		$band_available_from        = null;
		$key_factors_available_from = null;

		// A site with history up to the period's last day has a valid last day.
		if ( $history_days > 0 ) {
			$first_day = ( new DateTimeImmutable( $end_date, new DateTimeZone( 'UTC' ) ) )->modify( '-' . ( $history_days - 1 ) . ' days' );

			$band_available_from        = $first_day->modify( '+' . ( $band_history_days - 1 ) . ' days' )->format( 'Y-m-d' );
			$key_factors_available_from = $first_day->modify( '+' . ( $key_factors_history - 1 ) . ' days' )->format( 'Y-m-d' );
		}

		return array(
			'range_too_short'               => $range_too_short,
			'band_available'                => $band_available,
			'band_available_from'           => $band_available_from,
			'key_factors_available'         => $key_factors,
			'key_factors_available_from'    => $key_factors_available_from,
			'insight_request_allowed'       => $insight_request,
			'performance_insight_available' => $band_available && $insight_request,
			'last_year_available'           => null !== $period_baseline->get_last_year_visits( $end_date, $days ),
			'range_too_long'                => $range_too_long,
			'low_traffic'                   => $low_traffic,
		);
	}

	/**
	 * Checks whether a site has too little traffic for the band, the key factor
	 * cards and the insight.
	 *
	 * Every day of the period, and of the period before it, in the site's
	 * history must have fewer than `LOW_TRAFFIC_VISITS_PER_DAY` visits. A
	 * period of low traffic after one with more is a drop, which the band
	 * shows, not low traffic. A site without history up to the period's last
	 * day has no traffic to measure, so the parts it waits for say so instead.
	 *
	 * @since 1.194.0
	 * @since n.e.x.t Checks the period before the period too.
	 *
	 * @param Period_Baseline $period_baseline The model of the site's daily series, from its first day with visits on.
	 * @param string          $end_date        The period's last day, as `YYYY-MM-DD`.
	 * @param int             $period_days     The period's length in days.
	 * @return bool True when the site has low traffic, false otherwise.
	 */
	private static function is_low_traffic( Period_Baseline $period_baseline, $end_date, $period_days ) {
		// The period and the period before it are the `2d` days that end on
		// the period's last day.
		$most_daily_visits = $period_baseline->get_most_daily_visits( $end_date, 2 * $period_days );
		if ( null === $most_daily_visits ) {
			return false;
		}

		return $most_daily_visits < self::LOW_TRAFFIC_VISITS_PER_DAY;
	}
}
