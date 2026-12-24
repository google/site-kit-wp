/**
 * Site Goals insight notice.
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
import { forwardRef, useCallback, useEffect } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Registry, Select, useRegistry, useSelect } from 'googlesitekit-data';
import PreviewBlock from '@/js/components/PreviewBlock';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import useViewContext from '@/js/hooks/useViewContext';
import { AI_INSIGHT_PREVIEW_CLASS } from '@/js/modules/analytics-4/components/ai-insight/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import {
	useSiteGoalsInsight,
	useSiteGoalsInsightEndDate,
} from '@/js/modules/analytics-4/components/site-goals/hooks/useSiteGoalsInsight';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { ERROR_CODE_CONVERSION_INSIGHT_TIMEOUT } from '@/js/modules/analytics-4/datastore/conversion-insights';
import { getErrorStatus } from '@/js/modules/analytics-4/datastore/utils/ai-insight';
import { trackEvent } from '@/js/util';
import { ErrorObject } from '@/js/util/errors';
import withIntersectionObserver from '@/js/util/withIntersectionObserver';
import InsightNoticeContent from './InsightNoticeContent';

const InsightNoticeContentWithIntersectionObserver =
	withIntersectionObserver( InsightNoticeContent );

interface InsightNoticeProps {
	/** The goal type of the widget: `lead` or `ecommerce`. */
	goalType: GoalType;
	/** The open tab, an empty string for a widget without tabs, or `undefined` while it is not known yet. */
	tabID: string | undefined;
	/** Set by `withIntersectionObserver` once the live region has been in view. */
	hasBeenInView?: boolean;
}

/**
 * Gets the reason a Site Goals widget, or one of its tabs, shows no insight.
 *
 * @since n.e.x.t
 *
 * @param {Object} [error] The error of the request for the insight, when it failed.
 * @return {string} The reason, such as `no_insight` or `error_429`.
 */
function getUnavailableReason( error?: ErrorObject ): string {
	if ( ! error ) {
		return 'no_insight';
	}

	if ( error.code === ERROR_CODE_CONVERSION_INSIGHT_TIMEOUT ) {
		return 'error_timeout';
	}

	const status = getErrorStatus( error );

	// A request that got no answer it could read, such as one sent offline,
	// has no status.
	return status === undefined ? 'error_unknown' : `error_${ status }`;
}

const InsightNotice: FC< InsightNoticeProps > = forwardRef<
	HTMLDivElement,
	InsightNoticeProps
>( ( { goalType, tabID, hasBeenInView }, ref ) => {
	const registry = useRegistry() as unknown as Registry;
	const viewContext = useViewContext();
	const insight = useSiteGoalsInsight( goalType, tabID );
	const endDate = useSiteGoalsInsightEndDate();

	const error = useSelect(
		( select: Select ): ErrorObject | undefined =>
			select( MODULES_ANALYTICS_4 ).getErrorForSelector(
				'getConversionInsight',
				[ goalType, tabID, endDate ]
			),
		[ goalType, tabID, endDate ]
	);

	// Each tab sends each event once per page load. `trackEventOnce()` sends
	// each set of arguments once, so it would send one event for two tabs
	// with the same label. The UI store keeps what each tab sent, so a new
	// mount of the notice sends nothing again.
	const trackEventOncePerTab = useCallback(
		( action: string, detail: string | null ) => {
			const key = `site-goals-insight-${ action }-${ goalType }-${ tabID }`;

			if ( registry.select( CORE_UI ).getValue( key ) ) {
				return;
			}

			registry.dispatch( CORE_UI ).setValue( key, true );
			trackEvent(
				`${ viewContext }_site-goals-insight`,
				action,
				`${ goalType }:${ detail }`
			);
		},
		[ goalType, registry, tabID, viewContext ]
	);

	useEffect( () => {
		if ( insight === null && hasBeenInView ) {
			trackEventOncePerTab(
				'insight_unavailable',
				getUnavailableReason( error )
			);
		}
	}, [ error, hasBeenInView, insight, trackEventOncePerTab ] );

	// The live region stays on the page while it is empty, because screen
	// readers only announce text that appears inside a region that was
	// already there, such as an insight shown again after a switch of tab or
	// date range.
	return (
		<div
			// `withIntersectionObserver()` in the default export watches this
			// live region for `insight_unavailable`. Unlike the notice, it is on
			// the page without an insight, and unlike the widget, it fits on a
			// short screen, where 45% of the widget never shows. While empty it
			// has no height, and still counts as in view once it is on the screen.
			ref={ ref }
			className="googlesitekit-site-goals-insight"
			role="status"
			aria-live="polite"
			// A screen reader reads a `status` region whole at each change
			// inside it, by default. Here it reads only what changed, such as
			// the reasons menu or the thank-you message.
			aria-atomic="false"
		>
			{ insight === undefined && (
				// An insight of usual length, 180 to 240 characters, is about this
				// tall at most window widths. Windows wider than 1280px get
				// `height`, because `PreviewBlock` reads their height from
				// `desktopWidth` instead of `desktopHeight`.
				<PreviewBlock
					className={ AI_INSIGHT_PREVIEW_CLASS }
					width="100%"
					height="72px"
					smallHeight="160px"
					tabletHeight="112px"
					desktopHeight="92px"
				/>
			) }
			{ !! insight && (
				<InsightNoticeContentWithIntersectionObserver
					// The observer calls `onInView` once for each mount, so this
					// key mounts a new observer for each tab, and new thumbs with
					// it.
					key={ tabID }
					goalType={ goalType }
					insight={ insight }
					onInView={ () =>
						trackEventOncePerTab(
							'view_notification',
							insight.scenario
						)
					}
				/>
			) }
		</div>
	);
} );

export default withIntersectionObserver( InsightNotice );
