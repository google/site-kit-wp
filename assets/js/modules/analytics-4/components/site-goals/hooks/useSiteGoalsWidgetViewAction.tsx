/**
 * Site Goals widget view-action hook.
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
 * Internal dependencies
 */
import { Select, useInViewSelect, useSelect } from 'googlesitekit-data';
import {
	SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE,
	SITE_GOALS_BREAKDOWN_STATES,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import {
	GoalType,
	SiteGoalsBreakdownState,
} from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';

export type SiteGoalsWidgetViewAction =
	| 'view_widget'
	| 'view_widget_gathering_data'
	| 'view_widget_partial_data'
	| 'view_widget_breakdown';

/**
 * Resolves the Site Goals widget's current breakdown display state to a
 * single GA4 view action.
 *
 * The widget's header/tabs area is always in exactly one of four mutually
 * exclusive states, matching what is actually rendered: the "aggregated"
 * default (no breakdown tabs),
 * the "Gathering breakdown data" badge, the tabbed breakdown with a "Partial
 * data" badge, or the tabbed breakdown with the full selected date range
 * covered.
 *
 * @since 1.183.0
 * @since 1.190.0 Treated a breakdown without plugin conversion tracking as not enabled.
 * @since 1.192.0 Reported the tabbed breakdown while plugin conversion tracking is off and the tabs stay.
 * @since n.e.x.t Took the goal type, and picked the view action from its breakdown state.
 *
 * @param {GoalType} goalType The goal type of the widget.
 * @return {(SiteGoalsWidgetViewAction|undefined)} The resolved view action, or `undefined` while resolving and while the widget shows the removal notice.
 */
export function useSiteGoalsWidgetViewAction(
	goalType: GoalType
): SiteGoalsWidgetViewAction | undefined {
	const breakdownDimension =
		SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE[ goalType ];

	// The view event is only sent once the widget is in view, so the state
	// waits for it, rather than request the widget's event report earlier.
	const breakdownState = useInViewSelect(
		( select: Select ) =>
			select( MODULES_ANALYTICS_4 ).getSiteGoalsBreakdownState(
				goalType
			),
		[ goalType ]
	) as SiteGoalsBreakdownState | undefined;

	// A widget keeps its tabs when plugin conversion tracking is switched off
	// later, so a paused breakdown reports the tabbed view too.
	const hasBreakdownTabs =
		breakdownState === SITE_GOALS_BREAKDOWN_STATES.ACTIVE ||
		breakdownState === SITE_GOALS_BREAKDOWN_STATES.PAUSED;

	const isPartialData = useSelect(
		( select: Select ) =>
			hasBreakdownTabs
				? select( MODULES_ANALYTICS_4 ).isCustomDimensionPartialData(
						breakdownDimension
				  )
				: undefined,
		[ hasBreakdownTabs, breakdownDimension ]
	);

	switch ( breakdownState ) {
		case SITE_GOALS_BREAKDOWN_STATES.NOT_ENABLED:
		case SITE_GOALS_BREAKDOWN_STATES.NO_VALUES:
			return 'view_widget';

		case SITE_GOALS_BREAKDOWN_STATES.GATHERING_DATA:
			return 'view_widget_gathering_data';

		case SITE_GOALS_BREAKDOWN_STATES.ACTIVE:
		case SITE_GOALS_BREAKDOWN_STATES.PAUSED:
			if ( isPartialData === undefined ) {
				return undefined;
			}

			return isPartialData
				? 'view_widget_partial_data'
				: 'view_widget_breakdown';

		// A widget that shows the removal notice sends no view event.
		default:
			return undefined;
	}
}
