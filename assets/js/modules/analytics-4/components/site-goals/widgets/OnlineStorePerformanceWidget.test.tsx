/**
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
import fetchMock from 'fetch-mock';

/**
 * Internal dependencies
 */
import { Registry, Select } from 'googlesitekit-data';
import { setItem } from '@/js/googlesitekit/api/cache';
import { VIEW_CONTEXT_MAIN_DASHBOARD } from '@/js/googlesitekit/constants';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { getWidgetComponentProps } from '@/js/googlesitekit/widgets/util';
import getKeyActionChartReportOptions from '@/js/modules/analytics-4/components/site-goals/components/getKeyActionChartReportOptions';
import {
	BREAKDOWN_ORIGIN_FORM_KEY,
	BREAKDOWN_ORIGIN_WIDGET,
	BREAKDOWN_SCOPE_FORM_KEY,
	SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import {
	GOAL_DRIVER_ROW_LIMIT_EXPANDED,
	GOAL_TYPES,
} from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { AVAILABILITY_SYNC_CACHE_KEY } from '@/js/modules/analytics-4/components/site-goals/notifications/BreakdownNoticeArea';
import { SITE_GOALS_INTRO_MODAL_BANNER } from '@/js/modules/analytics-4/components/site-goals/notifications/IntroModalBanner';
import {
	buildSiteGoalsEventCountReportOptions,
	conversionInsightsEndpoint,
	seedSiteGoalsEventCountReport,
} from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { selectSiteGoalsDateRangeDates } from '@/js/modules/analytics-4/components/site-goals/utils/dateRange';
import { buildKeyActionSessionsReportOptions } from '@/js/modules/analytics-4/components/site-goals/utils/headlineMetrics';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { conversionInsight } from '@/js/modules/analytics-4/datastore/__fixtures__';
import {
	ENUM_CONVERSION_EVENTS,
	FORM_CUSTOM_DIMENSIONS_CREATE,
	MODULES_ANALYTICS_4,
} from '@/js/modules/analytics-4/datastore/constants';
import { ReportOptions } from '@/js/modules/analytics-4/datastore/types';
import { provideAnalytics4MockReport } from '@/js/modules/analytics-4/utils/data-mock';
import { getPreviousDate } from '@/js/util';
import * as tracking from '@/js/util/tracking';
import { mockIntersectionObserver } from '@tests/js/mock-browser-utils';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import { fireEvent, render, waitFor, within } from '@tests/js/test-utils';
import {
	createTestRegistry,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
} from '@tests/js/utils';
import OnlineStorePerformanceWidget from './OnlineStorePerformanceWidget';

type WidgetComponentProps = ReturnType< typeof getWidgetComponentProps >;

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'OnlineStorePerformanceWidget', () => {
	let registry: Registry;

	const { getObservedElements } = mockIntersectionObserver();

	const widgetProps: WidgetComponentProps = getWidgetComponentProps(
		'analyticsOnlineStorePerformance'
	);

	const PROVIDER_DIMENSION = 'customEvent:googlesitekit_event_provider';

	function buildPrimaryEventReportOptions(
		dates: Record< string, unknown >,
		primaryEvent: string,
		breakdownFilter: Record< string, unknown > = {}
	) {
		return {
			...dates,
			metrics: [ { name: 'eventCount' } ],
			dimensions: [ { name: 'eventName' } ],
			dimensionFilters: {
				eventName: primaryEvent,
				...breakdownFilter,
			},
			reportID:
				'analytics-4_online-store-performance-widget_primaryEventReportOptions',
		};
	}

	function buildEngagementReportOptions(
		dates: Record< string, unknown >,
		breakdownFilter?: Record< string, unknown >
	) {
		return {
			...dates,
			metrics: [ { name: 'engagementRate' }, { name: 'sessions' } ],
			...( breakdownFilter ? { dimensionFilters: breakdownFilter } : {} ),
			reportID: 'analytics-4_site-goals_engagementReportOptions',
		};
	}

	/**
	 * Adds the Key action sessions report for every ecommerce event with no
	 * breakdown filter, so no test leaves the Key action in its loading state.
	 *
	 * @since 1.194.0
	 *
	 * @return {void}
	 */
	function receiveKeyActionSessionsReports() {
		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		[
			ENUM_CONVERSION_EVENTS.PURCHASE,
			ENUM_CONVERSION_EVENTS.ADD_TO_CART,
		].forEach( ( eventName ) => {
			provideAnalytics4MockReport(
				registry,
				buildKeyActionSessionsReportOptions(
					dates,
					eventName
				) as ReportOptions
			);
		} );
	}

	function buildVisitorEngagementEventReportOptions(
		dates: Record< string, unknown >,
		eventName: string,
		breakdownFilter: Record< string, unknown > = {}
	) {
		return {
			...dates,
			metrics: [ { name: 'eventCount' } ],
			dimensions: [ { name: 'eventName' } ],
			dimensionFilters: {
				eventName,
				...breakdownFilter,
			},
			reportID: `analytics-4_site-goals_visitor-engagement_${ eventName }`,
		};
	}

	/**
	 * Adds the chart tile's report for every ecommerce event and provider tab,
	 * so no test leaves the tile in its loading placeholder.
	 *
	 * @since 1.188.0
	 *
	 * @return {void}
	 */
	function receiveKeyActionChartReports() {
		const breakdownFilters: Record< string, unknown >[] = [
			{},
			...[ 'woocommerce', 'easy-digital-downloads' ].map(
				( provider ) => ( { [ PROVIDER_DIMENSION ]: provider } )
			),
		];

		[
			ENUM_CONVERSION_EVENTS.PURCHASE,
			ENUM_CONVERSION_EVENTS.ADD_TO_CART,
		].forEach( ( eventName ) => {
			breakdownFilters.forEach( ( breakdownFilter ) => {
				provideAnalytics4MockReport(
					registry,
					getKeyActionChartReportOptions( {
						dates: selectSiteGoalsDateRangeDates(
							registry.select as Select
						),
						eventNames: [ eventName ],
						goalType: GOAL_TYPES.ECOMMERCE,
						breakdownFilter,
					} )
				);
			} );
		} );
	}

	function seedGoalDriverReports(
		eventNames: string[],
		{
			empty = false,
			loading = false,
			breakdownFilter = {},
		}: {
			empty?: boolean;
			loading?: boolean;
			breakdownFilter?: Record< string, unknown >;
		} = {}
	) {
		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select
		);

		const dimensionFilters = {
			eventName: {
				filterType: 'inListFilter',
				value: eventNames,
			},
			...breakdownFilter,
		};

		const topTrafficChannelsOptions = {
			...dates,
			dimensions: [ 'sessionDefaultChannelGroup' ],
			dimensionFilters,
			metrics: [ { name: 'eventCount' } ],
			orderby: [
				{
					metric: { metricName: 'eventCount' },
					desc: true,
				},
			],
			limit: GOAL_DRIVER_ROW_LIMIT_EXPANDED,
			keepEmptyRows: false,
			reportID:
				'analytics-4_goal-driver-reports_top-traffic-channels_ecommerce',
		};

		const topTrafficTotalOptions = {
			...dates,
			dimensionFilters,
			metrics: [ { name: 'eventCount' } ],
			reportID:
				'analytics-4_goal-driver-reports_top-traffic-channels-total_ecommerce',
		};

		const topTrafficRateOptions = {
			...dates,
			dimensions: [ 'sessionDefaultChannelGroup' ],
			dimensionFilters,
			metrics: [ { name: 'eventCount' }, { name: 'sessions' } ],
			orderby: [
				{
					metric: { metricName: 'eventCount' },
					desc: true,
				},
			],
			limit: GOAL_DRIVER_ROW_LIMIT_EXPANDED,
			keepEmptyRows: false,
			reportID:
				'analytics-4_goal-driver-reports_top-traffic-channels-rate_ecommerce',
		};

		const topTrafficSessionsOptions = {
			...dates,
			dimensions: [ 'sessionDefaultChannelGroup' ],
			metrics: [ { name: 'sessions' } ],
			reportID:
				'analytics-4_goal-driver-reports_top-traffic-channels-sessions_ecommerce',
		};

		const topPagesOptions = {
			...dates,
			dimensions: [ 'pagePath', 'eventName' ],
			dimensionFilters,
			metrics: [ { name: 'eventCount' } ],
			orderby: [
				{
					metric: { metricName: 'eventCount' },
					desc: true,
				},
			],
			limit: GOAL_DRIVER_ROW_LIMIT_EXPANDED,
			keepEmptyRows: false,
			reportID: 'analytics-4_goal-driver-reports_top-pages_ecommerce',
		};

		const pagePaths = [ '/test-post-1/', '/test-post-2/', '/test-post-3/' ];
		const pageTitlesOptions = {
			startDate: dates.startDate,
			endDate: dates.endDate,
			dimensions: [ 'pagePath', 'pageTitle' ],
			dimensionFilters: {
				pagePath: [ ...pagePaths ].sort(),
			},
			metrics: [ { name: 'screenPageViews' } ],
			orderby: [
				{ metric: { metricName: 'screenPageViews' }, desc: true },
			],
			limit: 15,
			reportID: 'analytics-4_get-page-titles_store:selector_options',
		};

		const visitorTypeOptions = {
			...dates,
			dimensions: [ 'newVsReturning' ],
			dimensionFilters,
			metrics: [ { name: 'eventCount' } ],
			orderby: [
				{
					metric: { metricName: 'eventCount' },
					desc: true,
				},
			],
			limit: GOAL_DRIVER_ROW_LIMIT_EXPANDED,
			keepEmptyRows: false,
			reportID: 'analytics-4_goal-driver-reports_visitor-type_ecommerce',
		};

		const citiesOptions = {
			...dates,
			dimensions: [ 'city' ],
			dimensionFilters: {
				...dimensionFilters,
				city: {
					filterType: 'emptyFilter',
					notExpression: true,
				},
			},
			metrics: [ { name: 'eventCount' } ],
			orderby: [
				{
					metric: { metricName: 'eventCount' },
					desc: true,
				},
			],
			limit: GOAL_DRIVER_ROW_LIMIT_EXPANDED,
			keepEmptyRows: false,
			reportID: 'analytics-4_goal-driver-reports_cities_ecommerce',
		};

		const countriesOptions = {
			...dates,
			dimensions: [ 'country' ],
			dimensionFilters: {
				...dimensionFilters,
				country: {
					filterType: 'emptyFilter',
					notExpression: true,
				},
			},
			metrics: [ { name: 'eventCount' } ],
			orderby: [
				{
					metric: { metricName: 'eventCount' },
					desc: true,
				},
			],
			limit: GOAL_DRIVER_ROW_LIMIT_EXPANDED,
			keepEmptyRows: false,
			reportID: 'analytics-4_goal-driver-reports_countries_ecommerce',
		};

		const deviceTypeOptions = {
			...dates,
			dimensions: [ 'deviceCategory' ],
			dimensionFilters,
			metrics: [ { name: 'eventCount' } ],
			orderby: [
				{
					metric: { metricName: 'eventCount' },
					desc: true,
				},
			],
			limit: GOAL_DRIVER_ROW_LIMIT_EXPANDED,
			keepEmptyRows: false,
			reportID: 'analytics-4_goal-driver-reports_device-type_ecommerce',
		};

		if ( loading ) {
			[
				topTrafficChannelsOptions,
				topTrafficTotalOptions,
				topTrafficRateOptions,
				topTrafficSessionsOptions,
				topPagesOptions,
				pageTitlesOptions,
				visitorTypeOptions,
				citiesOptions,
				countriesOptions,
				deviceTypeOptions,
			].forEach( ( options ) => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.startResolution( 'getReport', [ options ] );
			} );

			return;
		}

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty
					? []
					: [
							{
								dimensionValues: [
									{ value: 'Organic Search' },
								],
								metricValues: [ { value: '54' } ],
							},
							{
								dimensionValues: [ { value: 'Direct' } ],
								metricValues: [ { value: '23' } ],
							},
							{
								dimensionValues: [
									{ value: 'Organic Social' },
								],
								metricValues: [ { value: '16' } ],
							},
					  ],
			},
			{ options: topTrafficChannelsOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ topTrafficChannelsOptions ] );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty ? [] : [ { metricValues: [ { value: '100' } ] } ],
			},
			{ options: topTrafficTotalOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ topTrafficTotalOptions ] );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty
					? []
					: [
							{
								dimensionValues: [ { value: 'Direct' } ],
								metricValues: [
									{ value: '75' },
									{ value: '1000' },
								],
							},
							{
								dimensionValues: [
									{ value: 'Organic Search' },
								],
								metricValues: [
									{ value: '47' },
									{ value: '1000' },
								],
							},
							{
								dimensionValues: [
									{ value: 'Organic Social' },
								],
								metricValues: [
									{ value: '12' },
									{ value: '1000' },
								],
							},
					  ],
			},
			{ options: topTrafficRateOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ topTrafficRateOptions ] );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty
					? []
					: [ 'Direct', 'Organic Search', 'Organic Social' ].map(
							( channel ) => ( {
								dimensionValues: [ { value: channel } ],
								metricValues: [ { value: '2000' } ],
							} )
					  ),
			},
			{ options: topTrafficSessionsOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ topTrafficSessionsOptions ] );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty
					? []
					: pagePaths.map( ( pagePath, index ) => ( {
							dimensionValues: [
								{ value: pagePath },
								{
									value:
										eventNames[ 0 ] ||
										ENUM_CONVERSION_EVENTS.PURCHASE,
								},
							],
							metricValues: [
								{ value: String( 30 - index * 5 ) },
							],
					  } ) ),
			},
			{ options: topPagesOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ topPagesOptions ] );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty
					? []
					: pagePaths.map( ( pagePath, index ) => ( {
							dimensionValues: [
								{ value: pagePath },
								{ value: `Test page ${ index + 1 }` },
							],
							metricValues: [
								{ value: String( 100 - index * 10 ) },
							],
					  } ) ),
			},
			{ options: pageTitlesOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ pageTitlesOptions ] );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty
					? []
					: [
							{
								dimensionValues: [ { value: 'new' } ],
								metricValues: [ { value: '58' } ],
							},
							{
								dimensionValues: [ { value: 'returning' } ],
								metricValues: [ { value: '42' } ],
							},
					  ],
			},
			{ options: visitorTypeOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ visitorTypeOptions ] );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty
					? []
					: [
							{
								dimensionValues: [ { value: 'London' } ],
								metricValues: [ { value: '33' } ],
							},
							{
								dimensionValues: [ { value: 'New York' } ],
								metricValues: [ { value: '28' } ],
							},
							{
								dimensionValues: [ { value: 'Paris' } ],
								metricValues: [ { value: '21' } ],
							},
					  ],
			},
			{ options: citiesOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ citiesOptions ] );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty
					? []
					: [
							{
								dimensionValues: [ { value: 'United States' } ],
								metricValues: [ { value: '48' } ],
							},
							{
								dimensionValues: [
									{ value: 'United Kingdom' },
								],
								metricValues: [ { value: '24' } ],
							},
							{
								dimensionValues: [ { value: 'Germany' } ],
								metricValues: [ { value: '13' } ],
							},
					  ],
			},
			{ options: countriesOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ countriesOptions ] );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: empty
					? []
					: [
							{
								dimensionValues: [ { value: 'desktop' } ],
								metricValues: [ { value: '51' } ],
							},
							{
								dimensionValues: [ { value: 'mobile' } ],
								metricValues: [ { value: '39' } ],
							},
							{
								dimensionValues: [ { value: 'tablet' } ],
								metricValues: [ { value: '18' } ],
							},
					  ],
			},
			{ options: deviceTypeOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ deviceTypeOptions ] );
	}

	// Seeds the breakdown discovery report (which provider tabs to show) plus the
	// partial-data state, so the breakdown selectors resolve without network.
	// Empty `providerValues` keeps the widget in aggregated mode (no tabs).
	function seedBreakdown( {
		providerValues = [],
		availabilityDate,
		hasOtherSources = true,
	}: {
		providerValues?: string[];
		availabilityDate?: number;
		hasOtherSources?: boolean;
	} = {} ) {
		const dimension = 'customEvent:googlesitekit_event_provider';
		const eventFilter = {
			eventName: {
				filterType: 'inListFilter',
				value: [
					ENUM_CONVERSION_EVENTS.PURCHASE,
					ENUM_CONVERSION_EVENTS.ADD_TO_CART,
				],
			},
		};
		// The tab structure is evaluated over the fixed 90-day discovery window.
		const referenceDate = registry.select( CORE_USER ).getReferenceDate();
		const discoveryDates = {
			startDate: getPreviousDate( referenceDate, 90 ),
			endDate: referenceDate,
		};
		const options = {
			...discoveryDates,
			dimensions: [ dimension ],
			dimensionFilters: {
				[ dimension ]: {
					filterType: 'emptyFilter',
					notExpression: true,
				},
				...eventFilter,
			},
			metrics: [ { name: 'eventCount' } ],
			orderby: [ { metric: { metricName: 'eventCount' }, desc: true } ],
			reportID:
				'analytics-4_site-goals-breakdown_values_googlesitekit_event_provider',
		};

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: providerValues.map( ( value, index ) => ( {
					dimensionValues: [ { value } ],
					metricValues: [ { value: String( 100 - index ) } ],
				} ) ),
			},
			{ options }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ options ] );

		// "Other sources" = all primary-event count − the count attributed to a
		// supported provider. Existence is decided over the discovery window;
		// the displayed count over the current compare range. When
		// hasOtherSources, all (100) exceeds attributed (90) by 10.
		const eventNameFilter = {
			eventName: {
				filterType: 'inListFilter',
				value: [ ENUM_CONVERSION_EVENTS.PURCHASE ],
			},
		};

		function buildOtherSourcesOptions(
			optionDates: Record< string, string >,
			kind: string
		) {
			return {
				...optionDates,
				metrics: [ { name: 'eventCount' } ],
				dimensionFilters: {
					...eventNameFilter,
					...( 'attributed' === kind
						? {
								[ dimension ]: {
									filterType: 'inListFilter',
									value: providerValues,
								},
						  }
						: {} ),
				},
				reportID: `analytics-4_site-goals-breakdown_other-sources-${ kind }_googlesitekit_event_provider`,
			};
		}

		function seedReport(
			reportOptions: Record< string, unknown >,
			report: unknown
		) {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveGetReport( report, { options: reportOptions } );
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.finishResolution( 'getReport', [ reportOptions ] );
		}

		function compareTotals( count: number ) {
			return {
				totals: [
					{
						dimensionValues: [ { value: 'date_range_0' } ],
						metricValues: [ { value: String( count ) } ],
					},
					{
						dimensionValues: [ { value: 'date_range_1' } ],
						metricValues: [ { value: '0' } ],
					},
				],
			};
		}

		const allCount = hasOtherSources ? 100 : 90;

		// Existence over the discovery window (single-range totals).
		seedReport( buildOtherSourcesOptions( discoveryDates, 'all' ), {
			totals: [ { metricValues: [ { value: String( allCount ) } ] } ],
		} );
		seedReport( buildOtherSourcesOptions( discoveryDates, 'attributed' ), {
			totals: [ { metricValues: [ { value: '90' } ] } ],
		} );

		// Displayed count over the current compare range.
		const compareDates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		seedReport(
			buildOtherSourcesOptions( compareDates, 'all' ),
			compareTotals( allCount )
		);
		seedReport(
			buildOtherSourcesOptions( compareDates, 'attributed' ),
			compareTotals( 90 )
		);

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveIsGatheringData( false );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
			resourceAvailabilityDates: availabilityDate
				? {
						customDimension: {
							googlesitekit_event_provider: availabilityDate,
						},
				  }
				: {},
		} );
	}

	beforeEach( async () => {
		registry = createTestRegistry();
		// The breakdown notice reads this setting; `true` keeps these tests on
		// the existing notice, without the conversion tracking disclosure.
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: true } );
		provideSiteInfo( registry );
		provideUserAuthentication( registry );
		registry.dispatch( CORE_USER ).setReferenceDate( '2020-09-08' );
		// Mark the breakdown notice's throttled availability sync as already done,
		// so it doesn't schedule a background sync during these tests.
		await setItem( AVAILABILITY_SYNC_CACHE_KEY, true );
		provideUserCapabilities( registry );
		registry.dispatch( CORE_USER ).receiveGetSurveyTimeouts( [] );
		provideModules( registry, [
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: true,
				connected: true,
			},
		] );
		// The widget won't request a breakdown report until the breakdown
		// dimensions exist on the property, so these tests start from the
		// "created" state.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			availableCustomDimensions: SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS,
		} );
		registry.dispatch( MODULES_ANALYTICS_4 ).setAccountID( '12345' );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSiteGoalsSettings( {
			activeWidgets: [ 'ecommerce', 'lead' ],
		} );
		// Default to the breakdown notice being hidden (intro modal not yet
		// dismissed); individual tests opt in by dismissing the intro modal.
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

		// Default to aggregated mode (no breakdown provider values yet); tabbed
		// tests re-seed with provider values.
		seedBreakdown();
		// Default to ecommerce events in the selected date range, so the removal
		// notice does not render.
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '5' );

		receiveKeyActionChartReports();
		receiveKeyActionSessionsReports();
	} );

	it( 'renders WidgetNull when no ecommerce events are detected', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.CONTACT ] );

		const { container, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders WidgetNull when detected events array is empty', async () => {
		registry.dispatch( MODULES_ANALYTICS_4 ).setDetectedEvents( [] );

		const { container, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders the primary action section with purchase primary event', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { container, getAllByText, getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		const keyActionRow = container.querySelector(
			'.googlesitekit-site-goals-primary-action'
		);

		expect( keyActionRow ).toBeInTheDocument();
		// The row holds Sales rate, Total sales, and Total sales in the last
		// 28 days.
		expect(
			keyActionRow?.querySelectorAll( '.googlesitekit-site-goals-tile' )
		).toHaveLength( 3 );
		// The widget holds the Key action row's three tiles and the Engagement
		// rate tile.
		expect(
			container.querySelectorAll( '.googlesitekit-site-goals-tile' )
		).toHaveLength( 4 );
		expect( getByText( 'Sales rate' ) ).toBeInTheDocument();
		expect( getByText( 'Total sales' ) ).toBeInTheDocument();
		expect( getByText( '“purchase” events' ) ).toBeInTheDocument();
		expect(
			getByText( 'Total sales in the last 28 days' )
		).toBeInTheDocument();
		expect( getByText( 'Engagement rate' ) ).toBeInTheDocument();
		expect(
			getByText( 'What’s helping you reach your goals?' )
		).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by total sales' )
		).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by sales rate' )
		).toBeInTheDocument();
		expect( getByText( 'Sales by visitor type' ) ).toBeInTheDocument();
		expect( getAllByText( 'Organic Search' ).length ).toBeGreaterThan( 0 );
		// The site-wide total (100) is larger than the sum of the ranked
		// rows above (54 + 23 + 16 = 93), so these percentages only match if
		// "Top traffic channels" divides by that total rather than by the
		// visible rows.
		expect( getByText( '54%' ) ).toBeInTheDocument();
		expect( getByText( '23%' ) ).toBeInTheDocument();
		expect( getByText( '16%' ) ).toBeInTheDocument();
		expect(
			container.querySelectorAll(
				'.googlesitekit-site-goals-goal-drivers-section__tile:not(.googlesitekit-site-goals-goal-drivers-section__tile--empty)'
			)
		).toHaveLength( 3 );
	} );

	it( 'shows the Key action rate tile\'s tooltip text and a working "Learn more" link', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { container, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		const keyActionRow = container.querySelector(
			'.googlesitekit-site-goals-primary-action'
			// eslint-disable-next-line sitekit/acronym-case
		) as HTMLElement;

		const infoTooltip = keyActionRow.querySelector(
			'.googlesitekit-info-tooltip'
		);
		expect( infoTooltip ).toBeInTheDocument();

		fireEvent.mouseOver( infoTooltip as Element );

		await waitFor( () => {
			expect(
				document.querySelector( '.googlesitekit-info-tooltip__content' )
			).toBeInTheDocument();
		} );

		const tooltipContent = document.querySelector(
			'.googlesitekit-info-tooltip__content'
			// eslint-disable-next-line sitekit/acronym-case
		) as HTMLElement;

		expect(
			within( tooltipContent ).getByText( 'like making a purchase', {
				exact: false,
			} )
		).toBeInTheDocument();

		const learnMoreLink = within( tooltipContent ).getByRole( 'link', {
			name: /Learn more/,
		} );

		expect( learnMoreLink.getAttribute( 'href' ) ).toEqual(
			expect.stringContaining( 'doc=site-goals-online-store-key-action' )
		);
	} );

	it( 'shows 90 days in the chart tile title when the date range is the last 90 days', async () => {
		registry.dispatch( CORE_USER ).setDateRange( 'last-90-days' );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		provideAnalytics4MockReport(
			registry,
			buildPrimaryEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.PURCHASE
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '5' );
		receiveKeyActionChartReports();
		receiveKeyActionSessionsReports();

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Total sales in the last 90 days' )
		).toBeInTheDocument();
	} );

	it( 'should show "Total sales in the last 27 days" for a 28-day custom range that ends today', async () => {
		registry.dispatch( CORE_USER ).setDateRangeSelection( {
			type: 'custom',
			startDate: '2020-08-12',
			endDate: '2020-09-08',
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		provideAnalytics4MockReport(
			registry,
			buildPrimaryEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.PURCHASE
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '5' );
		receiveKeyActionChartReports();
		receiveKeyActionSessionsReports();

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Total sales in the last 27 days' )
		).toBeInTheDocument();
	} );

	it( 'renders a collapsible widget', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByRole, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByRole( 'button', {
				name: 'Online store performance Hide section',
			} )
		).toBeInTheDocument();
	} );

	it( 'falls back to add_to_cart when purchase is not detected', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.ADD_TO_CART ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.ADD_TO_CART
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.ADD_TO_CART ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Add to cart rate' ) ).toBeInTheDocument();
		expect( getByText( 'Products added to cart' ) ).toBeInTheDocument();
		expect( getByText( '“add_to_cart” events' ) ).toBeInTheDocument();
		expect(
			getByText( 'Products added to cart in the last 28 days' )
		).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by total sales' )
		).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by sales rate' )
		).toBeInTheDocument();
		expect( getByText( 'Sales by visitor type' ) ).toBeInTheDocument();
	} );

	it( 'uses purchase as primary event when both purchase and add_to_cart are detected', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.PURCHASE,
				ENUM_CONVERSION_EVENTS.ADD_TO_CART,
			] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		const secondaryEventsReport = buildVisitorEngagementEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.ADD_TO_CART
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );
		provideAnalytics4MockReport( registry, secondaryEventsReport );

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Sales rate' ) ).toBeInTheDocument();
		expect( getByText( 'Total sales' ) ).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by total sales' )
		).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by sales rate' )
		).toBeInTheDocument();
		expect( getByText( 'Sales by visitor type' ) ).toBeInTheDocument();
	} );

	it( 'computes zero rate when sessions count is zero', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ], {
			empty: true,
		} );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetReport( { rows: [] }, { options: primaryEventReport } );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ primaryEventReport ] );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetReport( { totals: [] }, { options: engagementReport } );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ engagementReport ] );

		const { getAllByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getAllByText( '0%' ).length ).toBeGreaterThanOrEqual( 1 );
		expect(
			getAllByText( /No data to display: .* any sales yet/i ).length
		).toBeGreaterThan( 0 );
	} );

	it( 'renders loading state while reports are being resolved', () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ], {
			loading: true,
		} );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [ primaryEventReport ] );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [ engagementReport ] );

		const { container, unmount } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);

		expect(
			container.querySelector( '.googlesitekit-preview-block' )
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-goal-drivers-group'
			)
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-goal-drivers-group .googlesitekit-preview-block'
			)
		).toBeInTheDocument();
		unmount();
	} );

	it( 'should render the loading state while only the Key action sessions report is resolving', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const primaryReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		provideAnalytics4MockReport( registry, primaryReport );
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [
				buildKeyActionSessionsReportOptions(
					dates,
					ENUM_CONVERSION_EVENTS.PURCHASE
				) as ReportOptions,
			] );

		const { container, unmount, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		// Let every other report settle, so only the sessions report is loading.
		await waitForRegistry();

		expect(
			container.querySelector(
				'.googlesitekit-site-goals-tiles-group.googlesitekit-preview-block'
			)
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-primary-action'
			)
		).not.toBeInTheDocument();
		unmount();
	} );

	it( 'should render the error state when the Key action sessions report fails', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const primaryReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const keyActionSessionsReport = buildKeyActionSessionsReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		) as ReportOptions;
		provideAnalytics4MockReport( registry, primaryReport );
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		registry.dispatch( MODULES_ANALYTICS_4 ).setErrorForSelector(
			{
				code: 400,
				message: 'Key action sessions failed',
				data: {
					status: 400,
					reason: 'badRequest',
				},
			},
			'getReport',
			[ keyActionSessionsReport ]
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ keyActionSessionsReport ] );

		const { container, getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Key action sessions failed' ) ).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-primary-action'
			)
		).not.toBeInTheDocument();
	} );

	it( 'renders the breakdown notice in the aggregated state and shows the tooltip on dismiss', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		// Both ecommerce plugins active, so the "both plugins" notice copy shows.
		provideSiteInfo( registry, {
			hasMultipleActiveEcommerceEventProviders: true,
		} );
		// Aggregated state: intro modal dismissed and the breakdown dimensions
		// not yet created, so the notice offers the breakdown instead.
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setSettings( { availableCustomDimensions: [] } );
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [ SITE_GOALS_INTRO_MODAL_BANNER ] );
		fetchMock.postOnce(
			new RegExp( '^/google-site-kit/v1/core/user/data/dismiss-item' ),
			{ body: [], status: 200 }
		);

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		// The breakdown notice in the widget only renders once the primary
		// section has loaded (it shows a skeleton while loading), so seed the
		// reports as loaded.
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		provideAnalytics4MockReport(
			registry,
			buildPrimaryEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.PURCHASE
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'See how different plugins contribute to your goals' )
		).toBeInTheDocument();

		fireEvent.click( getByText( 'No thanks' ) );

		await waitFor( () => {
			expect(
				registry.select( CORE_UI ).getValue( 'admin-screen-tooltip' )
			).toMatchObject( { isTooltipVisible: true } );
		} );
	} );

	it( 'renders goal drivers loading state while primary section stays visible', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ], {
			loading: true,
		} );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { container, unmount, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			container.querySelector(
				'.googlesitekit-site-goals-primary-action'
			)
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-goal-drivers-group'
			)
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-goal-drivers-group .googlesitekit-preview-block'
			)
		).toBeInTheDocument();
		unmount();
	} );

	it( 'renders goal drivers error state without replacing the full widget', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		const goalDriverDates = selectSiteGoalsDateRangeDates(
			registry.select as Select
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const goalDriverReportOptions = {
			...goalDriverDates,
			dimensions: [ 'sessionDefaultChannelGroup' ],
			dimensionFilters: {
				eventName: {
					filterType: 'inListFilter',
					value: [ ENUM_CONVERSION_EVENTS.PURCHASE ],
				},
			},
			metrics: [ { name: 'eventCount' } ],
			orderby: [
				{
					metric: { metricName: 'eventCount' },
					desc: true,
				},
			],
			limit: GOAL_DRIVER_ROW_LIMIT_EXPANDED,
			keepEmptyRows: false,
			reportID:
				'analytics-4_goal-driver-reports_top-traffic-channels_ecommerce',
		};

		registry.dispatch( MODULES_ANALYTICS_4 ).setErrorForSelector(
			{
				code: 400,
				message: 'Data loading failed',
				data: {
					status: 400,
					reason: 'badRequest',
				},
			},
			'getReport',
			[ goalDriverReportOptions ]
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ goalDriverReportOptions ] );

		const { container, getByText, waitForRegistry, unmount } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Data loading failed' ) ).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-primary-action'
			)
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-goal-drivers-group'
			)
		).toBeInTheDocument();
		unmount();
	} );

	it( 'renders engagement rate tile with compare values', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Engagement rate' ) ).toBeInTheDocument();
		expect(
			getByText( 'How are your visitors engaging?' )
		).toBeInTheDocument();
	} );

	it( 'renders add_to_cart secondary tile when primary is purchase', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.PURCHASE,
				ENUM_CONVERSION_EVENTS.ADD_TO_CART,
			] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		const secondaryEventsReport = buildVisitorEngagementEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.ADD_TO_CART
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.ADD_TO_CART ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: [
					{
						dimensionValues: [
							{ value: ENUM_CONVERSION_EVENTS.ADD_TO_CART },
							{ value: 'date_range_0' },
						],
						metricValues: [ { value: '50' } ],
					},
					{
						dimensionValues: [
							{ value: ENUM_CONVERSION_EVENTS.ADD_TO_CART },
							{ value: 'date_range_1' },
						],
						metricValues: [ { value: '40' } ],
					},
				],
			},
			{ options: secondaryEventsReport }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ secondaryEventsReport ] );

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Products added to cart' ) ).toBeInTheDocument();
		expect( getByText( '“add_to_cart” events' ) ).toBeInTheDocument();
	} );

	it( 'renders secondary visitor engagement loading state without replacing primary tiles', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.PURCHASE,
				ENUM_CONVERSION_EVENTS.ADD_TO_CART,
			] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		const visitorEngagementReport =
			buildVisitorEngagementEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.ADD_TO_CART
			);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [ visitorEngagementReport ] );

		const { container, getByText, unmount, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Sales rate' ) ).toBeInTheDocument();
		expect( getByText( 'Total sales' ) ).toBeInTheDocument();
		expect( getByText( 'Products added to cart' ) ).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-visitor-engagement .googlesitekit-preview-block'
			)
		).toBeInTheDocument();
		unmount();
	} );

	it( 'renders secondary visitor engagement error state without replacing primary tiles', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.PURCHASE,
				ENUM_CONVERSION_EVENTS.ADD_TO_CART,
			] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		const visitorEngagementReport =
			buildVisitorEngagementEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.ADD_TO_CART
			);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );
		registry.dispatch( MODULES_ANALYTICS_4 ).setErrorForSelector(
			{
				code: 400,
				message: 'Data loading failed',
				data: {
					status: 400,
					reason: 'badRequest',
				},
			},
			'getReport',
			[ visitorEngagementReport ]
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ visitorEngagementReport ] );

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Sales rate' ) ).toBeInTheDocument();
		expect( getByText( 'Total sales' ) ).toBeInTheDocument();
		expect( getByText( 'Products added to cart' ) ).toBeInTheDocument();
		expect( getByText( 'Data loading failed' ) ).toBeInTheDocument();
	} );

	it( 'does not render add_to_cart secondary tile when deselected', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.PURCHASE,
				ENUM_CONVERSION_EVENTS.ADD_TO_CART,
			] );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSiteGoalsSettings( {
			activeWidgets: [ 'ecommerce', 'lead' ],
			visitorEngagement: {
				[ GOAL_TYPES.ECOMMERCE ]: [],
				[ GOAL_TYPES.LEAD ]: [],
			},
		} );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByText, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Engagement rate' ) ).toBeInTheDocument();
		expect(
			queryByText( 'Products added to cart' )
		).not.toBeInTheDocument();
		expect( queryByText( '“add_to_cart” events' ) ).not.toBeInTheDocument();
	} );

	it( 'does not render secondary add_to_cart tile when primary is add_to_cart', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.ADD_TO_CART ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.ADD_TO_CART
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.ADD_TO_CART ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { getAllByText, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		// "Products added to cart" appears exactly once — in the primary action section only.
		// No secondary ecommerce tile should appear in the visitor engagement section.
		expect( getAllByText( 'Products added to cart' ) ).toHaveLength( 1 );
		// Primary add_to_cart tile in primary action should still render.
		expect( queryByText( '“add_to_cart” events' ) ).toBeInTheDocument();
		// No additional secondary add_to_cart subtitle in visitor engagement section.
		expect(
			queryByText( 'How are your visitors engaging?' )
		).toBeInTheDocument();
	} );

	it( 'should track and dispatch an up vote on thumbs-up click', async () => {
		fetchMock.post( feedbackEndpoint, {
			status: 200,
			body: { success: true },
		} );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByRole, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);
		await waitForRegistry();

		mockTrackEvent.mockClear();

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-widget-survey',
			'vote_up',
			'ecommerce'
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_widget_online_store',
						key: 'vote',
						value: 'up',
					},
				},
			} )
		);
	} );

	it( 'should track and dispatch a down vote on thumbs-down click', async () => {
		fetchMock.post( feedbackEndpoint, {
			status: 200,
			body: { success: true },
		} );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const primaryEventReport = buildPrimaryEventReportOptions(
			dates,
			ENUM_CONVERSION_EVENTS.PURCHASE
		);
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		provideAnalytics4MockReport( registry, primaryEventReport );
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByRole, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);
		await waitForRegistry();

		mockTrackEvent.mockClear();

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-widget-survey',
			'vote_down',
			'ecommerce'
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_widget_online_store',
						key: 'vote',
						value: 'down',
					},
				},
			} )
		);
	} );

	function seedReadyReports() {
		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		provideAnalytics4MockReport(
			registry,
			buildPrimaryEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.PURCHASE
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
	}

	function seedBreakdownDimensions( gatheringData: boolean ) {
		registry.dispatch( MODULES_ANALYTICS_4 ).setSettings( {
			availableCustomDimensions: SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS,
		} );
		SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS.forEach( ( customDimension ) => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveIsCustomDimensionGatheringData( {
					customDimension,
					gatheringData,
				} );
		} );
	}

	it( 'renders the gathering breakdown data badge when the dimensions are gathering data', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedReadyReports();
		seedBreakdownDimensions( true );

		const { getByRole, getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByRole( 'button', {
				name: 'Online store performance Hide section',
			} )
		).not.toContainElement( getByText( 'Gathering breakdown data' ) );
	} );

	it( 'does not render the gathering breakdown data badge when the dimensions have data available', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedReadyReports();
		seedBreakdownDimensions( false );

		const { queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			queryByText( 'Gathering breakdown data' )
		).not.toBeInTheDocument();
	} );

	it( 'renders the gathering breakdown data badge alongside the breakdown success notice', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedReadyReports();
		seedBreakdownDimensions( true );

		// Mark this widget as the instance that just enabled the breakdown so the
		// success notice from #12801 renders.
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_ORIGIN_FORM_KEY ]: BREAKDOWN_ORIGIN_WIDGET,
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.ECOMMERCE,
			} );

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Gathering breakdown data' ) ).toBeInTheDocument();
		expect(
			getByText( /Sales plugin breakdown is now active/i )
		).toBeInTheDocument();
	} );

	// Seeds the Key action, visitor engagement, and goal driver reports for a
	// breakdown tab whose section reports use the given provider filter.
	function seedTabbedReports( breakdownFilter: Record< string, unknown > ) {
		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		provideAnalytics4MockReport(
			registry,
			buildPrimaryEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.PURCHASE,
				breakdownFilter
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildKeyActionSessionsReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.PURCHASE,
				breakdownFilter
			) as ReportOptions
		);
		// The Key action rate is out of all site sessions on every tab.
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		// The Engagement rate tile is scoped to the tab.
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates, breakdownFilter )
		);
		provideAnalytics4MockReport(
			registry,
			buildVisitorEngagementEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.ADD_TO_CART,
				breakdownFilter
			)
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ], {
			breakdownFilter,
		} );
	}

	it( 'stays in aggregated mode with no tabs and no deactivated plugin notice when no provider values exist', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		provideAnalytics4MockReport(
			registry,
			buildPrimaryEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.PURCHASE
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const { queryByRole, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( queryByRole( 'tab' ) ).not.toBeInTheDocument();
		expect(
			queryByText( 'Online store plugin no longer found' )
		).not.toBeInTheDocument();
	} );

	it( 'renders breakdown tabs with provider labels and an Other sources tab', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedBreakdown( {
			providerValues: [ 'woocommerce', 'easy-digital-downloads' ],
		} );
		// The first provider tab is active by default.
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );

		const { getByRole, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByRole( 'tab', { name: 'WooCommerce' } )
		).toBeInTheDocument();
		expect(
			getByRole( 'tab', { name: 'Easy Digital Downloads' } )
		).toBeInTheDocument();
		expect(
			getByRole( 'tab', { name: 'Other sources' } )
		).toBeInTheDocument();
	} );

	it( 'should compute the rate on a store tab from its sessions with a Key action out of all site sessions', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedBreakdown( {
			providerValues: [ 'woocommerce', 'easy-digital-downloads' ],
		} );
		const breakdownFilter = { [ PROVIDER_DIMENSION ]: 'woocommerce' };
		seedTabbedReports( breakdownFilter );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		function totals( current: string[], previous: string[] ) {
			return {
				totals: [
					{
						dimensionValues: [ { value: 'date_range_0' } ],
						metricValues: current.map( ( value ) => ( { value } ) ),
					},
					{
						dimensionValues: [ { value: 'date_range_1' } ],
						metricValues: previous.map( ( value ) => ( {
							value,
						} ) ),
					},
				],
			};
		}

		// 50 of the site's 1,000 sessions add 6 products each on this tab.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: [
					{
						dimensionValues: [
							{ value: ENUM_CONVERSION_EVENTS.PURCHASE },
							{ value: 'date_range_0' },
						],
						metricValues: [ { value: '300' } ],
					},
				],
			},
			{
				options: buildPrimaryEventReportOptions(
					dates,
					ENUM_CONVERSION_EVENTS.PURCHASE,
					breakdownFilter
				),
			}
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetReport( totals( [ '50' ], [ '20' ] ), {
				options: buildKeyActionSessionsReportOptions(
					dates,
					ENUM_CONVERSION_EVENTS.PURCHASE,
					breakdownFilter
				),
			} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetReport( totals( [ '0.5', '1000' ], [ '0.5', '800' ] ), {
				options: buildEngagementReportOptions( dates ),
			} );
		// The tab's own sessions must not be used for the rate.
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetReport( totals( [ '0.5', '200' ], [ '0.5', '100' ] ), {
				options: buildEngagementReportOptions( dates, breakdownFilter ),
			} );

		const { container, getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		const rateTile = container.querySelector(
			'.googlesitekit-site-goals-primary-action .googlesitekit-site-goals-tile'
			// eslint-disable-next-line sitekit/acronym-case
		) as HTMLElement;

		expect(
			within( rateTile ).getByText( 'Sales rate' )
		).toBeInTheDocument();
		expect( within( rateTile ).getByText( '5%' ) ).toBeInTheDocument();
		expect(
			within( rateTile ).getByText( 'of 1,000 total sessions' )
		).toBeInTheDocument();
		// 5% now against 20 of 800 sessions (2.5%) before.
		expect( within( rateTile ).getByText( '+100%' ) ).toBeInTheDocument();
		expect( getByText( '300' ) ).toBeInTheDocument();
	} );

	it( 'renders the partial data badge on each section in the tabbed view', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		// Availability date (2026) is after the reference date range, so the
		// dimension is in partial data state.
		seedBreakdown( {
			providerValues: [ 'woocommerce' ],
			availabilityDate: 20260519,
		} );
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );

		const { getAllByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		// Key action, visitor engagement and goal drivers each get a badge.
		expect( getAllByText( 'Partial data' ).length ).toBeGreaterThanOrEqual(
			3
		);
	} );

	it( 'does not render the partial data badge when not in partial data state', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		// Availability date before the date range → full data, not partial.
		seedBreakdown( {
			providerValues: [ 'woocommerce' ],
			availabilityDate: 20200101,
		} );
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );

		const { queryByText, getByRole, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		// Tabs still render, but no partial data badge.
		expect(
			getByRole( 'tab', { name: 'WooCommerce' } )
		).toBeInTheDocument();
		expect( queryByText( 'Partial data' ) ).not.toBeInTheDocument();
	} );

	it( 'renders only the Key action on the Other sources tab', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedBreakdown( { providerValues: [ 'woocommerce' ] } );
		// Initial (woocommerce) tab reports. The Other sources tab applies no
		// section filter (its single metric comes from the breakdown report seeded
		// above), so it falls back to the unfiltered primary/engagement reports.
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );
		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		provideAnalytics4MockReport(
			registry,
			buildPrimaryEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.PURCHASE
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		fireEvent.click( getByRole( 'tab', { name: 'Other sources' } ) );

		await waitFor( () => {
			expect( getByText( 'Key action' ) ).toBeInTheDocument();
		} );
		// Only the aggregate total renders: no chart tile, no engagement
		// section, and no drivers.
		expect( getByText( 'Total sales' ) ).toBeInTheDocument();
		expect(
			queryByText( 'Total sales in the last 28 days' )
		).not.toBeInTheDocument();
		expect(
			queryByText( 'How are your visitors engaging?' )
		).not.toBeInTheDocument();
		expect(
			queryByText( 'What’s helping you reach your goals?' )
		).not.toBeInTheDocument();
	} );

	it( 'renders the deactivated plugin notice on a store tab whose plugin is not active', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [ 'easy-digital-downloads' ],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedBreakdown( { providerValues: [ 'woocommerce' ] } );
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );

		const { getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Online store plugin no longer found' )
		).toBeInTheDocument();
	} );

	it( 'renders no deactivated plugin notice when the store tab plugin is still active', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [ 'woocommerce' ],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedBreakdown( { providerValues: [ 'woocommerce' ] } );
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );

		const { queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			queryByText( 'Online store plugin no longer found' )
		).not.toBeInTheDocument();
	} );

	it( 'shows the deactivated plugin notice on the WooCommerce tab and hides it after a click on the Easy Digital Downloads tab', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [ 'easy-digital-downloads' ],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedBreakdown( {
			providerValues: [ 'woocommerce', 'easy-digital-downloads' ],
		} );
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );
		seedTabbedReports( {
			[ PROVIDER_DIMENSION ]: 'easy-digital-downloads',
		} );

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Online store plugin no longer found' )
		).toBeInTheDocument();

		fireEvent.click(
			getByRole( 'tab', { name: 'Easy Digital Downloads' } )
		);

		await waitFor( () => {
			expect(
				queryByText( 'Online store plugin no longer found' )
			).not.toBeInTheDocument();
		} );
	} );

	it( 'hides the deactivated plugin notice after a click on the Other sources tab', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedBreakdown( { providerValues: [ 'woocommerce' ] } );
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );
		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		provideAnalytics4MockReport(
			registry,
			buildPrimaryEventReportOptions(
				dates,
				ENUM_CONVERSION_EVENTS.PURCHASE
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Online store plugin no longer found' )
		).toBeInTheDocument();

		fireEvent.click( getByRole( 'tab', { name: 'Other sources' } ) );

		await waitFor( () => {
			expect(
				queryByText( 'Online store plugin no longer found' )
			).not.toBeInTheDocument();
		} );
	} );

	it( 'replaces the widget without tabs with the removal notice when no ecommerce plugin is active and the selected date range has no ecommerce events', async () => {
		provideSiteInfo( registry, {
			hasActiveEcommerceEventProviders: false,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'purchase' ] );
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '0' );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		provideAnalytics4MockReport(
			registry,
			buildPrimaryEventReportOptions( dates, 'purchase' )
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);

		const {
			container,
			getByRole,
			getByText,
			queryByText,
			waitForRegistry,
		} = render( <OnlineStorePerformanceWidget { ...widgetProps } />, {
			registry,
		} );
		await waitForRegistry();

		expect(
			getByText( /Online store performance was removed/ )
		).toBeInTheDocument();
		expect( getByRole( 'button', { name: /Got it/ } ) ).toBeInTheDocument();
		expect( queryByText( 'Key action' ) ).not.toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-widget--analyticsOnlineStorePerformance'
			)
		).not.toBeInTheDocument();
	} );

	it( 'replaces the tabs and the "Online store plugin no longer found" notice with the removal notice when no ecommerce plugin is active and the selected date range has no ecommerce events', async () => {
		provideSiteInfo( registry, {
			hasActiveEcommerceEventProviders: false,
			activeConversionEventProviders: [],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'purchase' ] );
		seedBreakdown( { providerValues: [ 'woocommerce' ] } );
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '0' );

		const { getByText, queryByRole, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( /Online store performance was removed/ )
		).toBeInTheDocument();
		expect( queryByRole( 'tab' ) ).not.toBeInTheDocument();
		expect(
			queryByText( 'Online store plugin no longer found' )
		).not.toBeInTheDocument();
	} );

	it( 'renders the widget when an ecommerce plugin is active and the selected date range has no ecommerce events', async () => {
		provideSiteInfo( registry, {
			hasActiveEcommerceEventProviders: true,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'purchase' ] );
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '0' );
		seedReadyReports();

		const { getByText, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Key action' ) ).toBeInTheDocument();
		expect(
			queryByText( /Online store performance was removed/ )
		).not.toBeInTheDocument();
	} );

	it( 'renders the widget when no ecommerce plugin is active and the selected date range has ecommerce events', async () => {
		provideSiteInfo( registry, {
			hasActiveEcommerceEventProviders: false,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'purchase' ] );
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '4' );
		seedReadyReports();

		const { getByText, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Key action' ) ).toBeInTheDocument();
		expect(
			queryByText( /Online store performance was removed/ )
		).not.toBeInTheDocument();
	} );

	it( 'shows the widget title and a loading block when no ecommerce plugin is active and the report of ecommerce events is loading', () => {
		provideSiteInfo( registry, {
			hasActiveEcommerceEventProviders: false,
		} );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'purchase' ] );

		seedReadyReports();

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [
				buildSiteGoalsEventCountReportOptions( registry, 'ecommerce' ),
			] );

		const { container, getByText, queryByText, unmount } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);

		expect( getByText( 'Online store performance' ) ).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-widget--analyticsOnlineStorePerformance .googlesitekit-preview-block'
			)
		).toBeInTheDocument();
		expect( queryByText( 'Key action' ) ).not.toBeInTheDocument();
		expect(
			queryByText( /Online store performance was removed/ )
		).not.toBeInTheDocument();
		unmount();
	} );

	it( 'keeps the same widget element across re-renders', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedReadyReports();

		const { container, rerender, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		const widgetElement = container.querySelector(
			'.googlesitekit-widget--analyticsOnlineStorePerformance'
		);
		expect( widgetElement ).toBeInTheDocument();

		rerender( <OnlineStorePerformanceWidget { ...widgetProps } /> );

		expect(
			container.querySelector(
				'.googlesitekit-widget--analyticsOnlineStorePerformance'
			)
		).toBe( widgetElement );
	} );

	it( 'observes the widget element after it renders', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedReadyReports();

		const { container, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getObservedElements() ).toContain(
			container.querySelector(
				'.googlesitekit-widget--analyticsOnlineStorePerformance'
			)
		);
	} );

	it( 'should render the insight notice above the Key action section and the AI disclosure line next to "Is this section helpful?" when the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedReadyReports();
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				text: 'Purchases are up 40% over the past 28 days.',
			},
			{
				goalType: GOAL_TYPES.ECOMMERCE,
				tabID: '',
				endDate: '2020-09-07',
			}
		);

		const { container, getByRole, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry, features: [ 'siteGoalsInsights' ] }
		);
		await waitForRegistry();

		const notice = getByRole( 'status' );

		expect( notice ).toHaveTextContent(
			'Purchases are up 40% over the past 28 days.'
		);
		expect(
			notice.compareDocumentPosition(
				container.querySelector(
					'.googlesitekit-site-goals-primary-action'
				) as Element
			)
		).toBe( Node.DOCUMENT_POSITION_FOLLOWING );
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-widget__footer'
			)
		).toHaveTextContent(
			/^AI-generatedThis section contains data created using AI and may contain mistakes\. Learn more.*Is this section helpful\?/
		);
	} );

	it( 'should request no insight for the whole widget while the provider tabs load when the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedReadyReports();
		// The report the provider tabs come from is still loading.
		registry.dispatch( MODULES_ANALYTICS_4 ).startResolution( 'getReport', [
			{
				startDate: '2020-06-10',
				endDate: '2020-09-08',
				dimensions: [ PROVIDER_DIMENSION ],
				dimensionFilters: {
					[ PROVIDER_DIMENSION ]: {
						filterType: 'emptyFilter',
						notExpression: true,
					},
					eventName: {
						filterType: 'inListFilter',
						value: [
							ENUM_CONVERSION_EVENTS.PURCHASE,
							ENUM_CONVERSION_EVENTS.ADD_TO_CART,
						],
					},
				},
				metrics: [ { name: 'eventCount' } ],
				orderby: [
					{ metric: { metricName: 'eventCount' }, desc: true },
				],
				reportID:
					'analytics-4_site-goals-breakdown_values_googlesitekit_event_provider',
			},
		] );
		fetchMock.post( conversionInsightsEndpoint, { body: {}, status: 200 } );

		const { container, getByRole, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry, features: [ 'siteGoalsInsights' ] }
		);
		await waitForRegistry();

		expect(
			getByRole( 'status' ).querySelector(
				'.googlesitekit-ai-insight-preview'
			)
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-widget__footer'
			)
		).not.toHaveTextContent(
			/This section contains data created using AI/
		);
		expect( fetchMock ).not.toHaveFetched( conversionInsightsEndpoint );
	} );

	it( 'should render the insight of the open provider tab and the AI disclosure line when the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		// The provider dimension has data from before "Last 28 days" starts on
		// 2020-08-12, so the tabs are not in the partial data state.
		seedBreakdown( {
			providerValues: [ 'woocommerce' ],
			availabilityDate: 20200101,
		} );
		seedTabbedReports( { [ PROVIDER_DIMENSION ]: 'woocommerce' } );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				text: 'WooCommerce purchases are up 30% over the past 28 days.',
			},
			{
				goalType: GOAL_TYPES.ECOMMERCE,
				tabID: 'woocommerce',
				endDate: '2020-09-07',
			}
		);

		const { getByRole, getByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{ registry, features: [ 'siteGoalsInsights' ] }
		);
		await waitForRegistry();

		expect( getByRole( 'status' ) ).toHaveTextContent(
			'WooCommerce purchases are up 30% over the past 28 days.'
		);
		expect(
			getByText( /This section contains data created using AI/ )
		).toBeInTheDocument();
	} );

	it( 'should render "Is this section helpful?" without the AI disclosure line when the insight has nothing to show and the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedReadyReports();
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( null, {
				goalType: GOAL_TYPES.ECOMMERCE,
				tabID: '',
				endDate: '2020-09-07',
			} );

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{
				registry,
				features: [ 'siteGoalsInsights' ],
			}
		);
		await waitForRegistry();

		expect( getByText( 'Is this section helpful?' ) ).toBeInTheDocument();
		expect( getByRole( 'status' ) ).toBeEmptyDOMElement();
		expect(
			queryByText( /This section contains data created using AI/ )
		).not.toBeInTheDocument();
	} );

	it( 'should render neither the insight notice nor the AI disclosure line when the `siteGoalsInsights` feature flag is disabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		seedReadyReports();
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				text: 'Purchases are up 40% over the past 28 days.',
			},
			{
				goalType: GOAL_TYPES.ECOMMERCE,
				tabID: '',
				endDate: '2020-09-07',
			}
		);

		const { container, getByText, queryByText, waitForRegistry } = render(
			<OnlineStorePerformanceWidget { ...widgetProps } />,
			{
				registry,
			}
		);
		await waitForRegistry();

		expect( getByText( 'Is this section helpful?' ) ).toBeInTheDocument();
		expect(
			queryByText( 'Purchases are up 40% over the past 28 days.', {
				exact: false,
			} )
		).not.toBeInTheDocument();
		expect(
			queryByText( /This section contains data created using AI/ )
		).not.toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-site-goals-widget__footer'
			)
		).not.toBeInTheDocument();
	} );
} );
