/**
 * `modules/analytics-4` data store: conversion insights.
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
import { actions as errorStoreActions } from '@/js/googlesitekit/data/create-error-store';
import { createFetchStore } from '@/js/googlesitekit/data/create-fetch-store';
import { createValidatedAction } from '@/js/googlesitekit/data/utils';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { getVoteFromDismissedItems } from '@/js/googlesitekit/datastore/util/votes';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { DAY_IN_SECONDS, isValidDateString } from '@/js/util';
import { ErrorObject } from '@/js/util/errors';
import { getLocale } from '@/js/util/i18n';
import { MODULES_ANALYTICS_4 } from './constants';
import { ConversionInsight } from './types';
import {
	AIInsightOperationResponse,
	AIInsightOutcome,
	AIInsightSubmitResponse,
	resolveAIInsight,
} from './utils/ai-insight';

const { clearSelectorError, setErrorForSelector } = errorStoreActions;

const RESOLVE_CONVERSION_INSIGHT = 'RESOLVE_CONVERSION_INSIGHT';
const RECEIVE_CONVERSION_INSIGHT = 'RECEIVE_CONVERSION_INSIGHT';
const SET_SENT_CONVERSION_INSIGHT_VOTE = 'SET_SENT_CONVERSION_INSIGHT_VOTE';

/**
 * The code of the error the store records when the insight is still being
 * generated as it stops waiting for it.
 *
 * @since n.e.x.t
 */
export const ERROR_CODE_CONVERSION_INSIGHT_TIMEOUT =
	'conversion_insight_timeout';

interface ConversionInsightParams {
	/** The goal type of the widget: `lead` or `ecommerce`. */
	goalType: GoalType;
	/** The tab of the widget, or an empty string for the whole widget. */
	tabID: string;
	/** The last day of the period, as `YYYY-MM-DD`. */
	endDate: string;
}

interface SentConversionInsightVote {
	/** The direction of the vote: `up` or `down`. */
	direction: VoteDirection;
	/** Whether a reason went to the service after the vote. */
	hasSentReason: boolean;
}

interface ConversionInsightsState {
	/** The insight for each goal type, tab and end date, or null when there is none to show. */
	conversionInsights: Record< string, ConversionInsight | null >;
	/** The vote this page load sent on each insight, by the insight's `interactionID`. */
	sentConversionInsightVotes: Record< string, SentConversionInsightVote >;
}

interface VotableConversionInsight extends ConversionInsight {
	/** The ID of the generation that wrote the insight. */
	interactionID: string;
	/** The scenario of that generation, which the vote sends unchanged. */
	scenario: string;
}

interface ConversionInsightFeedback {
	/** The ID of the generation that wrote the insight. */
	interactionID: string;
	/** The scenario of that generation, as the insight has it. */
	scenario: string;
	/** `POSITIVE` for a thumbs up, or `NEGATIVE` for a thumbs down. */
	sentiment: 'POSITIVE' | 'NEGATIVE';
	/** The service's codes of the reasons chosen after the vote, if any. */
	reasons?: string[];
}

interface ConversionInsightVoteResult {
	/** The datapoint's answer, or `undefined` when the request fails. */
	response?: { success: true };
	/** The error of the request, or `undefined` when it succeeds. */
	error?: ErrorObject;
}

type ConversionInsightsAction =
	| {
			type: typeof RECEIVE_CONVERSION_INSIGHT;
			payload: {
				insight: ConversionInsight | null;
				params: ConversionInsightParams;
			};
	  }
	| {
			type: typeof SET_SENT_CONVERSION_INSIGHT_VOTE;
			payload: { interactionID: string; vote: SentConversionInsightVote };
	  };

/**
 * Throws an error when the goal type, the tab or the end date of an insight
 * is not one the datapoint accepts.
 *
 * @since 1.193.0
 *
 * @param {Object} params          The insight's parameters.
 * @param {string} params.goalType The goal type: `lead` or `ecommerce`.
 * @param {string} params.tabID    The tab, or an empty string for the whole widget.
 * @param {string} params.endDate  The last day of the period, as `YYYY-MM-DD`.
 * @return {void}
 */
function validateConversionInsightParams( {
	goalType,
	tabID,
	endDate,
}: Partial< ConversionInsightParams > = {} ) {
	invariant(
		Object.values( GOAL_TYPES ).includes( goalType as GoalType ),
		'goalType must be lead or ecommerce.'
	);
	invariant( typeof tabID === 'string', 'tabID must be a string.' );
	invariant( isValidDateString( endDate ), 'endDate must be a valid date.' );
}

/**
 * Throws an error when an insight lacks a field that a vote on it sends.
 *
 * @since n.e.x.t
 *
 * @param {Object} insight               The insight, or the fields of a vote on it.
 * @param {string} insight.interactionID The ID of the generation that wrote the insight.
 * @param {string} insight.scenario      The scenario of that generation.
 * @return {void}
 */
function validateVotableConversionInsight( {
	interactionID,
	scenario,
}: Partial< Pick< ConversionInsight, 'interactionID' | 'scenario' > > = {} ) {
	invariant( interactionID, 'interactionID is required.' );
	invariant( scenario, 'scenario is required.' );
}

/**
 * Gets the key of the insight of a goal type, tab and end date in the store's
 * state.
 *
 * @since 1.193.0
 *
 * @param {Object} params          The insight's parameters.
 * @param {string} params.goalType The goal type: `lead` or `ecommerce`.
 * @param {string} params.tabID    The tab, or an empty string for the whole widget.
 * @param {string} params.endDate  The last day of the period, as `YYYY-MM-DD`.
 * @return {string} The key.
 */
function getStateKey( { goalType, tabID, endDate }: ConversionInsightParams ) {
	// A tab is a form ID or an event provider, which can contain any
	// character, so the parts are kept apart as a list.
	return JSON.stringify( [ goalType, tabID, endDate ] );
}

/**
 * Gets the key of the entry the store keeps for an insight in the storage of
 * the API cache.
 *
 * `API.set()` clears every key that starts with the name of the datapoint it
 * wrote to, so the entry has a group of its own rather than one that starts
 * with `conversion-insights`. The key has the user's locale, so a change of
 * language asks for an insight in the new language.
 *
 * @since 1.193.0
 *
 * @param {Object} params          The insight's parameters.
 * @param {string} params.goalType The goal type: `lead` or `ecommerce`.
 * @param {string} params.tabID    The tab, or an empty string for the whole widget.
 * @param {string} params.endDate  The last day of the period, as `YYYY-MM-DD`.
 * @return {string} The key.
 */
function getInsightCacheKey( {
	goalType,
	tabID,
	endDate,
}: ConversionInsightParams ): string {
	return createCacheKey(
		'modules',
		MODULE_SLUG_ANALYTICS_4,
		'conversion-generated-insight',
		{ goalType, tabID, endDate, locale: getLocale() }
	);
}

/**
 * Gets the slug of the dismissed item that keeps the current user's vote on
 * a Site Goals insight.
 *
 * @since n.e.x.t
 *
 * @param {string} interactionID The ID of the generation that wrote the insight.
 * @param {string} direction     The vote's direction: `up` or `down`.
 * @return {string} The slug.
 */
function getConversionInsightVoteSlug(
	interactionID: string,
	direction: VoteDirection
): string {
	return `conversion-insight-vote-${ interactionID }-${ direction }`;
}

const fetchSubmitConversionInsightStore = createFetchStore( {
	baseName: 'submitConversionInsight',
	controlCallback: ( {
		goalType,
		tabID,
		endDate,
	}: ConversionInsightParams ): Promise<
		AIInsightSubmitResponse< ConversionInsight >
	> =>
		set( 'modules', MODULE_SLUG_ANALYTICS_4, 'conversion-insights', {
			goalType,
			tab: tabID,
			endDate,
		} ),
	argsToParams: ( goalType: GoalType, tabID: string, endDate: string ) => ( {
		goalType,
		tabID,
		endDate,
	} ),
	validateParams: validateConversionInsightParams,
} );

const fetchGetConversionInsightOperationStore = createFetchStore( {
	baseName: 'getConversionInsightOperation',
	controlCallback: ( {
		operationID,
	}: {
		operationID: string;
	} ): Promise< AIInsightOperationResponse< ConversionInsight > > =>
		// The operation changes while its ID stays the same, so its state
		// must never come from the API cache.
		get(
			'modules',
			MODULE_SLUG_ANALYTICS_4,
			'conversion-insights',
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

const fetchSubmitConversionInsightFeedbackStore = createFetchStore( {
	baseName: 'submitConversionInsightFeedback',
	controlCallback: ( {
		interactionID,
		scenario,
		sentiment,
		reasons,
	}: ConversionInsightFeedback ): Promise< { success: true } > =>
		set(
			'modules',
			MODULE_SLUG_ANALYTICS_4,
			'conversion-insights-feedback',
			{ interactionID, scenario, sentiment, reasons }
		),
	argsToParams: ( feedback: ConversionInsightFeedback ) => feedback,
	validateParams: validateVotableConversionInsight,
	isAction: true,
} ) as {
	actions: {
		fetchSubmitConversionInsightFeedback: (
			feedback: ConversionInsightFeedback
		) => unknown;
	};
};

const baseInitialState: ConversionInsightsState = {
	conversionInsights: {},
	sentConversionInsightVotes: {},
};

const baseActions = {
	/**
	 * Stores the generated Site Goals insight of a goal type, tab and end
	 * date.
	 *
	 * @since 1.193.0
	 *
	 * @param {(Object|null)} insight         The insight, or null when there is none to show.
	 * @param {Object}        params          The insight's parameters.
	 * @param {string}        params.goalType The goal type: `lead` or `ecommerce`.
	 * @param {string}        params.tabID    The tab, or an empty string for the whole widget.
	 * @param {string}        params.endDate  The last day of the period, as `YYYY-MM-DD`.
	 * @return {Object} Redux-style action.
	 */
	receiveConversionInsight(
		insight: ConversionInsight | null,
		params: ConversionInsightParams
	) {
		invariant(
			insight === null || isPlainObject( insight ),
			'insight must be an object or null.'
		);
		validateConversionInsightParams( params );

		return {
			type: RECEIVE_CONVERSION_INSIGHT,
			payload: { insight, params },
		};
	},

	/**
	 * Sends the current user's vote on a Site Goals insight to the Site Kit
	 * service.
	 *
	 * It sends one vote on an insight in each page load, then one reason, in
	 * the vote's direction. It sends no vote where one is kept, or while the
	 * dismissed items load. The sent vote stays in the store until the next
	 * load, also when the vote fails, so `getConversionInsightVote()` returns
	 * it from the start of the request.
	 *
	 * Once the service accepts a vote, the vote is kept for two days as a
	 * dismissed item, which `getConversionInsightVote()` reads. The item hides
	 * nothing. A vote with a reason writes the item only when none is stored
	 * yet, such as after a failed vote. Where the dismissed items after the
	 * write still have the other direction's item, such as one that another
	 * browser tab kept, that item is removed.
	 *
	 * @since n.e.x.t
	 *
	 * @param {Object} insight   The insight, with its `interactionID` and `scenario`.
	 * @param {string} direction The vote's direction: `up` or `down`.
	 * @param {string} [reason]  Optional. The service's code of the reason chosen after the vote, such as `SAVED_TIME`.
	 * @return {Object} Object with `response` and `error`, or an empty object when it sends nothing.
	 */
	voteOnConversionInsight: createValidatedAction(
		( insight: VotableConversionInsight, direction: VoteDirection ) => {
			validateVotableConversionInsight( insight );
			invariant(
				direction === VOTE_DIRECTION_UP ||
					direction === VOTE_DIRECTION_DOWN,
				'direction must be up or down.'
			);
		},
		function* (
			{ interactionID, scenario }: VotableConversionInsight,
			direction: VoteDirection,
			reason?: string
		): Generator< unknown, ConversionInsightVoteResult, unknown > {
			const registry = ( yield commonActions.getRegistry() ) as Registry;
			const { getConversionInsightVote, getSentConversionInsightVote } =
				registry.select( MODULES_ANALYTICS_4 );

			if ( reason ) {
				const sentVote = getSentConversionInsightVote( interactionID );

				if (
					sentVote?.direction !== direction ||
					sentVote.hasSentReason
				) {
					return {};
				}
			} else if ( getConversionInsightVote( interactionID ) !== null ) {
				return {};
			}

			yield {
				type: SET_SENT_CONVERSION_INSIGHT_VOTE,
				payload: {
					interactionID,
					vote: { direction, hasSentReason: !! reason },
				},
			};

			const { response, error } =
				( yield fetchSubmitConversionInsightFeedbackStore.actions.fetchSubmitConversionInsightFeedback(
					{
						interactionID,
						scenario,
						sentiment:
							direction === VOTE_DIRECTION_UP
								? 'POSITIVE'
								: 'NEGATIVE',
						reasons: reason ? [ reason ] : undefined,
					}
				) ) as ConversionInsightVoteResult;

			const slug = getConversionInsightVoteSlug(
				interactionID,
				direction
			);

			if (
				! error &&
				! registry.select( CORE_USER ).isItemDismissed( slug )
			) {
				yield commonActions.await(
					registry.dispatch( CORE_USER ).dismissItem( slug, {
						expiresInSeconds: 2 * DAY_IN_SECONDS,
					} )
				);

				const otherSlug = getConversionInsightVoteSlug(
					interactionID,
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
	[ RESOLVE_CONVERSION_INSIGHT ]: createRegistryControl(
		( registry: Registry ) =>
			( { payload }: { payload: ConversionInsightParams } ) => {
				const { goalType, tabID, endDate } = payload;
				const {
					fetchSubmitConversionInsight,
					fetchGetConversionInsightOperation,
					clearSelectorError: clearError,
				} = registry.dispatch( MODULES_ANALYTICS_4 );

				return resolveAIInsight< ConversionInsight >( {
					// The store reports the outcome as the error of
					// `getConversionInsight()`, not as the error of each
					// request.
					submit: async () => {
						const result = await fetchSubmitConversionInsight(
							goalType,
							tabID,
							endDate
						);
						await clearError( 'submitConversionInsight', [
							goalType,
							tabID,
							endDate,
						] );

						return result;
					},
					readOperation: async ( operationID: string ) => {
						const result = await fetchGetConversionInsightOperation(
							operationID
						);
						await clearError( 'getConversionInsightOperation', [
							operationID,
						] );

						return result;
					},
					cacheKey: getInsightCacheKey( payload ),
					invalidResponseErrorCode:
						'invalid_conversion_insight_response',
					timeoutErrorCode: ERROR_CODE_CONVERSION_INSIGHT_TIMEOUT,
					failedErrorCode: 'conversion_insight_failed',
				} );
			}
	),
};

const baseReducer = createReducer(
	(
		state: ConversionInsightsState,
		{ type, payload }: ConversionInsightsAction
	) => {
		switch ( type ) {
			case RECEIVE_CONVERSION_INSIGHT: {
				state.conversionInsights[ getStateKey( payload.params ) ] =
					payload.insight;
				break;
			}

			case SET_SENT_CONVERSION_INSIGHT_VOTE: {
				state.sentConversionInsightVotes[ payload.interactionID ] =
					payload.vote;
				break;
			}

			default:
				break;
		}
	}
);

const baseResolvers = {
	*getConversionInsight(
		goalType: GoalType,
		tabID: string,
		endDate: string
	): Generator< unknown, void, unknown > {
		const registry = ( yield commonActions.getRegistry() ) as Registry;

		try {
			validateConversionInsightParams( { goalType, tabID, endDate } );
		} catch {
			// A component may select the insight before it knows its tab or
			// end date. Nothing is read or sent, and the insight stays
			// `undefined` until it selects it with ones the datapoint accepts.
			return;
		}

		if (
			registry
				.select( MODULES_ANALYTICS_4 )
				.getConversionInsight( goalType, tabID, endDate ) !== undefined
		) {
			return;
		}

		yield clearSelectorError( 'getConversionInsight', [
			goalType,
			tabID,
			endDate,
		] );

		const params = { goalType, tabID, endDate };

		const outcome = ( yield {
			type: RESOLVE_CONVERSION_INSIGHT,
			payload: params,
		} ) as AIInsightOutcome< ConversionInsight >;

		if ( 'insight' in outcome ) {
			yield baseActions.receiveConversionInsight(
				outcome.insight,
				params
			);
			return;
		}

		// The error is stored first, so whoever reads the null insight can
		// already read the error that caused it.
		yield setErrorForSelector( outcome.error, 'getConversionInsight', [
			goalType,
			tabID,
			endDate,
		] );

		yield baseActions.receiveConversionInsight( null, params );
	},
};

const baseSelectors = {
	/**
	 * Gets the generated Site Goals insight of a widget, or of one of its
	 * tabs.
	 *
	 * The first call for a goal type, tab and end date reads the insight
	 * from the browser cache, or asks the Site Kit service for it and waits
	 * until it arrives. Read the error that stopped it with
	 * `getErrorForSelector( 'getConversionInsight', [ goalType, tabID, endDate ] )`.
	 *
	 * @since 1.193.0
	 *
	 * @param {Object} state    The data store's state.
	 * @param {string} goalType The goal type of the widget: `lead` or `ecommerce`.
	 * @param {string} tabID    The tab of the widget, or an empty string for the whole widget.
	 * @param {string} endDate  The last day of the period, as `YYYY-MM-DD`.
	 * @return {(Object|null|undefined)} The insight, with `interactionID`, `scenario`, `code`, `text` and `actionableRecommendation`; null when there is none to show, because the service had nothing to say, the request failed or took too long; or `undefined` while it loads.
	 */
	getConversionInsight(
		state: ConversionInsightsState,
		goalType: GoalType,
		tabID: string,
		endDate: string
	): ConversionInsight | null | undefined {
		return state.conversionInsights[
			getStateKey( { goalType, tabID, endDate } )
		];
	},

	/**
	 * Checks whether the generated Site Goals insight of a widget, or of one
	 * of its tabs, is still loading.
	 *
	 * The insight loads while `getConversionInsight()` resolves it: from the
	 * first request until it arrives or the store gives up, through every
	 * wait between two reads of the operation that generates it. Checking
	 * it sends no request.
	 *
	 * @since 1.193.0
	 *
	 * @param {Object} state    The data store's state.
	 * @param {string} goalType The goal type of the widget: `lead` or `ecommerce`.
	 * @param {string} tabID    The tab of the widget, or an empty string for the whole widget.
	 * @param {string} endDate  The last day of the period, as `YYYY-MM-DD`.
	 * @return {boolean} True while the insight loads, false before its first request and once it or a failure is stored.
	 */
	isLoadingConversionInsight: createRegistrySelector(
		( select: Select ) =>
			(
				state: ConversionInsightsState,
				goalType: GoalType,
				tabID: string,
				endDate: string
			): boolean =>
				select( MODULES_ANALYTICS_4 ).isResolving(
					'getConversionInsight',
					[ goalType, tabID, endDate ]
				)
	),

	/**
	 * Gets the vote this page load sent on a Site Goals insight.
	 *
	 * @since n.e.x.t
	 *
	 * @param {Object} state         The data store's state.
	 * @param {string} interactionID The ID of the generation that wrote the insight.
	 * @return {(Object|null)} The vote, with its `direction` and `hasSentReason`, or null when this load sent none.
	 */
	getSentConversionInsightVote(
		state: ConversionInsightsState,
		interactionID: string
	): SentConversionInsightVote | null {
		return state.sentConversionInsightVotes[ interactionID ] ?? null;
	},

	/**
	 * Gets the current user's vote on a Site Goals insight.
	 *
	 * The vote is the one this page load sent, or the one
	 * `voteOnConversionInsight()` keeps for two days, once the Site Kit service
	 * accepted it.
	 *
	 * @since n.e.x.t
	 *
	 * @param {Object} state         The data store's state.
	 * @param {string} interactionID The ID of the generation that wrote the insight.
	 * @return {(string|null|undefined)} The vote, `up` or `down`. It is null when the user has no vote on the insight, and `undefined` while the dismissed items load.
	 */
	getConversionInsightVote: createRegistrySelector(
		( select: Select ) =>
			(
				state: ConversionInsightsState,
				interactionID: string
			): VoteDirection | null | undefined =>
				state.sentConversionInsightVotes[ interactionID ]?.direction ??
				getVoteFromDismissedItems( select, ( direction ) =>
					getConversionInsightVoteSlug( interactionID, direction )
				)
	),
};

const store = combineStores(
	fetchSubmitConversionInsightStore,
	fetchGetConversionInsightOperationStore,
	fetchSubmitConversionInsightFeedbackStore,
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
