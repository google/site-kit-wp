/**
 * Site Goals test utility functions.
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
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { SITE_GOALS_BREAKDOWN_CONFIG_BY_GOAL_TYPE } from '@/js/modules/analytics-4/components/site-goals/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import {
	MODULES_ANALYTICS_4,
	SITE_GOALS_WIDGET_EVENTS,
} from '@/js/modules/analytics-4/datastore/constants';
import { ReportOptions } from '@/js/modules/analytics-4/datastore/types';
import { getPreviousDate } from '@/js/util';

// The datapoint that asks for a Site Goals insight, and reads its generation.
// It ends on `(\?|$)`, so it never matches `conversion-insights-feedback`.
export const conversionInsightsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights(\\?|$)'
);

// The datapoint that takes each vote on a Site Goals insight.
export const conversionInsightsFeedbackEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
);

/**
 * Builds the options of the report that counts a goal type's conversion events
 * in the selected date range.
 *
 * @since 1.190.0
 *
 * @param {WPDataRegistry} registry Test registry whose selected date range the report covers.
 * @param {GoalType}       goalType Goal type whose conversion events the report counts.
 * @return {ReportOptions} The report options.
 */
export function buildSiteGoalsEventCountReportOptions(
	registry: WPDataRegistry,
	goalType: GoalType
): ReportOptions {
	const { startDate, endDate } = registry
		.select( CORE_USER )
		.getDateRangeDates( { compare: false } );

	return {
		startDate,
		endDate,
		metrics: [ { name: 'eventCount' } ],
		dimensionFilters: {
			eventName: {
				filterType: 'inListFilter',
				value: SITE_GOALS_WIDGET_EVENTS[ goalType ],
			},
		},
		reportID: `analytics-4_site-goals_events-in-date-range_${ goalType }`,
	};
}

/**
 * Stores a finished event count report for the selected date range, so the code
 * under test reads it without a request.
 *
 * @since 1.190.0
 *
 * @param {WPDataRegistry} registry   Test registry whose selected date range the report covers.
 * @param {GoalType}       goalType   Goal type whose conversion events the report counts.
 * @param {string}         eventCount Total the report returns, as the string Analytics sends, e.g. `'12'`, not `12`.
 * @return {void}
 */
export function seedSiteGoalsEventCountReport(
	registry: WPDataRegistry,
	goalType: GoalType,
	eventCount: string
): void {
	const options = buildSiteGoalsEventCountReportOptions( registry, goalType );

	registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
		{
			rows: [ { metricValues: [ { value: eventCount } ] } ],
			totals: [ { metricValues: [ { value: eventCount } ] } ],
		},
		{ options }
	);
	registry
		.dispatch( MODULES_ANALYTICS_4 )
		.finishResolution( 'getReport', [ options ] );
}

/**
 * Builds the options of the discovery report that lists a goal type's breakdown
 * values, with the event scoping its breakdown config sets.
 *
 * @since 1.192.0
 * @since n.e.x.t Read the dimension and the events from the goal type's breakdown config.
 *
 * @param {WPDataRegistry} registry Test registry whose reference date ends the 90-day discovery window.
 * @param {GoalType}       goalType Goal type whose breakdown dimension the report groups by.
 * @return {ReportOptions} The report options.
 */
export function buildSiteGoalsBreakdownValuesReportOptions(
	registry: WPDataRegistry,
	goalType: GoalType
): ReportOptions {
	const { customDimension: customDimensionSlug, eventNames } =
		SITE_GOALS_BREAKDOWN_CONFIG_BY_GOAL_TYPE[ goalType ];
	const dimension = `customEvent:${ customDimensionSlug }`;
	const endDate = registry.select( CORE_USER ).getReferenceDate();

	return {
		startDate: getPreviousDate( endDate, 90 ),
		endDate,
		dimensions: [ dimension ],
		dimensionFilters: {
			[ dimension ]: {
				filterType: 'emptyFilter',
				notExpression: true,
			},
			...( eventNames.length
				? {
						eventName: {
							filterType: 'inListFilter',
							value: eventNames,
						},
				  }
				: {} ),
		},
		metrics: [ { name: 'eventCount' } ],
		orderby: [ { metric: { metricName: 'eventCount' }, desc: true } ],
		reportID: `analytics-4_site-goals-breakdown_values_${ customDimensionSlug }`,
	};
}

interface SeedSiteGoalsBreakdownValuesReportOptions {
	/** Event count of each row, as the string Analytics sends, in the order of the values. A row without one counts `'1'`. */
	eventCounts?: string[];
}

/**
 * Stores a finished discovery report listing a goal type's breakdown values,
 * so the code under test reads them without a request.
 *
 * @since 1.192.0
 * @since n.e.x.t Added the `eventCounts` option.
 *
 * @param {WPDataRegistry} registry              Test registry whose reference date ends the 90-day discovery window.
 * @param {GoalType}       goalType              Goal type whose breakdown dimension the report groups by.
 * @param {Array<string>}  values                Breakdown values the report returns, e.g. form IDs or provider slugs.
 * @param {Object}         [options]             Optional. The report options.
 * @param {Array<string>}  [options.eventCounts] Optional. Event count of each row, in the order of the values, e.g. `[ '12', '3' ]`. A row without one counts `'1'`.
 * @return {void}
 */
export function seedSiteGoalsBreakdownValuesReport(
	registry: WPDataRegistry,
	goalType: GoalType,
	values: string[],
	{ eventCounts = [] }: SeedSiteGoalsBreakdownValuesReportOptions = {}
): void {
	const options = buildSiteGoalsBreakdownValuesReportOptions(
		registry,
		goalType
	);

	registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
		{
			rows: values.map( ( value, index ) => ( {
				dimensionValues: [ { value } ],
				metricValues: [ { value: eventCounts[ index ] ?? '1' } ],
			} ) ),
		},
		{ options }
	);
	registry
		.dispatch( MODULES_ANALYTICS_4 )
		.finishResolution( 'getReport', [ options ] );
}

/**
 * Sets up both Site Goals widgets with the breakdown dimensions, and the lead
 * generation widget with breakdown values, so it shows breakdown tabs.
 *
 * @since 1.192.0
 *
 * @param {WPDataRegistry} registry            Test registry whose reference date ends the 90-day discovery window.
 * @param {Array<string>}  leadBreakdownValues Form IDs the lead breakdown values report returns.
 * @return {void}
 */
export function provideSiteGoalsBreakdownInUse(
	registry: WPDataRegistry,
	leadBreakdownValues: string[]
): void {
	registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSiteGoalsSettings( {
		activeWidgets: [ GOAL_TYPES.ECOMMERCE, GOAL_TYPES.LEAD ],
	} );
	registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
		propertyID: '12345',
		availableCustomDimensions: [
			'googlesitekit_event_provider',
			'googlesitekit_form_id',
		],
		detectedEvents: [ 'purchase', 'contact' ],
	} );
	seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.ECOMMERCE, [] );
	seedSiteGoalsBreakdownValuesReport(
		registry,
		GOAL_TYPES.LEAD,
		leadBreakdownValues
	);
}
