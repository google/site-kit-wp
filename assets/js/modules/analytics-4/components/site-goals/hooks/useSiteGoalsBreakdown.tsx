/**
 * Site Goals breakdown hook.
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
import { useMemo, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Select, useInViewSelect } from 'googlesitekit-data';
import {
	SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE,
	SITE_GOALS_BREAKDOWN_OTHER_SOURCES_TAB_ID,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';

export interface SiteGoalsBreakdown {
	breakdownDimension: string;
	breakdownValues: string[] | undefined;
	hasBreakdownTabs: boolean;
	activeTabID: string;
	/** `activeTabID`, or `undefined` while it is not known yet whether the widget has tabs. */
	knownActiveTabID: string | undefined;
	setSelectedTab: ( tabID: string ) => void;
	isOtherSourcesTab: boolean;
	hasOtherSources: boolean;
	otherSourcesCount: number;
	otherSourcesPreviousCount: number;
	breakdownFilter: Record< string, unknown > | undefined;
}

export interface UseSiteGoalsBreakdownOptions {
	detectionEventNames?: string[];
}

/**
 * Resolves the breakdown tab state for a Site Goals widget.
 *
 * @since 1.182.0
 * @since 1.187.0 Held every breakdown report back until the breakdown custom dimension exists on the property.
 * @since 1.190.0 Held every breakdown report back until plugin conversion tracking is enabled too.
 * @since 1.192.0 Stopped holding the breakdown reports back for plugin conversion tracking, so the tabs stay when it is switched off later.
 * @since 1.194.0 Added `knownActiveTabID`.
 * @since n.e.x.t Read the tab values from `getSiteGoalsBreakdownTabValues()`, so the goal type's breakdown config sets the events and the accepted values.
 *
 * @param {string} goalType                      The goal type whose breakdown to resolve.
 * @param {Object} [options]                     Optional. Detection options.
 * @param {Array}  [options.detectionEventNames] Optional. Events used to detect "Other sources" data.
 * @return {Object} The breakdown state.
 */
export function useSiteGoalsBreakdown(
	goalType: GoalType,
	{ detectionEventNames = [] }: UseSiteGoalsBreakdownOptions = {}
): SiteGoalsBreakdown {
	const breakdownDimension =
		SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE[ goalType ];

	// The tab structure (the values below and `hasUnattributedEvents`) is
	// evaluated over a fixed 90-day discovery window in the datastore, so it is
	// stable for the session — changing the dashboard date range never adds or
	// removes tabs, only the metrics follow the selected range. The tabs stay
	// when plugin conversion tracking is switched off after the breakdown was
	// in use, and `ConversionTrackingDisabledNotice` warns that the breakdown
	// has stopped updating.
	const breakdownValues = useInViewSelect(
		( select: Select ) =>
			select( MODULES_ANALYTICS_4 ).getSiteGoalsBreakdownTabValues(
				goalType
			),
		[ goalType ]
	) as string[] | undefined;

	const hasBreakdownValues = !! breakdownValues?.length;

	// Without tab values there is no "Other sources" tab, so its reports wait
	// for them, and for the dimension they are scoped by.
	const hasOtherSources =
		( useInViewSelect(
			( select: Select ) =>
				hasBreakdownValues
					? select( MODULES_ANALYTICS_4 ).hasUnattributedEvents(
							breakdownDimension,
							detectionEventNames,
							breakdownValues
					  )
					: undefined,
			[
				breakdownDimension,
				detectionEventNames,
				breakdownValues,
				hasBreakdownValues,
			]
		) as boolean | undefined ) ?? false;

	// The displayed Other sources count follows the selected date range; only
	// queried once the tab exists.
	const otherSourceCounts = useInViewSelect(
		( select: Select ) =>
			hasOtherSources
				? select( MODULES_ANALYTICS_4 ).getUnattributedEventCounts(
						breakdownDimension,
						detectionEventNames,
						breakdownValues
				  )
				: undefined,
		[
			breakdownDimension,
			detectionEventNames,
			breakdownValues,
			hasOtherSources,
		]
	) as { currentCount: number; previousCount: number } | undefined;

	const otherSourcesCount = otherSourceCounts?.currentCount ?? 0;
	const otherSourcesPreviousCount = otherSourceCounts?.previousCount ?? 0;

	const hasBreakdownTabs = hasBreakdownValues;
	const [ selectedTab, setSelectedTab ] = useState< string | null >( null );

	const activeTabID = selectedTab ?? breakdownValues?.[ 0 ] ?? '';

	// While the tabs load, `activeTabID` is an empty string, which can't be
	// told apart from a widget without tabs, so `knownActiveTabID` stays
	// `undefined` until it is known whether the widget has tabs. Otherwise the
	// insight notice would request the insight of the whole widget and then
	// the one of the first tab.
	const knownActiveTabID =
		breakdownValues === undefined ? undefined : activeTabID;

	const isOtherSourcesTab =
		activeTabID === SITE_GOALS_BREAKDOWN_OTHER_SOURCES_TAB_ID;

	const isBreakdownValueTab = hasBreakdownTabs && ! isOtherSourcesTab;

	// Scopes every section report to the selected value tab. The "Other sources"
	// tab has no server-side filter (its single metric comes from the
	// unattributed counts above), so no filter is produced for it.
	const breakdownFilter = useMemo( () => {
		if ( ! isBreakdownValueTab ) {
			return undefined;
		}

		return {
			[ `customEvent:${ breakdownDimension }` ]: activeTabID,
		};
	}, [ isBreakdownValueTab, activeTabID, breakdownDimension ] );

	return {
		breakdownDimension,
		breakdownValues,
		hasBreakdownTabs,
		activeTabID,
		knownActiveTabID,
		setSelectedTab,
		isOtherSourcesTab,
		hasOtherSources,
		otherSourcesCount,
		otherSourcesPreviousCount,
		breakdownFilter,
	};
}
