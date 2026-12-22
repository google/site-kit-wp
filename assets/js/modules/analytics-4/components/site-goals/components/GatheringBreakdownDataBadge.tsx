/**
 * Site Goals gathering breakdown data badge.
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
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { createInterpolateElement } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useInViewSelect, useSelect } from 'googlesitekit-data';
import BadgeWithTooltip from '@/js/components/BadgeWithTooltip';
import Link from '@/js/components/Link';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import {
	SITE_GOALS_BREAKDOWN_STATES,
	SITE_GOALS_SELECTION_PANEL_OPENED_KEY,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import {
	GoalType,
	SiteGoalsBreakdownState,
} from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';

interface GatheringBreakdownDataBadgeProps {
	goalType: GoalType;
	variant?: 'panel' | 'widget';
}

const GatheringBreakdownDataBadge: FC< GatheringBreakdownDataBadgeProps > = ( {
	goalType,
	variant = 'panel',
} ) => {
	const isWidgetVariant = variant === 'widget';

	// Gate on this section's own breakdown state, which covers the goal type's
	// dimension, plugin conversion tracking and the dimension's data. In a
	// widget header the state waits for the widget to be in view, like the
	// widget's own reports. The selection panel sits outside every widget's
	// in-view context, and renders its content while closed, so its badge waits
	// for the panel to open.
	const widgetBreakdownState = useInViewSelect(
		( select: Select ) =>
			isWidgetVariant
				? select( MODULES_ANALYTICS_4 ).getSiteGoalsBreakdownState(
						goalType
				  )
				: undefined,
		[ goalType, isWidgetVariant ]
	) as SiteGoalsBreakdownState | undefined;
	const panelBreakdownState = useSelect(
		( select: Select ) =>
			! isWidgetVariant &&
			select( CORE_UI ).getValue( SITE_GOALS_SELECTION_PANEL_OPENED_KEY )
				? select( MODULES_ANALYTICS_4 ).getSiteGoalsBreakdownState(
						goalType
				  )
				: undefined,
		[ goalType, isWidgetVariant ]
	) as SiteGoalsBreakdownState | undefined;
	const breakdownState = isWidgetVariant
		? widgetBreakdownState
		: panelBreakdownState;

	const isSyncing = useSelect(
		( select: Select ) =>
			select( MODULES_ANALYTICS_4 ).isSyncingAvailableCustomDimensions(),
		[]
	);

	const documentationURL = useSelect(
		( select: Select ) =>
			select( CORE_SITE ).getDocumentationLinkURL(
				'site-goals-gathering-breakdown-data'
			),
		[]
	);

	// Render only while the breakdown is still gathering data, and not while a
	// dimensions sync is in flight; the widget transitions to the breakdown view
	// once enough data accumulates.
	if (
		breakdownState !== SITE_GOALS_BREAKDOWN_STATES.GATHERING_DATA ||
		isSyncing
	) {
		return null;
	}

	const label =
		variant === 'widget'
			? __( 'Gathering breakdown data', 'google-site-kit' )
			: __( 'Gathering data', 'google-site-kit' );

	return (
		<BadgeWithTooltip
			className="googlesitekit-site-goals-gathering-breakdown-data-badge"
			label={ label }
			tooltipTitle={ createInterpolateElement(
				__(
					'We’re still collecting breakdown data for your selected dashboard timeframe and previous period comparisons. <a>Learn more</a>',
					'google-site-kit'
				),
				{
					a: (
						<Link
							href={ documentationURL }
							external
							hideExternalIndicator
						/>
					),
				}
			) }
		/>
	);
};

export default GatheringBreakdownDataBadge;
