/**
 * Traffic Overview widget stories.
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
import { Provider as ViewContextProvider } from '@/js/components/Root/ViewContextContext';
import {
	VIEW_CONTEXT_ENTITY_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD,
} from '@/js/googlesitekit/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { withWidgetComponentProps } from '@/js/googlesitekit/widgets/util';
import { LATEST_CONTENT_RECENT_CONTENT_OPTIONS } from '@/js/modules/analytics-4/components/module/ModulePopularPagesWidgetGA4/constants';
import {
	PLACEHOLDER_KEY_FACTORS_INSIGHT,
	PLACEHOLDER_TRAFFIC_INSIGHT,
} from '@/js/modules/analytics-4/components/traffic-overview/__fixtures__';
import { TRAFFIC_BREAKDOWN_COLUMNS } from '@/js/modules/analytics-4/components/traffic-overview/breakdown/columns';
import {
	LATEST_POST_RECENT_CONTENT_OPTIONS,
	TRAFFIC_OVERVIEW_WIDGET_SLUG,
} from '@/js/modules/analytics-4/components/traffic-overview/constants';
import { getFreshDataDateRange } from '@/js/modules/analytics-4/components/traffic-overview/hooks/useFreshDataDateRange';
import {
	FRESH_DATA_FETCH_OPTIONS,
	getSiteVisitorsReportOptions,
} from '@/js/modules/analytics-4/components/traffic-overview/recent-activity/reportOptions';
import {
	getBreakdownReportArgs,
	getGraphReportArgs,
	getTotalsReportArgs,
} from '@/js/modules/analytics-4/components/traffic-overview/reportOptions';
import {
	EARLIER_POST,
	INSUFFICIENT_PERMISSIONS_ERROR,
	INTERNAL_SERVER_ERROR,
	LATEST_POST,
	createBenchmarkingResponse,
	createBreakdownReport,
	getRecentTrafficBreakdownReportOptions,
	getTypicalTrafficDateRange,
	provideBenchmarkingResponse,
	provideFreshMetricsReports,
	provideInsightReport,
	provideLatestPost,
	provideLatestPostAnalyticsReports,
	provideLatestPostKeywordReport,
	provideRecentActivitySurveyState,
	provideRecentTrafficBreakdownReports,
	provideSiteVisitorsReport,
	provideTypicalTrafficBreakdownReports,
	provideTypicalTrafficDailyVisitsReport,
} from '@/js/modules/analytics-4/components/traffic-overview/test-utils';
import { getDailyVisitsReportArgs } from '@/js/modules/analytics-4/components/traffic-overview/typicalReportOptions';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import {
	availabilityWithoutTraffic,
	benchmarkingInsight,
	provideBenchmarkingInsight,
} from '@/js/modules/analytics-4/datastore/__factories__/benchmarking';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { provideRecentContent } from '@/js/modules/analytics-4/datastore/test-utils';
import { ReportOptions } from '@/js/modules/analytics-4/datastore/types';
import { provideAnalytics4MockReport } from '@/js/modules/analytics-4/utils/data-mock';
import { MODULES_SEARCH_CONSOLE } from '@/js/modules/search-console/datastore/constants';
import { Story } from '@/js/types/Story';
import { addDays } from '@/js/util';
import {
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
} from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import TrafficOverviewWidget from './TrafficOverviewWidget';

const WidgetWithComponentProps = withWidgetComponentProps(
	TRAFFIC_OVERVIEW_WIDGET_SLUG
)( TrafficOverviewWidget );

/**
 * Connects Analytics and sets a fixed date range, so `MainDashboard` and
 * `EntityDashboard` start from the same state.
 *
 * @since 1.188.0
 *
 * @param {Object} registry The registry to set up.
 * @return {void}
 */
function commonSetup( registry: WPDataRegistry ) {
	provideModules( registry, [
		{
			slug: MODULE_SLUG_ANALYTICS_4,
			active: true,
			connected: true,
		},
	] );
	provideModuleRegistrations( registry );
	provideSiteInfo( registry );
	provideUserAuthentication( registry );

	registry.dispatch( CORE_USER ).setReferenceDate( '2025-02-05' );
	registry.dispatch( CORE_USER ).setDateRange( 'last-28-days' );
	registry.dispatch( MODULES_ANALYTICS_4 ).setPropertyID( '1234567890' );
	// Storing the creation time stops a request for the Analytics property.
	// `2024-01-01` sits before the selected range, so the chart draws no marker.
	registry
		.dispatch( MODULES_ANALYTICS_4 )
		.setPropertyCreateTime( '2024-01-01T00:00:00Z' );
	registry.dispatch( MODULES_ANALYTICS_4 ).receiveIsGatheringData( false );
}

/**
 * Builds the five argument sets the panel passes to `getReport`, in this order:
 *
 * 1. totals
 * 2. graph
 * 3. channels
 * 4. locations
 * 5. devices.
 *
 * @since 1.188.0
 *
 * @param {Object} registry The registry the date range and the entity URL come from.
 * @return {Array<Object>} The five argument sets.
 */
function getTrafficOverviewReportArgs(
	registry: WPDataRegistry
): ReportOptions[] {
	const { startDate, endDate, compareStartDate, compareEndDate } = registry
		.select( CORE_USER )
		.getDateRangeDates( { compare: true } );

	const entityURL = registry.select( CORE_SITE ).getCurrentEntityURL();

	const sharedReportOptions = {
		startDate,
		endDate,
		...( entityURL ? { url: entityURL } : {} ),
	};

	return [
		getTotalsReportArgs( {
			...sharedReportOptions,
			compareStartDate,
			compareEndDate,
		} ),
		getGraphReportArgs( sharedReportOptions ),
		...TRAFFIC_BREAKDOWN_COLUMNS.map( ( { dimensionName, reportID } ) =>
			getBreakdownReportArgs( {
				...sharedReportOptions,
				dimensionName,
				reportID,
			} )
		),
	];
}

/**
 * Puts the Traffic Overview widget's five reports in the store, so a story
 * renders without sending a report request.
 *
 * @since 1.189.0
 *
 * @param {Object} registry The registry to put the reports in.
 * @return {void}
 */
function provideTrafficOverviewReports( registry: WPDataRegistry ) {
	getTrafficOverviewReportArgs( registry ).forEach( ( options ) =>
		provideAnalytics4MockReport( registry, options )
	);
}

/**
 * Sets up the registry as `commonSetup()` does, and gives Search Console a
 * property. With the `typicalTraffic` feature, the Traffic overview tab's
 * footer links to Search Console when the tab shows the key factors, and the
 * link needs the property.
 *
 * @since 1.194.0
 *
 * @param {Object} registry The registry to set up.
 * @return {void}
 */
function typicalTrafficSetup( registry: WPDataRegistry ) {
	commonSetup( registry );
	registry
		.dispatch( MODULES_SEARCH_CONSOLE )
		.setPropertyID( 'https://example.com/' );
}

/**
 * Puts the reports the Typical Traffic Overview panel reads on the main
 * dashboard in the store, so a story renders without sending a report
 * request.
 *
 * The daily visits report has the design's figures. The panel reads them only
 * when the benchmarking request fails.
 *
 * @since 1.194.0
 *
 * @param {Object} registry The registry to put the reports in.
 * @return {void}
 */
function provideTypicalTrafficOverviewReports( registry: WPDataRegistry ) {
	// The typical traffic view ends its ranges on the last full day.
	const { startDate, endDate, compareStartDate, compareEndDate } =
		getTypicalTrafficDateRange( registry );

	provideAnalytics4MockReport(
		registry,
		getTotalsReportArgs( {
			startDate,
			endDate,
			compareStartDate,
			compareEndDate,
		} )
	);
	provideTypicalTrafficDailyVisitsReport( registry );
	provideTypicalTrafficBreakdownReports( registry );
}

/**
 * Puts the reports the Typical Traffic Overview panel reads on the entity
 * dashboard in the store, for the current entity URL, so a story renders
 * without sending a report request.
 *
 * @since 1.194.0
 *
 * @param {Object} registry The registry to put the reports in.
 * @return {void}
 */
function provideEntityTypicalTrafficReports( registry: WPDataRegistry ) {
	// The typical traffic view ends its ranges on the last full day.
	const { startDate, endDate } = getTypicalTrafficDateRange( registry );
	const url = registry.select( CORE_SITE ).getCurrentEntityURL();

	provideAnalytics4MockReport(
		registry,
		getTotalsReportArgs( { startDate, endDate, url } )
	);
	provideAnalytics4MockReport(
		registry,
		getDailyVisitsReportArgs( { startDate, endDate, url } )
	);
	provideTypicalTrafficBreakdownReports( registry );
}

/**
 * Puts the Search Console property, the reports of the fresh figures, the
 * site's recent posts, the latest post's reports, the insight report, the
 * reports of the recent traffic breakdown, and the report of the site's
 * visitors in the store, so the Recent activity tab renders without sending a
 * request.
 *
 * @since 1.190.0
 * @since 1.191.0 Puts the reports of the recent traffic breakdown in the store too.
 * @since 1.192.0 Puts the reports of the recent traffic breakdown and of the site's visitors, and the state of the Recent activity survey triggers, in the store too.
 *
 * @param {Object} registry The registry to put the property, the post, and the reports in.
 * @return {void}
 */
function provideRecentActivityData( registry: WPDataRegistry ) {
	// Each column requests its report only once the setting to include
	// products has loaded.
	registry
		.dispatch( MODULES_ANALYTICS_4 )
		.setFreshDataIncludesWooCommerceProducts( true );
	// The site had 100 visitors, and 12 of them came from other sites.
	provideRecentTrafficBreakdownReports( registry, {
		posts: createBreakdownReport(
			[
				[ '/autumn-recipes/', 64 ],
				[ '/winter-soups/', 23 ],
				[ '/spring-salads/', 9 ],
			],
			100
		),
		postTitles: {
			'/autumn-recipes/': 'Autumn recipes',
			'/winter-soups/': 'Winter soups',
			'/spring-salads/': 'Spring salads',
		},
		channels: createBreakdownReport(
			[
				[ 'Direct', 52 ],
				[ 'Organic Search', 31 ],
				[ 'Referral', 12 ],
			],
			100
		),
		referrals: createBreakdownReport(
			[
				[ 'substack.com', 7 ],
				[ 'reddit.com', 3 ],
				[ 'medium.com', 2 ],
			],
			12
		),
	} );
	registry
		.dispatch( MODULES_SEARCH_CONSOLE )
		.setPropertyID( 'https://example.com/' );
	provideFreshMetricsReports( registry, {
		totalVisitors: 157,
		searchPerformance: { clicks: 72, impressions: 8000 },
	} );
	provideSiteVisitorsReport( registry, 412 );
	registry
		.dispatch( MODULES_ANALYTICS_4 )
		.setDetectedEvents( [ 'purchase' ] );
	provideLatestPost( registry );
	provideRecentContent(
		registry,
		[ LATEST_POST, EARLIER_POST ],
		LATEST_CONTENT_RECENT_CONTENT_OPTIONS
	);
	provideLatestPostAnalyticsReports( registry );
	provideLatestPostKeywordReport( registry );
	provideInsightReport( registry, 110, [ 100, 100, 100, 100 ] );
	// The Recent activity survey triggers read the expirable items and the
	// dismissed prompts.
	provideRecentActivitySurveyState( registry );
}

interface TrafficOverviewWidgetStoryProps {
	/** Sets the registry state the story needs before it renders. */
	setupRegistry: ( registry: WPDataRegistry ) => void;
	/** The dashboard the widget renders on. Default is the main dashboard. */
	viewContext?: string;
}

function Template( {
	setupRegistry,
	viewContext = VIEW_CONTEXT_MAIN_DASHBOARD,
}: TrafficOverviewWidgetStoryProps ) {
	return (
		<WithRegistrySetup func={ setupRegistry }>
			<ViewContextProvider value={ viewContext }>
				<WidgetWithComponentProps />
			</ViewContextProvider>
		</WithRegistrySetup>
	);
}

export const MainDashboard = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
MainDashboard.storyName = 'Main Dashboard';
MainDashboard.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideTrafficOverviewReports( registry );
	},
};
MainDashboard.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
};

export const TypicalTraffic = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTraffic.storyName = 'Typical Traffic (typicalTraffic enabled)';
TypicalTraffic.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );
		provideTypicalTrafficOverviewReports( registry );
		// With the `typicalTraffic` feature, the Traffic overview tab reads the
		// benchmarking response.
		provideBenchmarkingResponse( registry );
	},
};
TypicalTraffic.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTraffic.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
};

export const TypicalTrafficWithInsights = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficWithInsights.storyName =
	'Typical Traffic With Insights (typicalTraffic enabled)';
TypicalTrafficWithInsights.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		TypicalTraffic.args?.setupRegistry?.( registry );
		// The panel shows the insight generated from the benchmarking
		// response, here with the sentences of the design.
		provideBenchmarkingInsight(
			registry,
			getTypicalTrafficDateRange( registry ),
			{
				...benchmarkingInsight,
				analysis: PLACEHOLDER_TRAFFIC_INSIGHT,
				driver: PLACEHOLDER_KEY_FACTORS_INSIGHT,
			}
		);
		// The thumbs of the insight wait for the dismissed items, which keep
		// the user's vote.
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
	},
};
TypicalTrafficWithInsights.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTrafficWithInsights.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
};

export const TypicalTrafficShortHistory = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficShortHistory.storyName =
	'Typical Traffic, Short History (typicalTraffic enabled)';
TypicalTrafficShortHistory.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );
		provideTypicalTrafficOverviewReports( registry );

		const { startDate, endDate } = getTypicalTrafficDateRange( registry );
		const response = createBenchmarkingResponse( startDate, endDate );

		// The site recorded its first visits on `2025-01-01`, 36 days before
		// today. A 28-day range has the key factors once every day of the
		// period before it has recorded traffic, from the one that ends on
		// `2025-02-25`, and the typical traffic range once its first day has
		// 56 days of history, from the one that ends on `2025-03-24`. Until
		// then, one notice above the visitor figures says when each will
		// show, and the panel leaves out the key factors section.
		provideBenchmarkingResponse( registry, {
			...response,
			dailyTraffic: response.dailyTraffic.map( ( day ) => ( {
				...day,
				expectedMin: null,
				expectedMax: null,
			} ) ),
			availability: {
				...response.availability,
				bandAvailable: false,
				bandAvailableFrom: '2025-03-24',
				keyFactorsAvailable: false,
				keyFactorsAvailableFrom: '2025-02-25',
				insightRequestAllowed: false,
				performanceInsightAvailable: false,
			},
			bandReferenceDays: null,
			keyFactors: [],
		} );
	},
};
TypicalTrafficShortHistory.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTrafficShortHistory.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
};

export const TypicalTrafficNoPreviousPeriod = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficNoPreviousPeriod.storyName =
	'Typical Traffic, No Previous Period (typicalTraffic enabled)';
TypicalTrafficNoPreviousPeriod.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );
		provideTypicalTrafficOverviewReports( registry );

		const { startDate, endDate } = getTypicalTrafficDateRange( registry );
		const response = createBenchmarkingResponse( startDate, endDate );

		// The site recorded its first visits on the first day of the range,
		// so the period before it has none. The figures show no change, and
		// one notice says when the key factors and the typical traffic range
		// will show. The chart draws the line and the published posts, with
		// no band.
		provideBenchmarkingResponse( registry, {
			...response,
			visits: { ...response.visits, previous: 0 },
			dailyTraffic: response.dailyTraffic.map( ( day ) => ( {
				...day,
				expectedMin: null,
				expectedMax: null,
			} ) ),
			availability: {
				...response.availability,
				bandAvailable: false,
				bandAvailableFrom: addDays( startDate, 82 ),
				keyFactorsAvailable: false,
				keyFactorsAvailableFrom: addDays( startDate, 55 ),
				insightRequestAllowed: false,
				performanceInsightAvailable: false,
			},
			bandReferenceDays: null,
			keyFactors: [],
		} );
	},
};
TypicalTrafficNoPreviousPeriod.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTrafficNoPreviousPeriod.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
};

export const TypicalTrafficLowTraffic = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficLowTraffic.storyName =
	'Typical Traffic, Low Traffic (typicalTraffic enabled)';
TypicalTrafficLowTraffic.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );
		provideTypicalTrafficOverviewReports( registry );

		const { startDate, endDate } = getTypicalTrafficDateRange( registry );
		const response = createBenchmarkingResponse( startDate, endDate );

		// The site's history is long enough for every part, but every day of
		// the range had under 3 visits. The response has no
		// band, no key factors and no insight request, and a warning above
		// the visitor figures says why. The chart keeps the line and the
		// published posts, as the design's Low traffic state has them.
		provideBenchmarkingResponse( registry, {
			...response,
			dailyTraffic: response.dailyTraffic.map( ( day ) => ( {
				...day,
				expectedMin: null,
				expectedMax: null,
			} ) ),
			availability: {
				...response.availability,
				bandAvailable: false,
				keyFactorsAvailable: false,
				insightRequestAllowed: false,
				performanceInsightAvailable: false,
				lowTraffic: true,
			},
			bandReferenceDays: null,
			keyFactors: [],
		} );
		// The warning waits for the dismissed items.
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
	},
};
TypicalTrafficLowTraffic.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTrafficLowTraffic.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
};

/**
 * A custom date range of 4 days is too short for the key factors and the
 * generated insight. A notice above the visitor figures asks for a range of at
 * least 7 days, and the panel leaves out the key factors section.
 */
export const TypicalTrafficRangeTooShort = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficRangeTooShort.storyName =
	'Typical Traffic, Range Too Short (typicalTraffic enabled)';
TypicalTrafficRangeTooShort.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );
		registry.dispatch( CORE_USER ).setDateRangeSelection( {
			type: 'custom',
			startDate: '2025-02-01',
			endDate: '2025-02-04',
		} );
		provideTypicalTrafficOverviewReports( registry );

		const { startDate, endDate } = getTypicalTrafficDateRange( registry );
		const response = createBenchmarkingResponse( startDate, endDate );

		provideBenchmarkingResponse( registry, {
			...response,
			availability: {
				...response.availability,
				rangeTooShort: true,
				keyFactorsAvailable: false,
				insightRequestAllowed: false,
				performanceInsightAvailable: false,
			},
			keyFactors: [],
		} );
	},
};
TypicalTrafficRangeTooShort.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTrafficRangeTooShort.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
};

/**
 * A custom date range of 401 days is too long for the generated insight,
 * which the Site Kit service writes for up to 364 days. The panel shows the
 * typical traffic range and the key factors, and a notice above the visitor
 * figures asks for a range of up to 364 days to see the insights.
 */
export const TypicalTrafficRangeTooLong = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficRangeTooLong.storyName =
	'Typical Traffic, Range Too Long (typicalTraffic enabled)';
TypicalTrafficRangeTooLong.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );
		registry.dispatch( CORE_USER ).setDateRangeSelection( {
			type: 'custom',
			startDate: '2024-01-01',
			endDate: '2025-02-04',
		} );
		provideTypicalTrafficOverviewReports( registry );

		const { startDate, endDate } = getTypicalTrafficDateRange( registry );
		const response = createBenchmarkingResponse( startDate, endDate );

		provideBenchmarkingResponse( registry, {
			...response,
			availability: {
				...response.availability,
				rangeTooLong: true,
				insightRequestAllowed: false,
				performanceInsightAvailable: false,
			},
		} );
	},
};
TypicalTrafficRangeTooLong.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTrafficRangeTooLong.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
};

/**
 * The Analytics property is still gathering data. Under the "Traffic over
 * time" heading, the panel shows the "Gathering data…" notice in place of the
 * visitor figures, keeps the chart's place empty, leaves out the notices and
 * the key factors, and says "We’re still collecting data" in each breakdown
 * column, as the design's Gathering data state has them.
 */
export const TypicalTrafficGatheringData = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficGatheringData.storyName =
	'Typical Traffic, Gathering Data (typicalTraffic enabled)';
TypicalTrafficGatheringData.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );
		provideTypicalTrafficOverviewReports( registry );
		provideBenchmarkingResponse( registry );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveIsGatheringData( true );
	},
};
TypicalTrafficGatheringData.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTrafficGatheringData.scenario = {
	viewport: 'large',
};

/**
 * Analytics has no data for the property yet, though the property is past the
 * days `isGatheringData()` waits for: the benchmarking response finds no day
 * with recorded traffic, and the reports have no visitors. The panel shows its
 * zero-data state, as the other widgets do: no visits in the figures and a
 * line at zero in the chart, no data in each breakdown column, and no notice
 * or key factors.
 */
export const TypicalTrafficZeroData = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficZeroData.storyName =
	'Typical Traffic, Zero Data (typicalTraffic enabled)';
TypicalTrafficZeroData.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );

		const { startDate, endDate, compareStartDate, compareEndDate } =
			getTypicalTrafficDateRange( registry );

		// The unique visitors come from the totals report.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				totals: [
					{ metricValues: [ { value: '0' } ] },
					{ metricValues: [ { value: '0' } ] },
				],
			},
			{
				options: getTotalsReportArgs( {
					startDate,
					endDate,
					compareStartDate,
					compareEndDate,
				} ),
			}
		);
		provideTypicalTrafficBreakdownReports( registry, {
			channels: [],
			locations: [],
			devices: [],
		} );

		const response = createBenchmarkingResponse( startDate, endDate );

		provideBenchmarkingResponse( registry, {
			...response,
			visits: { current: 0, previous: 0 },
			dailyTraffic: response.dailyTraffic.map( ( day ) => ( {
				...day,
				visits: 0,
				expectedMin: null,
				expectedMax: null,
			} ) ),
			availability: availabilityWithoutTraffic,
			bandReferenceDays: null,
			keyFactors: [],
			contentMarkers: [],
		} );
	},
};
TypicalTrafficZeroData.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTrafficZeroData.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
	viewport: 'large',
};

/**
 * This story sets no `scenario`, so it runs no visual check. A current entity
 * URL changes only the report requests and the footer link's address, and
 * `useTrafficOverviewReports.test.ts` and `TrafficOverviewSourceLink.test.tsx`
 * already cover both.
 */
export const EntityDashboard = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
EntityDashboard.storyName = 'Entity Dashboard';
EntityDashboard.args = {
	viewContext: VIEW_CONTEXT_ENTITY_DASHBOARD,
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideSiteInfo( registry, {
			currentEntityURL: 'https://example.com/about/',
		} );
		provideTrafficOverviewReports( registry );
	},
};

export const TypicalTrafficEntityDashboard = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficEntityDashboard.storyName =
	'Typical Traffic, Entity Dashboard (typicalTraffic enabled)';
TypicalTrafficEntityDashboard.args = {
	viewContext: VIEW_CONTEXT_ENTITY_DASHBOARD,
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );
		provideSiteInfo( registry, {
			currentEntityURL: 'https://example.com/about/',
		} );
		provideEntityTypicalTrafficReports( registry );
	},
};
// With the `typicalTraffic` feature, the entity dashboard, which shows one
// page, has a panel of its own. It reads no benchmarking response, so it
// leaves out the typical traffic range, the published posts, and the key
// factors.
TypicalTrafficEntityDashboard.parameters = {
	features: [ 'typicalTraffic' ],
};
TypicalTrafficEntityDashboard.scenario = {
	readySelector: '[id^="googlesitekit-chart-"] svg',
};

export const Loading = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
Loading.storyName = 'Loading';
Loading.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		getTrafficOverviewReportArgs( registry ).forEach( ( options ) =>
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.startResolution( 'getReport', [ options ] )
		);
	},
};

export const GatheringData = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
GatheringData.storyName = 'Gathering Data';
GatheringData.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideTrafficOverviewReports( registry );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveIsGatheringData( true );
	},
};
GatheringData.scenario = {
	viewport: 'large',
};

export const ZeroData = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
ZeroData.storyName = 'Zero Data';
ZeroData.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );

		const [ totalsArgs, ...remainingArgs ] =
			getTrafficOverviewReportArgs( registry );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				totals: [
					{ metricValues: [ { value: '0' } ] },
					{ metricValues: [ { value: '0' } ] },
				],
			},
			{ options: totalsArgs }
		);
		// A report with no rows is what the API returns for a range with no
		// traffic.
		remainingArgs.forEach( ( options ) =>
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveGetReport( {}, { options } )
		);
	},
};

export const ReportFailure = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
ReportFailure.storyName = 'Report Failure';
ReportFailure.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );

		getTrafficOverviewReportArgs( registry ).forEach( ( options ) => {
			registry.dispatch( MODULES_ANALYTICS_4 ).setErrorForSelector(
				{
					code: 'test_error',
					message:
						'Request contains an invalid argument. Learn more about the Analytics Data API.',
					data: { status: 400, reason: 'badRequest' },
				},
				'getReport',
				[ options ]
			);
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.finishResolution( 'getReport', [ options ] );
		} );
	},
};

export const TypicalTrafficFailure = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
TypicalTrafficFailure.storyName =
	'Typical Traffic, Benchmarking Failure (typicalTraffic enabled)';
TypicalTrafficFailure.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		typicalTrafficSetup( registry );
		// When the benchmarking request fails, the panel draws and adds up
		// the visits of the daily visits report, against the range before.
		provideTypicalTrafficOverviewReports( registry );

		const { startDate, endDate } = getTypicalTrafficDateRange( registry );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setErrorForSelector(
				INTERNAL_SERVER_ERROR,
				'getBenchmarkingData',
				[ startDate, endDate ]
			);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getBenchmarkingData', [ startDate, endDate ] );
	},
};
TypicalTrafficFailure.parameters = {
	features: [ 'typicalTraffic' ],
};

export const RecentActivity = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
RecentActivity.storyName = 'Recent Activity';
RecentActivity.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideTrafficOverviewReports( registry );
		provideRecentActivityData( registry );
	},
};
RecentActivity.scenario = {
	viewport: 'large',
	clickSelector: '#googlesitekit-recent-activity-tab',
};

export const RecentActivityAnalyticsNotConnected = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
RecentActivityAnalyticsNotConnected.storyName =
	'Recent Activity, Analytics Not Connected';
RecentActivityAnalyticsNotConnected.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideModules( registry, [
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: false,
				connected: false,
			},
		] );
		provideModuleRegistrations( registry );
		provideSiteInfo( registry );
		provideUserAuthentication( registry );
		provideUserCapabilities( registry );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
	},
};
RecentActivityAnalyticsNotConnected.scenario = {
	viewport: 'large',
};

export const RecentActivityGatheringData = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
RecentActivityGatheringData.storyName = 'Recent Activity, Gathering Data';
RecentActivityGatheringData.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideTrafficOverviewReports( registry );
		provideRecentActivityData( registry );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveIsGatheringData( true );
	},
};
RecentActivityGatheringData.scenario = {
	viewport: 'large',
	clickSelector: '#googlesitekit-recent-activity-tab',
};

export const RecentActivityNoPublishedPosts = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
RecentActivityNoPublishedPosts.storyName =
	'Recent Activity, No Published Posts';
RecentActivityNoPublishedPosts.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideTrafficOverviewReports( registry );
		provideRecentActivityData( registry );
		provideRecentContent(
			registry,
			[],
			LATEST_POST_RECENT_CONTENT_OPTIONS
		);
	},
};
RecentActivityNoPublishedPosts.scenario = {
	viewport: 'large',
	clickSelector: '#googlesitekit-recent-activity-tab',
};

/**
 * The report of the site's visitors fails with a permissions error, so the
 * tab shows only the access error, over the sources footer.
 */
export const RecentActivityAccessError = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
RecentActivityAccessError.storyName = 'Recent Activity, Access Error';
RecentActivityAccessError.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideTrafficOverviewReports( registry );
		provideRecentActivityData( registry );

		const options = getSiteVisitorsReportOptions(
			getFreshDataDateRange(
				registry.select( CORE_USER ).getReferenceDate()
			)
		);

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setErrorForSelector( INSUFFICIENT_PERMISSIONS_ERROR, 'getReport', [
				options,
			] );
	},
};
RecentActivityAccessError.scenario = {
	viewport: 'large',
	clickSelector: '#googlesitekit-recent-activity-tab',
};

/**
 * Neither Analytics nor Search Console has recent data. So the zero data
 * message takes the place of the insight notice, the fresh figures and the
 * recent traffic breakdown. The latest post performance still shows under it.
 */
export const RecentActivityZeroData = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
RecentActivityZeroData.storyName = 'Recent Activity, Zero Data';
RecentActivityZeroData.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideTrafficOverviewReports( registry );
		provideRecentActivityData( registry );
		provideSiteVisitorsReport( registry, 0 );
		provideFreshMetricsReports( registry, {
			totalVisitors: 0,
			searchPerformance: { clicks: 0, impressions: 0 },
		} );
	},
};
RecentActivityZeroData.scenario = {
	viewport: 'large',
	clickSelector: '#googlesitekit-recent-activity-tab',
};

/**
 * The report of "Top channels by visitors" fails, so that column shows the
 * "Something went wrong" banner with "Retry", and every other section keeps
 * its data.
 */
export const RecentActivitySectionError = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
RecentActivitySectionError.storyName = 'Recent Activity, Section Error';
RecentActivitySectionError.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideTrafficOverviewReports( registry );
		provideRecentActivityData( registry );

		const { channels } = getRecentTrafficBreakdownReportOptions( registry );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setErrorForSelector( INTERNAL_SERVER_ERROR, 'getReport', [
				channels,
			] );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [
				channels,
				FRESH_DATA_FETCH_OPTIONS,
			] );
	},
};
RecentActivitySectionError.scenario = {
	viewport: 'large',
	clickSelector: '#googlesitekit-recent-activity-tab',
};

export const RecentActivityNoRecentVisits = Template.bind(
	{}
) as Story< TrafficOverviewWidgetStoryProps >;
RecentActivityNoRecentVisits.storyName = 'Recent Activity, No Recent Visits';
RecentActivityNoRecentVisits.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		commonSetup( registry );
		provideTrafficOverviewReports( registry );
		provideRecentActivityData( registry );
		provideInsightReport( registry, 0, [ 100, 100, 100, 100 ] );
		provideFreshMetricsReports( registry, {
			totalVisitors: 0,
			searchPerformance: { clicks: 72, impressions: 8000 },
		} );
		provideRecentTrafficBreakdownReports( registry, {
			posts: {},
			channels: {},
			referrals: {},
		} );
	},
};
RecentActivityNoRecentVisits.scenario = {
	viewport: 'large',
	clickSelector: '#googlesitekit-recent-activity-tab',
};

export default {
	title: 'Modules/Analytics4/Components/Traffic Overview/TrafficOverviewWidget',
	component: TrafficOverviewWidget,
};
