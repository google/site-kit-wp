/**
 * `modules/analytics-4` data store: benchmarking.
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
 * External dependencies
 */
import invariant from 'invariant';
import { isPlainObject } from 'lodash';

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { get, set } from 'googlesitekit-api';
import {
	Registry,
	Select,
	combineStores,
	commonActions,
	createReducer,
	createRegistryControl,
	createRegistrySelector,
} from 'googlesitekit-data';
import {
	VOTE_DIRECTION_DOWN,
	VOTE_DIRECTION_UP,
	VoteDirection,
} from '@/js/components/feedback/constants';
// In the built plugin, `googlesitekit-api` is the `googlesitekit.api` global,
// which has no `createCacheKey()`.
import { createCacheKey } from '@/js/googlesitekit/api';
import { deleteItem } from '@/js/googlesitekit/api/cache';
import { actions as errorStoreActions } from '@/js/googlesitekit/data/create-error-store';
import { createFetchStore } from '@/js/googlesitekit/data/create-fetch-store';
import { createValidatedAction } from '@/js/googlesitekit/data/utils';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { getVoteFromDismissedItems } from '@/js/googlesitekit/datastore/util/votes';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { decodeBenchmarkingResponse } from '@/js/modules/analytics-4/utils/benchmarking/decodeBenchmarkingResponse';
import {
	BenchmarkingInsight,
	BenchmarkingInsightFeedback,
	BenchmarkingInsightPart,
	DecodedBenchmarkingResponse,
} from '@/js/modules/analytics-4/utils/benchmarking/types';
import {
	DAY_IN_SECONDS,
	HOUR_IN_SECONDS,
	getPreviousDate,
	isValidDateString,
} from '@/js/util';
import { ErrorObject } from '@/js/util/errors';
import { isValidDateRange } from '@/js/util/report-validation';
import { MODULES_ANALYTICS_4 } from './constants';
import { ReportOptions } from './types';
import {
	AIInsightOperationResponse,
	AIInsightOutcome,
	AIInsightSubmitResponse,
	AI_INSIGHT_ERROR_CODES,
	getAIInsightErrorCode,
	getFailureLifetime,
	resolveAIInsight,
} from './utils/ai-insight';

const { clearSelectorError, setErrorForSelector } = errorStoreActions;

/**
 * The date range of a benchmarking request.
 *
 * @since 1.190.0
 */
export type BenchmarkingDataParams = Pick<
	ReportOptions,
	'startDate' | 'endDate'
>;

interface SentBenchmarkingInsightVote {
	/** The direction of the vote: `up` or `down`. */
	direction: VoteDirection;
	/** Whether a reason went to the service after the vote. */
	hasSentReason: boolean;
}

interface BenchmarkingState {
	/** The decoded response for each date range, under a key such as `2026-08-19::2026-09-15`. */
	benchmarkingData: Record<
		`${ string }::${ string }`,
		DecodedBenchmarkingResponse
	>;
	/** The generated insight for each date range, under the same key as its response, or null when there is none to show. */
	benchmarkingInsights: Record<
		`${ string }::${ string }`,
		BenchmarkingInsight | null
	>;
	/** The vote this page load sent on each part of each insight, under a key such as `01M4B0KB2E2VWF72GMV1X4BE08::driver`. */
	sentBenchmarkingInsightVotes: Record<
		`${ string }::${ BenchmarkingInsightPart }`,
		SentBenchmarkingInsightVote
	>;
}

/**
 * The fields of the insight that a vote on it sends.
 *
 * @since 1.194.0
 */
interface VotableBenchmarkingInsight {
	/** The ID of the generation that wrote the insight. */
	interactionID: string | null;
	/** The service's label for the period, which the vote sends unchanged. */
	scenario: string | null;
}

interface ResolveInsightPayload {
	/** The signed request of the insight, as the benchmarking response has it. */
	payload: string;
}

/**
 * The last days, today included, whose figures GA4 and Search Console may
 * still update. A date range that ends before them has figures that no longer
 * change.
 *
 * @since 1.194.0
 */
const BENCHMARKING_DATA_SETTLING_DAYS = 3;

const CLEAR_BENCHMARKING_DATA = 'CLEAR_BENCHMARKING_DATA';
const RESOLVE_BENCHMARKING_INSIGHT = 'RESOLVE_BENCHMARKING_INSIGHT';
const RECEIVE_BENCHMARKING_INSIGHT = 'RECEIVE_BENCHMARKING_INSIGHT';
const CLEAR_BENCHMARKING_INSIGHT = 'CLEAR_BENCHMARKING_INSIGHT';
const SET_SENT_BENCHMARKING_INSIGHT_VOTE = 'SET_SENT_BENCHMARKING_INSIGHT_VOTE';

/**
 * Throws an error when either date is missing or isn't a valid `YYYY-MM-DD` date.
 *
 * @since 1.190.0
 *
 * @param {Object} params           The date range.
 * @param {string} params.startDate The first day of the date range.
 * @param {string} params.endDate   The last day of the date range.
 * @return {void}
 */
function validateBenchmarkingDataParams( {
	startDate,
	endDate,
}: Partial< BenchmarkingDataParams > ): void {
	// `isValidDateString()` accepts `2026-8-19`, and `isValidDateRange()` accepts
	// `2026-13-45`, so the dates have to pass both.
	invariant(
		isValidDateString( startDate ) &&
			isValidDateString( endDate ) &&
			isValidDateRange( { startDate, endDate } ),
		'Valid startDate and endDate values are required, each as YYYY-MM-DD.'
	);
}

/**
 * Gets how long the browser keeps the benchmarking response of a date range.
 *
 * GA4 and Search Console still update the figures of the last few days, so a
 * response for a date range that reaches them is kept for an hour, like any
 * other report. The figures of a date range that ends before them no longer
 * change, so its response is kept for a day.
 *
 * @since 1.194.0
 *
 * @param {string} endDate       The last day of the date range, as `YYYY-MM-DD`.
 * @param {string} referenceDate Today, as `YYYY-MM-DD`.
 * @return {number} The time to keep the response, in seconds.
 */
export function getBenchmarkingDataCacheTTL(
	endDate: string,
	referenceDate: string
): number {
	return endDate <=
		getPreviousDate( referenceDate, BENCHMARKING_DATA_SETTLING_DAYS )
		? DAY_IN_SECONDS
		: HOUR_IN_SECONDS;
}

/**
 * Gets the key of the entry the store keeps for a generated insight in the
 * storage of the API cache.
 *
 * The key is the signed request the insight is written from, so the insight
 * and the figures it describes are always kept and replaced together: when a
 * new benchmarking response has other figures, it has another request, whose
 * insight isn't kept yet. The request has the locale and the user, so a change
 * of language asks for an insight in the new language.
 *
 * `API.set()` clears every key that starts with the name of the datapoint it
 * wrote to, so the entry has a group of its own rather than one that starts
 * with `benchmarking-insight`.
 *
 * @since 1.194.0
 *
 * @param {string} payload The signed request of the insight, as the benchmarking response has it.
 * @return {string} The key.
 */
function getInsightCacheKey( payload: string ): string {
	return createCacheKey(
		'modules',
		MODULE_SLUG_ANALYTICS_4,
		'benchmarking-generated-insight',
		{ payload }
	);
}

/**
 * The code of the error for an answer that has no insight the site can read,
 * whether the datapoint or the store found it unreadable.
 *
 * @since n.e.x.t
 */
const INVALID_INSIGHT_RESPONSE_ERROR_CODE =
	'invalid_benchmarking_insight_response';

/**
 * Gets how long the store keeps a failed request for a generated insight, so
 * the widget doesn't ask again on every load for an insight the service
 * would refuse or fail again.
 *
 * The entry is kept under the request the insight is written from, so a
 * failure is kept only for that request: new figures ask again. The store
 * reads the failure by the Site Kit service's code, as
 * `getAIInsightErrorCode()` does, and a code it doesn't know by its status.
 *
 * - A malformed request (`INVALID_ARGUMENT`) is refused again for the same
 *   request, so it is kept for a day, as long as an insight is. So is a
 *   request of a site the service has no record of (`SITE_NOT_FOUND`), which
 *   only a reset of Site Kit fixes, and which clears the entry.
 * - A failed generation (`MODEL_UNAVAILABLE`, `MODEL_OUTPUT_INVALID`, or
 *   `INTERNAL` with a code of the service as `reason`, which is also how the
 *   datapoints answer any other failure of the service) can succeed on a
 *   later try, but each try can cost a generation from the rate limit, which
 *   refills two an hour. It is kept for an hour, so a failure that repeats
 *   never empties the rate limit. So is a generation that ended without an
 *   insight the site can read (`INVALID_INSIGHT_RESPONSE_ERROR_CODE`).
 * - Any other `INTERNAL`, without a code of the service, didn't come from
 *   the service, such as a request to the service that timed out, an answer
 *   from a gateway rather than the service, or an access token that couldn't
 *   be refreshed. It isn't kept: the next load can get past it, and a
 *   request the service did get is answered from its cache or joins the
 *   generation it started, at no cost.
 * - A refusal for permissions (`PERMISSION_DENIED`) is kept as for any
 *   generated insight, by `getFailureLifetime()`.
 *
 * Any other failure isn't kept, so the next load asks again: a service too
 * busy to start the generation or a generation that was interrupted
 * (`SERVICE_BUSY`), neither of which costs a generation, another request that
 * is still generating the insight (`GENERATION_IN_PROGRESS`), a lost
 * operation (`NOT_FOUND`), or a network error. A refusal for the quota
 * (`RATE_LIMITED` or `DAILY_CAP`) isn't kept here either: it holds back the
 * requests for every insight, for as long as `getQuotaHoldLifetime()` says.
 *
 * @since 1.194.0
 * @since n.e.x.t Doesn't keep an `INTERNAL` failure that didn't come from the service.
 *
 * @param {Object} error The error of the request.
 * @return {(number|undefined)} The time to keep the failure, in seconds, or `undefined` when it isn't kept.
 */
function getInsightFailureLifetime( error: ErrorObject ): number | undefined {
	switch ( getAIInsightErrorCode( error ) ) {
		case AI_INSIGHT_ERROR_CODES.INVALID_ARGUMENT:
		case AI_INSIGHT_ERROR_CODES.SITE_NOT_FOUND:
			return DAY_IN_SECONDS;

		case AI_INSIGHT_ERROR_CODES.MODEL_UNAVAILABLE:
		case AI_INSIGHT_ERROR_CODES.MODEL_OUTPUT_INVALID:
			return HOUR_IN_SECONDS;

		case AI_INSIGHT_ERROR_CODES.INTERNAL:
			return error.data?.reason ||
				error.code === INVALID_INSIGHT_RESPONSE_ERROR_CODE
				? HOUR_IN_SECONDS
				: undefined;

		default:
			return getFailureLifetime( error );
	}
}

/**
 * Gets the query of the `benchmarking-data` request of a date range, which
 * the API cache also keeps the response under.
 *
 * The response carries the request of the insight in the user's language, so
 * the query has the user's locale, which the datapoint doesn't read: after the
 * user changes their language, the request misses the response the cache
 * keeps for the old one, and a response is built for the new one.
 *
 * @since n.e.x.t
 *
 * @param {Object} params           The parameters of the request.
 * @param {string} params.startDate The first day of the date range, as `YYYY-MM-DD`.
 * @param {string} params.endDate   The last day of the date range, as `YYYY-MM-DD`.
 * @return {Object} The query, with `startDate`, `endDate` and `locale`.
 */
function getBenchmarkingDataQuery( {
	startDate,
	endDate,
}: BenchmarkingDataParams ) {
	return {
		startDate,
		endDate,
		locale: global._googlesitekitLegacyData?.locale,
	};
}

const fetchGetBenchmarkingDataStore = createFetchStore( {
	baseName: 'getBenchmarkingData',
	controlCallback: async (
		params: BenchmarkingDataParams,
		{ cacheTTL = HOUR_IN_SECONDS }: { cacheTTL?: number } = {}
	) => {
		const query = getBenchmarkingDataQuery( params );

		// Every tab of the login session shares the response, so a new tab
		// doesn't build it again from the reports while it is valid.
		const encodedResponse = await get(
			'modules',
			MODULE_SLUG_ANALYTICS_4,
			'benchmarking-data',
			query,
			{ cacheTTL, shared: true }
		);
		const decodedResponse = decodeBenchmarkingResponse( encodedResponse );

		if ( ! decodedResponse ) {
			// `get()` has already stored the encoded response in the API cache.
			// Delete it from the cache, so a reload sends a new request.
			await deleteItem(
				createCacheKey(
					'modules',
					MODULE_SLUG_ANALYTICS_4,
					'benchmarking-data',
					query
				)
			);

			throw {
				code: 'benchmarking_decode_failed',
				message: __(
					'Site Kit received data it can’t read. Reload the page to try again.',
					'google-site-kit'
				),
			};
		}

		return decodedResponse;
	},
	reducerCallback: createReducer(
		(
			state: BenchmarkingState,
			response: DecodedBenchmarkingResponse,
			{ startDate, endDate }: BenchmarkingDataParams
		) => {
			state.benchmarkingData[ `${ startDate }::${ endDate }` ] = response;
		}
	),
	argsToParams: ( startDate: string, endDate: string ) => ( {
		startDate,
		endDate,
	} ),
	validateParams: validateBenchmarkingDataParams,
} ) as {
	actions: {
		fetchGetBenchmarkingData: (
			startDate: string,
			endDate: string,
			fetchOptions?: { cacheTTL: number }
		) => unknown;
	};
};

const fetchSubmitBenchmarkingInsightStore = createFetchStore( {
	baseName: 'submitBenchmarkingInsight',
	controlCallback: ( {
		payload,
	}: {
		payload: string;
	} ): Promise< AIInsightSubmitResponse< BenchmarkingInsight > > =>
		set( 'modules', MODULE_SLUG_ANALYTICS_4, 'benchmarking-insight', {
			payload,
		} ),
	argsToParams: ( payload: string ) => ( { payload } ),
	validateParams: ( { payload }: { payload?: string } = {} ) => {
		invariant(
			typeof payload === 'string' && payload.length > 0,
			'payload is required.'
		);
	},
} );

const fetchGetBenchmarkingInsightOperationStore = createFetchStore( {
	baseName: 'getBenchmarkingInsightOperation',
	controlCallback: ( {
		operationID,
	}: {
		operationID: string;
	} ): Promise< AIInsightOperationResponse< BenchmarkingInsight > > =>
		// The operation changes while its ID stays the same, so its state
		// must never come from the API cache.
		get(
			'modules',
			MODULE_SLUG_ANALYTICS_4,
			'benchmarking-insight',
			{ operationID },
			{ useCache: false }
		),
	argsToParams: ( operationID: string ) => ( { operationID } ),
	validateParams: ( { operationID }: { operationID?: string } = {} ) => {
		invariant(
			typeof operationID === 'string' && operationID.length > 0,
			'operationID is required.'
		);
	},
} );

interface BenchmarkingInsightFeedbackResult {
	/** The datapoint's answer, or `undefined` when the vote fails or nothing is sent. */
	response?: { success: true };
	/** The error of the vote, or `undefined` when the vote succeeds or nothing is sent. */
	error?: ErrorObject;
}

/**
 * Gets the slug of the dismissed item that keeps the current user's vote on
 * a part of the benchmarking insight.
 *
 * @since 1.194.0
 *
 * @param {string} interactionID The ID of the generation that wrote the insight.
 * @param {string} part          The part of the insight: `analysis` or `driver`.
 * @param {string} direction     The vote's direction: `up` or `down`.
 * @return {string} The slug.
 */
function getBenchmarkingInsightVoteSlug(
	interactionID: string,
	part: BenchmarkingInsightPart,
	direction: VoteDirection
): string {
	return `benchmarking-insight-vote-${ interactionID }-${ part }-${ direction }`;
}

/**
 * Throws an error when a vote on the benchmarking insight is missing a field
 * the `benchmarking-insight-feedback` datapoint requires.
 *
 * @since 1.194.0
 *
 * @param {Object} feedback The vote to validate.
 * @return {void}
 */
function validateBenchmarkingInsightFeedback(
	feedback: Partial< BenchmarkingInsightFeedback > = {}
): void {
	const { interactionID, scenario, part, sentiment, reasons } = feedback;

	invariant( interactionID, 'interactionID is required.' );
	invariant( scenario, 'scenario is required.' );
	invariant(
		part === 'analysis' || part === 'driver',
		'part must be analysis or driver.'
	);
	invariant(
		sentiment === 'POSITIVE' || sentiment === 'NEGATIVE',
		'sentiment must be POSITIVE or NEGATIVE.'
	);
	invariant(
		reasons === undefined || Array.isArray( reasons ),
		'reasons must be an array.'
	);
}

const fetchSubmitBenchmarkingInsightFeedbackStore = createFetchStore( {
	baseName: 'submitBenchmarkingInsightFeedback',
	controlCallback: (
		feedback: BenchmarkingInsightFeedback
	): Promise< { success: true } > =>
		set(
			'modules',
			MODULE_SLUG_ANALYTICS_4,
			'benchmarking-insight-feedback',
			feedback
		),
	argsToParams: ( feedback: BenchmarkingInsightFeedback ) => feedback,
	validateParams: validateBenchmarkingInsightFeedback,
	isAction: true,
} ) as {
	actions: {
		fetchSubmitBenchmarkingInsightFeedback: (
			feedback: BenchmarkingInsightFeedback
		) => unknown;
	};
};

const baseInitialState: BenchmarkingState = {
	benchmarkingData: {},
	benchmarkingInsights: {},
	sentBenchmarkingInsightVotes: {},
};

const baseActions = {
	/**
	 * Deletes the benchmarking response for a date range from the store and
	 * the API cache, so the next `getBenchmarkingData()` call for those dates
	 * requests it again.
	 *
	 * The generated insight of the date range is written from the request
	 * that the response carries, so the action deletes it too, with
	 * `clearBenchmarkingInsight()`.
	 *
	 * @since 1.190.0
	 * @since 1.194.0 Deletes the generated insight of the date range too.
	 *
	 * @param {string} startDate The first day of the date range, as `YYYY-MM-DD`.
	 * @param {string} endDate   The last day of the date range, as `YYYY-MM-DD`.
	 * @return {Object} Generator instance.
	 */
	clearBenchmarkingData: createValidatedAction(
		( startDate: string, endDate: string ) =>
			validateBenchmarkingDataParams( { startDate, endDate } ),
		function* (
			startDate: string,
			endDate: string
		): Generator< unknown, void, unknown > {
			const registry = ( yield commonActions.getRegistry() ) as Registry;

			// The key of the insight's cache entry is the request that the
			// response carries, so the insight goes while the store still has
			// the response.
			yield commonActions.await(
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.clearBenchmarkingInsight( startDate, endDate )
			);

			yield commonActions.await(
				deleteItem(
					createCacheKey(
						'modules',
						MODULE_SLUG_ANALYTICS_4,
						'benchmarking-data',
						getBenchmarkingDataQuery( { startDate, endDate } )
					)
				)
			);

			yield {
				type: CLEAR_BENCHMARKING_DATA,
				payload: { startDate, endDate },
			};

			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.invalidateResolution( 'getBenchmarkingData', [
					startDate,
					endDate,
				] );
		}
	),

	/**
	 * Stores the generated insight of the benchmarking response for a date
	 * range.
	 *
	 * @since 1.194.0
	 *
	 * @param {(Object|null)} insight          The insight, or null when there is none to show.
	 * @param {Object}        params           The date range.
	 * @param {string}        params.startDate The first day of the date range, as `YYYY-MM-DD`.
	 * @param {string}        params.endDate   The last day of the date range, as `YYYY-MM-DD`.
	 * @return {Object} Redux-style action.
	 */
	receiveBenchmarkingInsight(
		insight: BenchmarkingInsight | null,
		{ startDate, endDate }: BenchmarkingDataParams
	) {
		invariant(
			insight === null || isPlainObject( insight ),
			'insight must be an object or null.'
		);
		invariant(
			startDate && endDate,
			'startDate and endDate are required.'
		);

		return {
			type: RECEIVE_BENCHMARKING_INSIGHT,
			payload: { insight, startDate, endDate },
		};
	},

	/**
	 * Deletes the generated insight of a date range from the store and from
	 * the storage of the API cache, so the next `getBenchmarkingInsight()`
	 * call for those dates asks for it again.
	 *
	 * The key of the cache entry is the request that the benchmarking response
	 * for the same dates carries, so the entry is deleted only while the store
	 * has that response. `clearBenchmarkingData()` calls this action before it
	 * deletes the response.
	 *
	 * @since 1.194.0
	 *
	 * @param {string} startDate The first day of the date range, as `YYYY-MM-DD`.
	 * @param {string} endDate   The last day of the date range, as `YYYY-MM-DD`.
	 * @return {Object} Generator instance.
	 */
	clearBenchmarkingInsight: createValidatedAction(
		( startDate: string, endDate: string ) =>
			validateBenchmarkingDataParams( { startDate, endDate } ),
		function* (
			startDate: string,
			endDate: string
		): Generator< unknown, void, unknown > {
			const registry = ( yield commonActions.getRegistry() ) as Registry;
			const { getBenchmarkingData, hasFinishedResolution } =
				registry.select( MODULES_ANALYTICS_4 );

			// Reading the response before its request has finished would send
			// the request.
			const hasBenchmarkingResponse = hasFinishedResolution(
				'getBenchmarkingData',
				[ startDate, endDate ]
			);
			const benchmarkingResponse:
				| DecodedBenchmarkingResponse
				| undefined = hasBenchmarkingResponse
				? getBenchmarkingData( startDate, endDate )
				: undefined;

			// The entry is deleted even while the API cache is off, since it
			// may have been written while the cache was on.
			if ( benchmarkingResponse?.insightPayload ) {
				yield commonActions.await(
					deleteItem(
						getInsightCacheKey(
							benchmarkingResponse.insightPayload
						)
					)
				);
			}

			yield {
				type: CLEAR_BENCHMARKING_INSIGHT,
				payload: { startDate, endDate },
			};

			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.invalidateResolution( 'getBenchmarkingInsight', [
					startDate,
					endDate,
				] );
		}
	),

	/**
	 * Sends the current user's vote on a part of the benchmarking insight to
	 * the Site Kit service.
	 *
	 * It sends a vote on a part of an insight only when its direction differs
	 * from the user's current vote on the part, the one this page load sent or
	 * the kept one, and then one reason, in the direction of the vote sent
	 * last. A vote in the same direction as the current one sends nothing, and
	 * so does any vote while the dismissed items load. The Site Kit service
	 * keeps the latest vote on each part, so a vote in the other direction
	 * replaces the earlier one there. The sent vote stays in the store until
	 * the next load, also when the vote fails, so
	 * `getBenchmarkingInsightVote()` returns it from the start of the request.
	 *
	 * Once the service accepts a vote, the vote is kept for two days as a
	 * dismissed item, which `getBenchmarkingInsightVote()` reads. The thumbs
	 * on a part with a vote stay hidden, except while the user finishes the
	 * vote, so the user can vote again only once the item expires. A vote
	 * with a reason writes the item only when none is stored yet, such as
	 * after a failed vote. Where the dismissed items after the write still
	 * have the other direction's item, such as one that an earlier vote or
	 * another browser tab kept, that item is removed. A response that arrives
	 * after the user changed the vote writes no item.
	 *
	 * @since 1.194.0 Renamed from `submitBenchmarkingInsightFeedback()`. Takes the insight, the part, the direction, and a reason, sends one vote and one reason on each part, and keeps the vote for two days.
	 *
	 * @param {Object} insight   The insight, with its `interactionID` and `scenario`.
	 * @param {string} part      The part of the insight the vote is about: `analysis` or `driver`.
	 * @param {string} direction The vote's direction: `up` or `down`.
	 * @param {string} [reason]  Optional. The service's code of the reason chosen after the vote, such as `MISSING_DRIVER`.
	 * @return {Object} Object with `response` and `error`, or an empty object when it sends nothing.
	 */
	voteOnBenchmarkingInsight: createValidatedAction(
		(
			insight: VotableBenchmarkingInsight,
			part: BenchmarkingInsightPart,
			direction: VoteDirection
		) => {
			invariant( isPlainObject( insight ), 'insight must be an object.' );
			invariant( insight.interactionID, 'interactionID is required.' );
			invariant( insight.scenario, 'scenario is required.' );
			invariant(
				part === 'analysis' || part === 'driver',
				'part must be analysis or driver.'
			);
			invariant(
				direction === VOTE_DIRECTION_UP ||
					direction === VOTE_DIRECTION_DOWN,
				'direction must be up or down.'
			);
		},
		function* (
			insight: VotableBenchmarkingInsight,
			part: BenchmarkingInsightPart,
			direction: VoteDirection,
			reason?: string
		): Generator< unknown, BenchmarkingInsightFeedbackResult, unknown > {
			// The validation above makes sure both are set.
			const interactionID = insight.interactionID as string;
			const scenario = insight.scenario as string;

			const registry = ( yield commonActions.getRegistry() ) as Registry;
			const {
				getBenchmarkingInsightVote,
				getSentBenchmarkingInsightVote,
			} = registry.select( MODULES_ANALYTICS_4 );

			if ( reason ) {
				const sentVote = getSentBenchmarkingInsightVote(
					interactionID,
					part
				);

				if (
					sentVote?.direction !== direction ||
					sentVote.hasSentReason
				) {
					return {};
				}
			} else {
				const currentVote = getBenchmarkingInsightVote(
					interactionID,
					part
				);

				if ( currentVote === undefined || currentVote === direction ) {
					return {};
				}
			}

			yield {
				type: SET_SENT_BENCHMARKING_INSIGHT_VOTE,
				payload: {
					interactionID,
					part,
					vote: { direction, hasSentReason: !! reason },
				},
			};

			const { response, error } =
				( yield fetchSubmitBenchmarkingInsightFeedbackStore.actions.fetchSubmitBenchmarkingInsightFeedback(
					{
						interactionID,
						scenario,
						part,
						sentiment:
							direction === VOTE_DIRECTION_UP
								? 'POSITIVE'
								: 'NEGATIVE',
						reasons: reason ? [ reason ] : undefined,
					}
				) ) as BenchmarkingInsightFeedbackResult;

			const slug = getBenchmarkingInsightVoteSlug(
				interactionID,
				part,
				direction
			);

			// The user may have voted in the other direction while this
			// request ran. That vote keeps its own item, so this response
			// writes none.
			const isLatestVote =
				getSentBenchmarkingInsightVote( interactionID, part )
					?.direction === direction;

			if ( ! error && isLatestVote ) {
				if ( ! registry.select( CORE_USER ).isItemDismissed( slug ) ) {
					yield commonActions.await(
						registry.dispatch( CORE_USER ).dismissItem( slug, {
							expiresInSeconds: 2 * DAY_IN_SECONDS,
						} )
					);
				}

				const otherSlug = getBenchmarkingInsightVoteSlug(
					interactionID,
					part,
					direction === VOTE_DIRECTION_UP
						? VOTE_DIRECTION_DOWN
						: VOTE_DIRECTION_UP
				);

				if (
					registry.select( CORE_USER ).isItemDismissed( otherSlug )
				) {
					yield commonActions.await(
						registry
							.dispatch( CORE_USER )
							.removeDismissedItems( otherSlug )
					);
				}
			}

			return { response, error };
		}
	),
};

const baseControls = {
	// The control runs the requests for the insight and the waits between
	// them, which the resolver can't run itself.
	[ RESOLVE_BENCHMARKING_INSIGHT ]: createRegistryControl(
		( registry: Registry ) =>
			( {
				payload: { payload },
			}: {
				payload: ResolveInsightPayload;
			} ) => {
				const {
					fetchSubmitBenchmarkingInsight,
					fetchGetBenchmarkingInsightOperation,
					clearSelectorError: clearError,
				} = registry.dispatch( MODULES_ANALYTICS_4 );

				return resolveAIInsight< BenchmarkingInsight >( {
					// The store reports the outcome as the error of
					// `getBenchmarkingInsight()`, not as the error of each
					// request.
					submit: async () => {
						const result = await fetchSubmitBenchmarkingInsight(
							payload
						);
						await clearError( 'submitBenchmarkingInsight', [
							payload,
						] );

						return result;
					},
					readOperation: async ( operationID: string ) => {
						const result =
							await fetchGetBenchmarkingInsightOperation(
								operationID
							);
						await clearError( 'getBenchmarkingInsightOperation', [
							operationID,
						] );

						return result;
					},
					cacheKey: getInsightCacheKey( payload ),
					// Every tab of the login session shares the entry, as it
					// shares the benchmarking response the request comes from.
					shared: true,
					getFailureLifetime: getInsightFailureLifetime,
					invalidResponseErrorCode:
						INVALID_INSIGHT_RESPONSE_ERROR_CODE,
					timeoutErrorCode: 'benchmarking_insight_timeout',
					failedErrorCode: 'benchmarking_insight_failed',
				} );
			}
	),
};

const baseReducer = createReducer(
	(
		state: BenchmarkingState,
		{
			type,
			payload,
		}: {
			type: string;
			payload: BenchmarkingDataParams & {
				insight?: BenchmarkingInsight | null;
				interactionID?: string;
				part?: BenchmarkingInsightPart;
				vote?: SentBenchmarkingInsightVote;
			};
		}
	) => {
		switch ( type ) {
			case CLEAR_BENCHMARKING_DATA: {
				const { startDate, endDate } = payload;
				delete state.benchmarkingData[ `${ startDate }::${ endDate }` ];
				break;
			}

			case RECEIVE_BENCHMARKING_INSIGHT: {
				const { insight, startDate, endDate } = payload;
				state.benchmarkingInsights[ `${ startDate }::${ endDate }` ] =
					insight ?? null;
				break;
			}

			case CLEAR_BENCHMARKING_INSIGHT: {
				const { startDate, endDate } = payload;
				delete state.benchmarkingInsights[
					`${ startDate }::${ endDate }`
				];
				break;
			}

			case SET_SENT_BENCHMARKING_INSIGHT_VOTE: {
				const { interactionID, part, vote } = payload;
				if ( interactionID && part && vote ) {
					state.sentBenchmarkingInsightVotes[
						`${ interactionID }::${ part }`
					] = vote;
				}
				break;
			}

			default:
				break;
		}
	}
);

const baseResolvers = {
	*getBenchmarkingData(
		startDate: string,
		endDate: string
	): Generator< unknown, void, unknown > {
		const registry = ( yield commonActions.getRegistry() ) as Registry;

		if (
			registry
				.select( MODULES_ANALYTICS_4 )
				.getBenchmarkingData( startDate, endDate ) !== undefined
		) {
			return;
		}

		const referenceDate: string = registry
			.select( CORE_USER )
			.getReferenceDate();

		yield fetchGetBenchmarkingDataStore.actions.fetchGetBenchmarkingData(
			startDate,
			endDate,
			{ cacheTTL: getBenchmarkingDataCacheTTL( endDate, referenceDate ) }
		);
	},

	*getBenchmarkingInsight(
		startDate: string,
		endDate: string
	): Generator< unknown, void, unknown > {
		const registry = ( yield commonActions.getRegistry() ) as Registry;

		if (
			registry
				.select( MODULES_ANALYTICS_4 )
				.getBenchmarkingInsight( startDate, endDate ) !== undefined
		) {
			return;
		}

		yield clearSelectorError( 'getBenchmarkingInsight', [
			startDate,
			endDate,
		] );

		// The insight is written from the request that the benchmarking
		// response for the same dates carries, so a failed generation never
		// costs the panel its numbers.
		const benchmarkingResponse = ( yield commonActions.await(
			registry
				.resolveSelect( MODULES_ANALYTICS_4 )
				.getBenchmarkingData( startDate, endDate )
		) ) as DecodedBenchmarkingResponse | undefined;

		// A response without a payload has no insight to request. Either the
		// feature is off, or the range has no key factor cards: it is shorter
		// than 7 days, the history doesn't cover the period before it, or the
		// site has low traffic. Or the range is longer than 364 days, neither
		// period had a visit, or the request for the response failed.
		if ( ! benchmarkingResponse?.insightPayload ) {
			yield baseActions.receiveBenchmarkingInsight( null, {
				startDate,
				endDate,
			} );
			return;
		}

		const outcome = ( yield {
			type: RESOLVE_BENCHMARKING_INSIGHT,
			payload: { payload: benchmarkingResponse.insightPayload },
		} ) as AIInsightOutcome< BenchmarkingInsight >;

		if ( 'insight' in outcome ) {
			yield baseActions.receiveBenchmarkingInsight( outcome.insight, {
				startDate,
				endDate,
			} );
			return;
		}

		yield baseActions.receiveBenchmarkingInsight( null, {
			startDate,
			endDate,
		} );

		yield setErrorForSelector( outcome.error, 'getBenchmarkingInsight', [
			startDate,
			endDate,
		] );
	},
};

const baseSelectors = {
	/**
	 * Gets the decoded benchmarking response for a date range.
	 *
	 * @since 1.190.0
	 * @since 1.191.0 Returns `visits` and `keyFactors` in place of `visitors`, `dimensions`, and `contextualData`.
	 *
	 * @param {Object} state     The data store's state.
	 * @param {string} startDate The first day of the date range, as `YYYY-MM-DD`.
	 * @param {string} endDate   The last day of the date range, as `YYYY-MM-DD`.
	 * @return {(Object|undefined)} The decoded response with `visits`, `dailyTraffic`, and `keyFactors`, or `undefined` while the store has none, like during the request or after it fails.
	 */
	getBenchmarkingData(
		state: BenchmarkingState,
		startDate: string,
		endDate: string
	): DecodedBenchmarkingResponse | undefined {
		return state.benchmarkingData[ `${ startDate }::${ endDate }` ];
	},

	/**
	 * Checks whether a request for the benchmarking response of a date range is in progress.
	 *
	 * @since 1.190.0
	 *
	 * @param {Object} state     The data store's state.
	 * @param {string} startDate The first day of the date range, as `YYYY-MM-DD`.
	 * @param {string} endDate   The last day of the date range, as `YYYY-MM-DD`.
	 * @return {boolean} `true` from the start of the request until the store has the decoded response or the error, otherwise `false`.
	 */
	isLoadingBenchmarkingData: createRegistrySelector(
		( select: Select ) =>
			(
				_state: BenchmarkingState,
				startDate: string,
				endDate: string
			): boolean =>
				select( MODULES_ANALYTICS_4 ).isFetchingGetBenchmarkingData(
					startDate,
					endDate
				)
	),

	/**
	 * Gets the generated insight of the benchmarking response for a date
	 * range.
	 *
	 * The first call for a date range waits for the benchmarking response,
	 * then asks the Site Kit service for the insight that the response's
	 * request describes, and waits until it arrives. Read the error that
	 * stopped it with
	 * `getErrorForSelector( 'getBenchmarkingInsight', [ startDate, endDate ] )`.
	 *
	 * @since 1.194.0
	 *
	 * @param {Object} state     The data store's state.
	 * @param {string} startDate The first day of the date range, as `YYYY-MM-DD`.
	 * @param {string} endDate   The last day of the date range, as `YYYY-MM-DD`.
	 * @return {(Object|null|undefined)} The insight, with `scenario`, `analysis`, `driver`, `interactionID` and `modelVersion`; null when there is none to show, because the response has no insight to request or the request failed; or `undefined` while it loads.
	 */
	getBenchmarkingInsight(
		state: BenchmarkingState,
		startDate: string,
		endDate: string
	): BenchmarkingInsight | null | undefined {
		return state.benchmarkingInsights[ `${ startDate }::${ endDate }` ];
	},

	/**
	 * Gets the vote this page load sent on a part of the benchmarking
	 * insight.
	 *
	 * @since 1.194.0
	 *
	 * @param {Object} state         The data store's state.
	 * @param {string} interactionID The ID of the generation that wrote the insight.
	 * @param {string} part          The part of the insight: `analysis` or `driver`.
	 * @return {(Object|null)} The vote, with its `direction` and `hasSentReason`, or null when this load sent none.
	 */
	getSentBenchmarkingInsightVote(
		state: BenchmarkingState,
		interactionID: string,
		part: BenchmarkingInsightPart
	): SentBenchmarkingInsightVote | null {
		return (
			state.sentBenchmarkingInsightVotes[
				`${ interactionID }::${ part }`
			] ?? null
		);
	},

	/**
	 * Gets the current user's vote on a part of the benchmarking insight.
	 *
	 * The vote is the one this page load sent, or the one
	 * `voteOnBenchmarkingInsight()` keeps for two days, once the Site Kit
	 * service accepted it.
	 *
	 * @since 1.194.0
	 *
	 * @param {Object} state         The data store's state.
	 * @param {string} interactionID The ID of the generation that wrote the insight.
	 * @param {string} part          The part of the insight: `analysis` or `driver`.
	 * @return {(string|null|undefined)} The vote, `up` or `down`. It is null when the user has no vote on the part, and `undefined` while the dismissed items load.
	 */
	getBenchmarkingInsightVote: createRegistrySelector(
		( select: Select ) =>
			(
				state: BenchmarkingState,
				interactionID: string,
				part: BenchmarkingInsightPart
			): VoteDirection | null | undefined =>
				state.sentBenchmarkingInsightVotes[
					`${ interactionID }::${ part }`
				]?.direction ??
				getVoteFromDismissedItems( select, ( direction ) =>
					getBenchmarkingInsightVoteSlug(
						interactionID,
						part,
						direction
					)
				)
	),
};

const store = combineStores(
	fetchGetBenchmarkingDataStore,
	fetchSubmitBenchmarkingInsightStore,
	fetchGetBenchmarkingInsightOperationStore,
	fetchSubmitBenchmarkingInsightFeedbackStore,
	{
		initialState: baseInitialState,
		actions: baseActions,
		controls: baseControls,
		reducer: baseReducer,
		resolvers: baseResolvers,
		selectors: baseSelectors,
	}
);

export default store;
