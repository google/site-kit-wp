/**
 * Traffic Overview `useBenchmarkingInsight` hook.
 *
 * Site Kit by Google, Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * WordPress dependencies
 */
import { useEffect, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Select, useInViewSelect, useSelect } from 'googlesitekit-data';
import useCanViewSharedModule from '@/js/hooks/useCanViewSharedModule';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import {
	AI_INSIGHT_ERROR_CODES,
	getAIInsightErrorCode,
} from '@/js/modules/analytics-4/datastore/utils/ai-insight';
import {
	BenchmarkingInsight,
	DecodedBenchmarkingResponse,
} from '@/js/modules/analytics-4/utils/benchmarking/types';
import { useTypicalTrafficDateRange } from './useTypicalTrafficDateRange';

/**
 * How long a date range the user selects stays selected before the hook asks
 * for its insight, in milliseconds.
 *
 * Each insight the service generates costs a generation from the user's rate
 * limit, so a user who clicks through several date ranges doesn't spend it on
 * the ranges they only pass through. The wait runs while the benchmarking
 * response loads, so it delays the insight only when the response arrives
 * sooner.
 *
 * @since n.e.x.t
 */
export const BENCHMARKING_INSIGHT_REQUEST_DELAY = 3000;

export interface BenchmarkingInsightOptions {
	/** Whether the hook requests the insight. Default is `true`. */
	isEnabled?: boolean;
}

export interface BenchmarkingInsightResult {
	/** The generated insight, or null while there is none to show. */
	insight: BenchmarkingInsight | null;
	/** `true` while the hook waits for the insight. */
	loading: boolean;
	/** `true` when the Site Kit service has no record of the site (`SITE_NOT_FOUND`), which only a reset of Site Kit fixes. */
	siteNotFound: boolean;
}

/**
 * Resolves the generated insight of the benchmarking response for the selected
 * date range.
 *
 * The Site Kit service generates the insight from the figures of the
 * benchmarking response, so the hook requests it once the response has
 * arrived, and it arrives some seconds after the figures. When the request for
 * the response fails, the hook requests the insight once a retry brings the
 * response. A failed request for the insight leaves no insight to show, rather
 * than an error: the panel shows its figures without it. The one failure the
 * hook reports is a site the Site Kit service has no record of, for which the
 * panel offers a reset of Site Kit.
 *
 * The hook asks for the insight of the date range selected when it mounts
 * at once. After the user selects another date range, it asks once the range
 * has stayed selected for `BENCHMARKING_INSIGHT_REQUEST_DELAY`, unless the
 * store already has its insight.
 *
 * On a view-only dashboard, the hook sends no request until the user's role
 * can view Analytics.
 *
 * @since 1.194.0
 * @since n.e.x.t Waits for a newly selected date range to stay selected before requesting its insight.
 *
 * @param {Object}  [options]           Optional. The hook's options.
 * @param {boolean} [options.isEnabled] Optional. Whether the hook requests the insight. Default is `true`.
 * @return {Object} The insight, or null while there is none to show, whether it is loading, and whether the service has no record of the site.
 */
export function useBenchmarkingInsight( {
	isEnabled = true,
}: BenchmarkingInsightOptions = {} ): BenchmarkingInsightResult {
	const canViewSharedAnalytics4 = useCanViewSharedModule(
		MODULE_SLUG_ANALYTICS_4
	);

	// The typical traffic view ends its ranges on the last full day.
	const { startDate, endDate } = useTypicalTrafficDateRange();
	const dateRangeKey = `${ startDate }::${ endDate }`;

	// The date range the hook may ask for the insight of: the range selected
	// when it mounts, then each range that stays selected long enough.
	const [ settledDateRangeKey, setSettledDateRangeKey ] =
		useState( dateRangeKey );

	useEffect( () => {
		const timeout =
			settledDateRangeKey === dateRangeKey
				? undefined
				: setTimeout(
						() => setSettledDateRangeKey( dateRangeKey ),
						BENCHMARKING_INSIGHT_REQUEST_DELAY
				  );

		return () => clearTimeout( timeout );
	}, [ dateRangeKey, settledDateRangeKey ] );

	// An insight the store has already resolved costs no request.
	const hasResolvedInsight = useSelect(
		( select: Select ) =>
			select( MODULES_ANALYTICS_4 ).hasFinishedResolution(
				'getBenchmarkingInsight',
				[ startDate, endDate ]
			),
		[ startDate, endDate ]
	);

	const canRequestInsight =
		settledDateRangeKey === dateRangeKey || hasResolvedInsight;

	// On a view-only dashboard, `canViewSharedAnalytics4` reads `undefined`
	// until the user's capabilities load. Neither `undefined` nor `false`
	// sends a request.
	const canRequest = isEnabled && !! canViewSharedAnalytics4;

	const benchmarkingResponse = useInViewSelect<
		DecodedBenchmarkingResponse | undefined
	>(
		( select: Select ) =>
			canRequest
				? select( MODULES_ANALYTICS_4 ).getBenchmarkingData(
						startDate,
						endDate
				  )
				: undefined,
		[ canRequest, startDate, endDate ]
	);

	const benchmarkingError = useSelect(
		( select: Select ) =>
			select( MODULES_ANALYTICS_4 ).getErrorForSelector(
				'getBenchmarkingData',
				[ startDate, endDate ]
			),
		[ startDate, endDate ]
	);

	const hasBenchmarkingResponse = benchmarkingResponse !== undefined;
	const shouldSelectInsight = hasBenchmarkingResponse && canRequestInsight;

	const insight = useInViewSelect< BenchmarkingInsight | null | undefined >(
		( select: Select ) =>
			shouldSelectInsight
				? select( MODULES_ANALYTICS_4 ).getBenchmarkingInsight(
						startDate,
						endDate
				  )
				: undefined,
		[ shouldSelectInsight, startDate, endDate ]
	);

	const insightError = useSelect(
		( select: Select ) =>
			shouldSelectInsight
				? select( MODULES_ANALYTICS_4 ).getErrorForSelector(
						'getBenchmarkingInsight',
						[ startDate, endDate ]
				  )
				: undefined,
		[ shouldSelectInsight, startDate, endDate ]
	);

	// The insight loads after the user's capabilities and the benchmarking
	// response, unless the user can't view Analytics or the response failed.
	if (
		! isEnabled ||
		canViewSharedAnalytics4 === false ||
		benchmarkingError
	) {
		return { insight: null, loading: false, siteNotFound: false };
	}

	return {
		insight: insight ?? null,
		loading: insight === undefined,
		siteNotFound:
			getAIInsightErrorCode( insightError ) ===
			AI_INSIGHT_ERROR_CODES.SITE_NOT_FOUND,
	};
}
