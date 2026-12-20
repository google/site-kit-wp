/**
 * Traffic Overview widget.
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
import { ComponentType, FC, Ref } from 'react';

/**
 * WordPress dependencies
 */
import { forwardRef, useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import WidgetTabBar, { WidgetTab } from '@/js/components/WidgetTabBar';
import { WidgetProps } from '@/js/googlesitekit/widgets/components/Widget';
import { getWidgetComponentProps } from '@/js/googlesitekit/widgets/util';
import useDashboardType, {
	DASHBOARD_TYPE_ENTITY,
} from '@/js/hooks/useDashboardType';
import { useFeature } from '@/js/hooks/useFeature';
import useViewContext from '@/js/hooks/useViewContext';
import useViewOnly from '@/js/hooks/useViewOnly';
import {
	RECENT_ACTIVITY_TAB_ID,
	TRAFFIC_OVERVIEW_TAB_ID,
} from '@/js/modules/analytics-4/components/traffic-overview/constants';
import { useRecentActivitySurveyTriggers } from '@/js/modules/analytics-4/components/traffic-overview/hooks/useRecentActivitySurveyTriggers';
import { useRecordRecentActivityTabOpen } from '@/js/modules/analytics-4/components/traffic-overview/hooks/useRecordRecentActivityTabOpen';
import RecentActivityFooter from '@/js/modules/analytics-4/components/traffic-overview/recent-activity/RecentActivityFooter';
import EntityTypicalTrafficOverviewPanel from '@/js/modules/analytics-4/components/traffic-overview/tabs/EntityTypicalTrafficOverviewPanel';
import RecentActivityPanel from '@/js/modules/analytics-4/components/traffic-overview/tabs/RecentActivityPanel';
import TrafficOverviewPanel from '@/js/modules/analytics-4/components/traffic-overview/tabs/TrafficOverviewPanel';
import TypicalTrafficOverviewPanel from '@/js/modules/analytics-4/components/traffic-overview/tabs/TypicalTrafficOverviewPanel';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { trackEvent } from '@/js/util';
import whenActive from '@/js/util/when-active';
import withIntersectionObserver from '@/js/util/withIntersectionObserver';
import TrafficOverviewSourceLink from './TrafficOverviewSourceLink';
import TypicalTrafficOverviewFooter from './TypicalTrafficOverviewFooter';

type WidgetComponentProps = ReturnType< typeof getWidgetComponentProps >;

interface TrafficOverviewWidgetProps extends WidgetComponentProps {
	/** Set by `withIntersectionObserver` once the widget is in view. */
	hasBeenInView?: boolean;
}

interface TrafficOverviewTabDescriptor extends WidgetTab {
	/** The panel the widget renders while the tab is active. */
	PanelComponent: ComponentType;
	/** The footer the widget renders while the tab is active. */
	FooterComponent: ComponentType;
}

const TrafficOverviewWidget = forwardRef<
	HTMLDivElement,
	TrafficOverviewWidgetProps
>( ( { Widget, hasBeenInView }, ref ) => {
	// `getWidgetComponentProps` lives in a JavaScript file, so TypeScript reads
	// `Widget` as a component that takes no props. The cast leaves `widgetSlug`
	// out, because `getWidgetComponentProps` already sets it, and adds the
	// `ref` that `Widget` passes to its root element.
	const WidgetComponent = Widget as FC<
		Omit< WidgetProps, 'widgetSlug' > & { ref?: Ref< HTMLDivElement > }
	>;

	const viewContext = useViewContext();
	const dashboardType = useDashboardType();
	const typicalTrafficEnabled = useFeature( 'typicalTraffic' );

	// The Recent activity tab shows data for the whole site, but the entity
	// dashboard shows data for one page.
	const shouldShowRecentActivityTab = dashboardType !== DASHBOARD_TYPE_ENTITY;

	const [ activeTabID, setActiveTabID ] = useState( TRAFFIC_OVERVIEW_TAB_ID );
	const [ hasTrackedView, setHasTrackedView ] = useState( false );
	const recordRecentActivityTabOpen = useRecordRecentActivityTabOpen();

	const isViewOnly = useViewOnly();

	// The surveys ask about the Recent activity reports. View-only users can't
	// get surveys.
	useRecentActivitySurveyTriggers( {
		isEnabled: ! isViewOnly && shouldShowRecentActivityTab,
		hasBeenInView,
	} );

	// Without the `typicalTraffic` feature, the Traffic overview tab shows the
	// same Analytics reports on every dashboard, and links to their source.
	// With it, the tab adds the typical traffic view, which describes the whole
	// site, so the entity dashboard, which shows one page, has a panel that
	// leaves it out.
	let TrafficOverviewPanelComponent: ComponentType = TrafficOverviewPanel;
	let TrafficOverviewFooterComponent: ComponentType =
		TrafficOverviewSourceLink;

	if ( typicalTrafficEnabled ) {
		TrafficOverviewPanelComponent =
			dashboardType === DASHBOARD_TYPE_ENTITY
				? EntityTypicalTrafficOverviewPanel
				: TypicalTrafficOverviewPanel;
		TrafficOverviewFooterComponent = TypicalTrafficOverviewFooter;
	}

	const tabs: TrafficOverviewTabDescriptor[] = [
		{
			id: TRAFFIC_OVERVIEW_TAB_ID,
			label: __( 'Traffic overview', 'google-site-kit' ),
			PanelComponent: TrafficOverviewPanelComponent,
			FooterComponent: TrafficOverviewFooterComponent,
		},
	];

	if ( shouldShowRecentActivityTab ) {
		tabs.push( {
			id: RECENT_ACTIVITY_TAB_ID,
			label: __( 'Recent activity', 'google-site-kit' ),
			isBeta: true,
			PanelComponent: RecentActivityPanel,
			FooterComponent: RecentActivityFooter,
		} );
	}

	const shownTab =
		tabs.find( ( tab ) => tab.id === activeTabID ) ?? tabs[ 0 ];
	const shownTabID = shownTab.id;

	// `hasBeenInView` stays `true` once the card has been in view, so
	// `hasTrackedView` keeps a change of the shown tab from sending
	// `view_widget` again.
	useEffect( () => {
		if ( hasBeenInView && ! hasTrackedView ) {
			trackEvent(
				`${ viewContext }_traffic-insights`,
				'view_widget',
				shownTabID
			);
			setHasTrackedView( true );
		}
	}, [ hasBeenInView, hasTrackedView, shownTabID, viewContext ] );

	const { PanelComponent, FooterComponent } = shownTab;

	function handleTabChange( tabID: string ) {
		// The tab bar also calls this for a click on the tab already shown.
		if ( tabID !== shownTabID ) {
			trackEvent(
				`${ viewContext }_traffic-insights`,
				'change_tab',
				tabID
			);

			if ( tabID === RECENT_ACTIVITY_TAB_ID ) {
				recordRecentActivityTabOpen();
			}
		}

		setActiveTabID( tabID );
	}

	return (
		<WidgetComponent
			ref={ ref }
			className="googlesitekit-widget--footer-v2"
			Footer={ FooterComponent }
			noPadding
		>
			<WidgetTabBar
				tabs={ tabs }
				activeTabID={ activeTabID }
				onTabChange={ handleTabChange }
			/>
			<PanelComponent />
		</WidgetComponent>
	);
} );

// `whenActive` renders nothing while the modules load, and `WidgetNull` when
// Analytics is not active or not connected. It goes outside
// `withIntersectionObserver`, because it does not pass on the ref that
// `withIntersectionObserver` gives the card. The card counts as in view as
// soon as one pixel of it shows.
export default whenActive( { moduleName: MODULE_SLUG_ANALYTICS_4 } )(
	withIntersectionObserver( TrafficOverviewWidget, {
		threshold: 0,
	} )
);
