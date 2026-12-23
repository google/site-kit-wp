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
import {
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
} from '@/js/googlesitekit/constants';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import {
	CORE_USER,
	PERMISSION_READ_SHARED_MODULE_DATA,
} from '@/js/googlesitekit/datastore/user/constants';
import { getMetaCapabilityPropertyName } from '@/js/googlesitekit/datastore/util/permissions';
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
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { conversionInsight } from '@/js/modules/analytics-4/datastore/__fixtures__';
import {
	ENUM_CONVERSION_EVENTS,
	FORM_CUSTOM_DIMENSIONS_CREATE,
	MODULES_ANALYTICS_4,
} from '@/js/modules/analytics-4/datastore/constants';
import { provideAnalytics4MockReport } from '@/js/modules/analytics-4/utils/data-mock';
import { getPreviousDate } from '@/js/util';
import * as tracking from '@/js/util/tracking';
import { mockIntersectionObserver } from '@tests/js/mock-browser-utils';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import {
	createTestRegistry,
	fireEvent,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	render,
	waitFor,
	within,
} from '@tests/js/test-utils';
import { provideUserCapabilities } from '@tests/js/utils';
import LeadGenerationPerformanceWidget from './LeadGenerationPerformanceWidget';

type WidgetComponentProps = ReturnType< typeof getWidgetComponentProps >;

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'LeadGenerationPerformanceWidget', () => {
	let registry: Registry;

	const { getObservedElements } = mockIntersectionObserver();

	const widgetProps: WidgetComponentProps = getWidgetComponentProps(
		'analyticsLeadGenerationPerformance'
	);

	function buildLeadEventsReportOptions(
		dates: Record< string, unknown >,
		leadEvents: string[],
		breakdownFilter: Record< string, unknown > = {}
	) {
		return {
			...dates,
			metrics: [ { name: 'eventCount' } ],
			dimensions: [ { name: 'eventName' } ],
			dimensionFilters: {
				eventName: {
					filterType: 'inListFilter',
					value: leadEvents,
				},
				...breakdownFilter,
			},
			reportID:
				'analytics-4_lead-generation-performance-widget_widget_leadEventsReportOptions',
		};
	}

	// The Key action sessions report shares the lead events report's dates
	// and filters, and requests the sessions that hold any of those events.
	function toKeyActionSessionsReportOptions(
		leadEventsReportOptions: ReturnType<
			typeof buildLeadEventsReportOptions
		>
	) {
		const {
			startDate,
			endDate,
			compareStartDate,
			compareEndDate,
			dimensionFilters,
		} = leadEventsReportOptions as typeof leadEventsReportOptions &
			Record< string, unknown >;

		return {
			startDate,
			endDate,
			compareStartDate,
			compareEndDate,
			metrics: [ { name: 'sessions' } ],
			dimensionFilters,
			reportID: 'analytics-4_goal-driver-reports_key-action-sessions',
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
	 * Adds the chart tile's report for one set of lead events.
	 *
	 * @since 1.188.0
	 *
	 * @param {Array}  leadEvents        The lead events the test detects.
	 * @param {Object} [breakdownFilter] The form tab's filter, empty for no tab.
	 * @return {void}
	 */
	function receiveKeyActionChartReport(
		leadEvents: string[],
		breakdownFilter: Record< string, unknown > = {}
	) {
		provideAnalytics4MockReport(
			registry,
			getKeyActionChartReportOptions( {
				dates: selectSiteGoalsDateRangeDates(
					registry.select as Select
				),
				eventNames: leadEvents,
				goalType: GOAL_TYPES.LEAD,
				breakdownFilter,
			} )
		);
	}

	// A metrics-only compare report whose totals carry one row per date range.
	function buildTotals( count: number ) {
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
				'analytics-4_goal-driver-reports_top-traffic-channels_lead',
		};

		const topTrafficTotalOptions = {
			...dates,
			dimensionFilters,
			metrics: [ { name: 'eventCount' } ],
			reportID:
				'analytics-4_goal-driver-reports_top-traffic-channels-total_lead',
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
				'analytics-4_goal-driver-reports_top-traffic-channels-rate_lead',
		};

		const topTrafficSessionsOptions = {
			...dates,
			dimensions: [ 'sessionDefaultChannelGroup' ],
			metrics: [ { name: 'sessions' } ],
			reportID:
				'analytics-4_goal-driver-reports_top-traffic-channels-sessions_lead',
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
			reportID: 'analytics-4_goal-driver-reports_top-pages_lead',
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
			reportID: 'analytics-4_goal-driver-reports_visitor-type_lead',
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
			reportID: 'analytics-4_goal-driver-reports_cities_lead',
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
			reportID: 'analytics-4_goal-driver-reports_countries_lead',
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
										ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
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
								metricValues: [ { value: '37' } ],
							},
							{
								dimensionValues: [ { value: 'New York' } ],
								metricValues: [ { value: '31' } ],
							},
							{
								dimensionValues: [ { value: 'Paris' } ],
								metricValues: [ { value: '19' } ],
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
								metricValues: [ { value: '53' } ],
							},
							{
								dimensionValues: [
									{ value: 'United Kingdom' },
								],
								metricValues: [ { value: '29' } ],
							},
							{
								dimensionValues: [ { value: 'Germany' } ],
								metricValues: [ { value: '16' } ],
							},
					  ],
			},
			{ options: countriesOptions }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ countriesOptions ] );
	}

	const FORM_DIMENSION = 'customEvent:googlesitekit_form_id';
	const formMetadataEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/analytics-4/data/form-metadata'
	);

	// Seeds the breakdown discovery report (which form tabs to show) plus the
	// partial-data state, so the breakdown selectors resolve without network.
	// Empty `formIDs` keeps the widget in aggregated mode (no tabs).
	function seedBreakdown( {
		formIDs = [],
		availabilityDate,
		hasOtherSources = true,
		formPages = {},
		formProviders = {},
	}: {
		formIDs?: string[];
		availabilityDate?: number;
		hasOtherSources?: boolean;
		formPages?: Record< string, string[] >;
		formProviders?: Record< string, string >;
	} = {} ) {
		// The tab structure is evaluated over the fixed 90-day discovery window.
		const referenceDate = registry.select( CORE_USER ).getReferenceDate();
		const discoveryDates = {
			startDate: getPreviousDate( referenceDate, 90 ),
			endDate: referenceDate,
		};
		const options = {
			...discoveryDates,
			dimensions: [ FORM_DIMENSION ],
			dimensionFilters: {
				[ FORM_DIMENSION ]: {
					filterType: 'emptyFilter',
					notExpression: true,
				},
			},
			metrics: [ { name: 'eventCount' } ],
			orderby: [ { metric: { metricName: 'eventCount' }, desc: true } ],
			reportID:
				'analytics-4_site-goals-breakdown_values_googlesitekit_form_id',
		};

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: formIDs.map( ( value, index ) => ( {
					dimensionValues: [ { value } ],
					metricValues: [ { value: String( 100 - index ) } ],
				} ) ),
			},
			{ options }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ options ] );

		function buildOtherSourcesOptions(
			optionDates: Record< string, string >,
			kind: string
		) {
			return {
				...optionDates,
				metrics: [ { name: 'eventCount' } ],
				dimensionFilters: {
					eventName: {
						filterType: 'inListFilter',
						value: [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ],
					},
					...( 'attributed' === kind
						? {
								[ FORM_DIMENSION ]: {
									filterType: 'inListFilter',
									value: formIDs,
								},
						  }
						: {} ),
				},
				reportID: `analytics-4_site-goals-breakdown_other-sources-${ kind }_googlesitekit_form_id`,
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

		// "Other sources" = all lead-event count − the count attributed to a
		// form. Existence is decided over the discovery window; the displayed
		// count over the current compare range. When hasOtherSources, all (100)
		// exceeds attributed (90) by 10. Only queried once there are tabs.
		if ( formIDs.length ) {
			const allCount = hasOtherSources ? 100 : 90;

			// Existence over the discovery window (single-range totals).
			seedReport( buildOtherSourcesOptions( discoveryDates, 'all' ), {
				totals: [ { metricValues: [ { value: String( allCount ) } ] } ],
			} );
			seedReport(
				buildOtherSourcesOptions( discoveryDates, 'attributed' ),
				{ totals: [ { metricValues: [ { value: '90' } ] } ] }
			);

			// Displayed count over the current compare range.
			const compareDates = selectSiteGoalsDateRangeDates(
				registry.select as Select,
				{ compare: true }
			);
			seedReport(
				buildOtherSourcesOptions( compareDates, 'all' ),
				buildTotals( allCount )
			);
			seedReport(
				buildOtherSourcesOptions( compareDates, 'attributed' ),
				buildTotals( 90 )
			);

			// The per-form "pages" report drives the tab tooltip variant.
			const formPagesOptions = {
				...discoveryDates,
				dimensions: [ FORM_DIMENSION, 'pagePath' ],
				dimensionFilters: {
					[ FORM_DIMENSION ]: {
						filterType: 'inListFilter',
						value: formIDs,
					},
				},
				metrics: [ { name: 'eventCount' } ],
				orderby: [
					{ metric: { metricName: 'eventCount' }, desc: true },
				],
				reportID:
					'analytics-4_site-goals-breakdown_form-pages_googlesitekit_form_id',
			};
			registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
				{
					rows: Object.entries( formPages ).flatMap(
						( [ formID, pagePaths ] ) =>
							pagePaths.map( ( pagePath, index ) => ( {
								dimensionValues: [
									{ value: formID },
									{ value: pagePath },
								],
								metricValues: [
									{ value: String( 100 - index ) },
								],
							} ) )
					),
				},
				{ options: formPagesOptions }
			);
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.finishResolution( 'getReport', [ formPagesOptions ] );

			// The per-form "providers" report names the source plugin in the
			// tab tooltip, read from the event's `googlesitekit_event_provider`
			// dimension rather than backend detection.
			const formProvidersOptions = {
				...discoveryDates,
				dimensions: [
					FORM_DIMENSION,
					'customEvent:googlesitekit_event_provider',
				],
				dimensionFilters: {
					[ FORM_DIMENSION ]: {
						filterType: 'inListFilter',
						value: formIDs,
					},
				},
				metrics: [ { name: 'eventCount' } ],
				orderby: [
					{ metric: { metricName: 'eventCount' }, desc: true },
				],
				reportID:
					'analytics-4_site-goals-breakdown_form-providers_googlesitekit_form_id',
			};
			registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
				{
					rows: Object.entries( formProviders ).map(
						( [ formID, provider ] ) => ( {
							dimensionValues: [
								{ value: formID },
								{ value: provider },
							],
							metricValues: [ { value: '1' } ],
						} )
					),
				},
				{ options: formProvidersOptions }
			);
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.finishResolution( 'getReport', [ formProvidersOptions ] );
		}

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveIsGatheringData( false );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
			resourceAvailabilityDates: availabilityDate
				? {
						customDimension: {
							googlesitekit_form_id: availabilityDate,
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

		// Default to aggregated mode (no breakdown form values yet); tabbed tests
		// re-seed with form IDs.
		seedBreakdown();
		// Default to lead events in the selected date range, so the removal
		// notice does not render.
		seedSiteGoalsEventCountReport( registry, 'lead', '5' );

		// Add the chart tile's report for all four sets of lead events, so no
		// test leaves the tile in its loading placeholder.
		[
			[ ENUM_CONVERSION_EVENTS.CONTACT ],
			[ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ],
			[ ENUM_CONVERSION_EVENTS.SUBMIT_LEAD_FORM ],
			[
				ENUM_CONVERSION_EVENTS.CONTACT,
				ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
			],
		].forEach( ( leadEvents ) =>
			receiveKeyActionChartReport( leadEvents )
		);
	} );

	it( 'renders WidgetNull when no lead events are detected', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const { container, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders WidgetNull when detected events array is empty', async () => {
		registry.dispatch( MODULES_ANALYTICS_4 ).setDetectedEvents( [] );

		const { container, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders the breakdown notice in the aggregated state and shows the tooltip on dismiss', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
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
		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Want to see results for each form?' )
		).toBeInTheDocument();

		fireEvent.click( getByText( 'No thanks' ) );

		await waitFor( () => {
			expect(
				registry.select( CORE_UI ).getValue( 'admin-screen-tooltip' )
			).toMatchObject( { isTooltipVisible: true } );
		} );
	} );

	it( 'renders primary and goal driver sections with a single detected lead event', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const { container, getAllByText, getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		const keyActionRow = container.querySelector(
			'.googlesitekit-site-goals-primary-action'
		);

		expect( keyActionRow ).toBeInTheDocument();
		// The row holds Form completion rate, Total form completions, and
		// Total form completions in the last 28 days.
		expect(
			keyActionRow?.querySelectorAll( '.googlesitekit-site-goals-tile' )
		).toHaveLength( 3 );
		// The widget holds the Key action row's three tiles and the Engagement
		// rate tile.
		expect(
			container.querySelectorAll( '.googlesitekit-site-goals-tile' )
		).toHaveLength( 4 );
		expect( getByText( 'Form completion rate' ) ).toBeInTheDocument();
		expect(
			getByText( 'Total form completions in the last 28 days' )
		).toBeInTheDocument();
		expect( getByText( 'Total form completions' ) ).toBeInTheDocument();
		expect( getByText( '“generate_lead” events' ) ).toBeInTheDocument();
		expect( getByText( 'Engagement rate' ) ).toBeInTheDocument();
		expect(
			getByText( 'What’s helping you reach your goals?' )
		).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by form completion' )
		).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by form completion rate' )
		).toBeInTheDocument();
		expect( getByText( 'Leads by visitor type' ) ).toBeInTheDocument();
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
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const { container, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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
			within( tooltipContent ).getByText( 'like filling out a form', {
				exact: false,
			} )
		).toBeInTheDocument();

		const learnMoreLink = within( tooltipContent ).getByRole( 'link', {
			name: /Learn more/,
		} );

		expect( learnMoreLink.getAttribute( 'href' ) ).toEqual(
			expect.stringContaining(
				'doc=site-goals-lead-generation-key-action'
			)
		);
	} );

	it( 'shows 90 days in the chart tile title when the date range is the last 90 days', async () => {
		registry.dispatch( CORE_USER ).setDateRange( 'last-90-days' );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		provideAnalytics4MockReport(
			registry,
			buildLeadEventsReportOptions( dates, [
				ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
			] )
		);
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions(
				buildLeadEventsReportOptions( dates, [
					ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
				] )
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedSiteGoalsEventCountReport( registry, 'lead', '5' );
		receiveKeyActionChartReport( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const { getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Total form completions in the last 90 days' )
		).toBeInTheDocument();
	} );

	it( 'should show "Total form completions in the last 27 days" for a 28-day custom range that ends today', async () => {
		registry.dispatch( CORE_USER ).setDateRangeSelection( {
			type: 'custom',
			startDate: '2020-08-12',
			endDate: '2020-09-08',
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		provideAnalytics4MockReport(
			registry,
			buildLeadEventsReportOptions( dates, [
				ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
			] )
		);
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions(
				buildLeadEventsReportOptions( dates, [
					ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
				] )
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedSiteGoalsEventCountReport( registry, 'lead', '5' );
		receiveKeyActionChartReport( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const { getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Total form completions in the last 27 days' )
		).toBeInTheDocument();
	} );

	it( 'renders a collapsible widget', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByRole( 'button', {
				name: 'Lead generation performance Hide section',
			} )
		).toBeInTheDocument();
	} );

	it( 'aggregates event counts across multiple detected lead events', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.CONTACT,
				ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
			] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.CONTACT,
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [
			ENUM_CONVERSION_EVENTS.CONTACT,
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );

		// Provide lead event rows: contact (30) + generate_lead (20) = 50 for date_range_0.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: [
					{
						dimensionValues: [
							{ value: ENUM_CONVERSION_EVENTS.CONTACT },
							{ value: 'date_range_0' },
						],
						metricValues: [ { value: '30' } ],
					},
					{
						dimensionValues: [
							{ value: ENUM_CONVERSION_EVENTS.GENERATE_LEAD },
							{ value: 'date_range_0' },
						],
						metricValues: [ { value: '20' } ],
					},
					{
						dimensionValues: [
							{ value: ENUM_CONVERSION_EVENTS.CONTACT },
							{ value: 'date_range_1' },
						],
						metricValues: [ { value: '25' } ],
					},
					{
						dimensionValues: [
							{ value: ENUM_CONVERSION_EVENTS.GENERATE_LEAD },
							{ value: 'date_range_1' },
						],
						metricValues: [ { value: '15' } ],
					},
				],
			},
			{ options: leadEventsReport }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ leadEventsReport ] );

		// Some sessions hold both a contact and a generate_lead event, so the
		// 50 events come from 40 sessions.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				totals: [
					{
						dimensionValues: [ { value: 'date_range_0' } ],
						metricValues: [ { value: '40' } ],
					},
					{
						dimensionValues: [ { value: 'date_range_1' } ],
						metricValues: [ { value: '36' } ],
					},
				],
			},
			{ options: toKeyActionSessionsReportOptions( leadEventsReport ) }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [
				toKeyActionSessionsReportOptions( leadEventsReport ),
			] );

		// Provide engagement report with sessions=200 and engagementRate=0.60.
		// Using engagementRate=0.60 (60%) to differentiate from form completion rate (20%).
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				totals: [
					{
						dimensionValues: [ { value: 'date_range_0' } ],
						metricValues: [ { value: '0.60' }, { value: '200' } ],
					},
					{
						dimensionValues: [ { value: 'date_range_1' } ],
						metricValues: [ { value: '0.55' }, { value: '180' } ],
					},
				],
			},
			{ options: engagementReport }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ engagementReport ] );

		const { getByText, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		// 40 of the 200 sessions hold a lead event → rate = 20%, not the
		// 50 / 200 = 25% that counting every event would give.
		expect( getByText( '20%' ) ).toBeInTheDocument();
		expect( queryByText( '25%' ) ).not.toBeInTheDocument();
		// Total form completions tile shows currentPrimaryCount = 50.
		expect( getByText( '50' ) ).toBeInTheDocument();
		expect(
			getByText( 'What’s helping you reach your goals?' )
		).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by form completion' )
		).toBeInTheDocument();
		expect(
			getByText( 'Top traffic channels by form completion rate' )
		).toBeInTheDocument();
		expect( getByText( 'Leads by visitor type' ) ).toBeInTheDocument();
	} );

	it( 'computes zero rate when sessions count is zero', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.SUBMIT_LEAD_FORM ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.SUBMIT_LEAD_FORM,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.SUBMIT_LEAD_FORM ], {
			empty: true,
		} );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetReport( { rows: [] }, { options: leadEventsReport } );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ leadEventsReport ] );

		const keyActionSessionsReport =
			toKeyActionSessionsReportOptions( leadEventsReport );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetReport(
				{ totals: [] },
				{ options: keyActionSessionsReport }
			);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ keyActionSessionsReport ] );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetReport( { totals: [] }, { options: engagementReport } );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.finishResolution( 'getReport', [ engagementReport ] );

		const { getAllByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getAllByText( '0%' ).length ).toBeGreaterThanOrEqual( 1 );
		expect(
			getAllByText( /No data to display: .* any leads yet/i ).length
		).toBeGreaterThan( 0 );
	} );

	it( 'renders loading state while reports are being resolved', () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ], {
			loading: true,
		} );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [ leadEventsReport ] );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [
				toKeyActionSessionsReportOptions( leadEventsReport ),
			] );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [ engagementReport ] );

		const { container, unmount } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const primaryReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		provideAnalytics4MockReport( registry, primaryReport );
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [
				toKeyActionSessionsReportOptions( primaryReport ),
			] );

		const { container, unmount, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		// Let every other report settle, so only the sessions report is loading.
		await waitForRegistry();

		expect(
			container.querySelector( '.googlesitekit-preview-block' )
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
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const primaryReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const keyActionSessionsReport =
			toKeyActionSessionsReportOptions( primaryReport );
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
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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

	it( 'renders goal drivers loading state while primary section stays visible', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ], {
			loading: true,
		} );

		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const { container, unmount, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		const goalDriverDates = selectSiteGoalsDateRangeDates(
			registry.select as Select
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const goalDriverReportOptions = {
			...goalDriverDates,
			dimensions: [ 'sessionDefaultChannelGroup' ],
			dimensionFilters: {
				eventName: {
					filterType: 'inListFilter',
					value: [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ],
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
				'analytics-4_goal-driver-reports_top-traffic-channels_lead',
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
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Engagement rate' ) ).toBeInTheDocument();
		expect(
			getByText( 'How are your visitors engaging?' )
		).toBeInTheDocument();
	} );

	it( 'does not render secondary ecommerce tiles', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
				ENUM_CONVERSION_EVENTS.PURCHASE,
				ENUM_CONVERSION_EVENTS.ADD_TO_CART,
			] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );

		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const { queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		// No secondary ecommerce tiles should appear in lead generation widget.
		expect( queryByText( 'Total sales' ) ).not.toBeInTheDocument();
		expect(
			queryByText( 'Products added to cart' )
		).not.toBeInTheDocument();
		expect(
			queryByText( 'Products added to cart' )
		).not.toBeInTheDocument();
	} );

	it( 'should track and dispatch an up vote on thumbs-up click', async () => {
		fetchMock.post( feedbackEndpoint, {
			status: 200,
			body: { success: true },
		} );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.CONTACT ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.CONTACT,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.CONTACT ] );

		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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
			'lead'
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_widget_lead_generation',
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
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.CONTACT ] );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		const leadEventsReport = buildLeadEventsReportOptions( dates, [
			ENUM_CONVERSION_EVENTS.CONTACT,
		] );
		const engagementReport = buildEngagementReportOptions( dates );
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.CONTACT ] );

		provideAnalytics4MockReport( registry, leadEventsReport );
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions( leadEventsReport )
		);
		provideAnalytics4MockReport( registry, engagementReport );

		const { getByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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
			'lead'
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_widget_lead_generation',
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
			buildLeadEventsReportOptions( dates, [
				ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
			] )
		);
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions(
				buildLeadEventsReportOptions( dates, [
					ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
				] )
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( dates )
		);
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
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
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();
		seedBreakdownDimensions( true );

		const { getByRole, getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByRole( 'button', {
				name: 'Lead generation performance Hide section',
			} )
		).not.toContainElement( getByText( 'Gathering breakdown data' ) );
	} );

	it( 'does not render the gathering breakdown data badge when the dimensions have data available', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();
		seedBreakdownDimensions( false );

		const { queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();
		seedBreakdownDimensions( true );

		// Mark this widget as the instance that just enabled the breakdown so the
		// success notice from #12801 renders.
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_ORIGIN_FORM_KEY ]: BREAKDOWN_ORIGIN_WIDGET,
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
			} );

		const { getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Gathering breakdown data' ) ).toBeInTheDocument();
		expect(
			getByText( /Individual form tracking is now active/i )
		).toBeInTheDocument();
	} );

	// Seeds the Key action, engagement, and goal driver reports for a breakdown
	// tab whose section reports use the given form filter.
	function seedTabbedReports( breakdownFilter: Record< string, unknown > ) {
		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

		provideAnalytics4MockReport(
			registry,
			buildLeadEventsReportOptions(
				dates,
				[ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ],
				breakdownFilter
			)
		);
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions(
				buildLeadEventsReportOptions(
					dates,
					[ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ],
					breakdownFilter
				)
			)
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
		seedGoalDriverReports( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ], {
			breakdownFilter,
		} );
		receiveKeyActionChartReport(
			[ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ],
			breakdownFilter
		);
	}

	it( 'stays in aggregated mode with no tabs and no deactivated plugin notice when no form values exist', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		// beforeEach seeds an empty breakdown discovery report (no form values).
		seedReadyReports();

		const { queryByRole, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		// An empty value set must not render a lone "Other sources" tab.
		expect( queryByRole( 'tab' ) ).not.toBeInTheDocument();
		expect(
			queryByText( 'Form plugin no longer found' )
		).not.toBeInTheDocument();
	} );

	it( 'renders form tabs with resolved titles and a Form #id fallback', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( { formIDs: [ '5', '12' ] } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: {
				5: { title: 'Contact' },
				12: { title: null },
			},
			status: 200,
		} );
		// The first form tab is active by default.
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );

		const { getByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByRole( 'tab', { name: /Contact/ } ) ).toBeInTheDocument();
		expect( getByRole( 'tab', { name: 'Form #12' } ) ).toBeInTheDocument();
		expect(
			getByRole( 'tab', { name: 'Other form completions' } )
		).toBeInTheDocument();
	} );

	it( 'renders a form tab with the campaign name when the form ID is a slug', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		// An OptinMonster campaign reports its slug as the form ID, while
		// every other supported plugin reports a numeric ID.
		seedBreakdown( { formIDs: [ 'jnpfwoygltxurnayflew' ] } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: {
				jnpfwoygltxurnayflew: { title: 'Newsletter Popup' },
			},
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: 'jnpfwoygltxurnayflew' } );

		const { getByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		// Without the resolved title the tab would read
		// "Form #jnpfwoygltxurnayflew", which tells a user nothing about which
		// campaign it covers.
		expect(
			getByRole( 'tab', { name: '“Newsletter Popup” form' } )
		).toBeInTheDocument();
	} );

	it( 'renders an info tooltip for a form tab whose plugin is known, across page-count variants', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		// Form 5 appears on multiple pages (the "as an example" variant); form 12
		// has no known plugin, so it gets no tooltip.
		seedBreakdown( {
			formIDs: [ '5', '12' ],
			formPages: { 5: [ '/contact', '/about' ] },
			formProviders: { 5: 'wpforms' },
		} );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: {
				5: { title: 'Contact' },
				12: { title: 'Quote' },
			},
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );

		const { container, getByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByRole( 'tab', { name: /Contact/ } ) ).toBeInTheDocument();
		// Only the form with a known plugin gets an info tooltip within the tabs
		// (the Key action tiles have their own tooltips, so scope to the tab bar).
		const tabs = container.querySelector(
			'.googlesitekit-site-goals-breakdown-tabs'
		);
		expect(
			tabs?.querySelectorAll( '.googlesitekit-info-tooltip' )
		).toHaveLength( 1 );
	} );

	it( 'should link "Learn more" in the form tab tooltip to the Plugin conversion tracking page', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( {
			formIDs: [ '5' ],
			formProviders: { 5: 'wpforms' },
		} );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );

		const { container, findByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		const infoTooltip = container
			.querySelector( '.googlesitekit-site-goals-breakdown-tabs' )
			?.querySelector( '.googlesitekit-info-tooltip' );
		expect( infoTooltip ).toBeInTheDocument();

		fireEvent.mouseOver( infoTooltip as Element );

		const tooltip = await findByRole( 'tooltip' );

		expect( tooltip ).toHaveTextContent(
			'about Plugin conversion tracking'
		);
		expect(
			within( tooltip ).getByRole( 'link', { name: /Learn more/ } )
		).toHaveAttribute(
			'href',
			'https://sitekit.withgoogle.com/support/?doc=plugin-conversion-tracking'
		);
	} );

	it( 'renders tabs only after form titles resolve', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( { formIDs: [ '5' ] } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );

		const { getByRole, queryByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);

		// Titles aren't resolved on first render, so tabs are withheld.
		expect( queryByRole( 'tab' ) ).not.toBeInTheDocument();

		await waitForRegistry();

		// Once both the values and titles resolve, the tabs render.
		expect( getByRole( 'tab', { name: /Contact/ } ) ).toBeInTheDocument();
	} );

	it( 'should compute the rate on a form tab from its sessions with a Key action out of all site sessions', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( { formIDs: [ '5' ] } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		const breakdownFilter = { [ FORM_DIMENSION ]: '5' };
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

		const leadEventsReport = buildLeadEventsReportOptions(
			dates,
			[ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ],
			breakdownFilter
		);

		// 30 of the site's 1,000 sessions submit this form twice each.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
			{
				rows: [
					{
						dimensionValues: [
							{ value: ENUM_CONVERSION_EVENTS.GENERATE_LEAD },
							{ value: 'date_range_0' },
						],
						metricValues: [ { value: '60' } ],
					},
				],
			},
			{ options: leadEventsReport }
		);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetReport( totals( [ '30' ], [ '10' ] ), {
				options: toKeyActionSessionsReportOptions( leadEventsReport ),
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
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		const rateTile = container.querySelector(
			'.googlesitekit-site-goals-primary-action .googlesitekit-site-goals-tile'
			// eslint-disable-next-line sitekit/acronym-case
		) as HTMLElement;

		expect( within( rateTile ).getByText( '3%' ) ).toBeInTheDocument();
		expect(
			within( rateTile ).getByText( 'of 1,000 total sessions' )
		).toBeInTheDocument();
		// 3% now against 10 of 800 sessions (1.25%) before.
		expect( within( rateTile ).getByText( '+140%' ) ).toBeInTheDocument();
		expect( getByText( '60' ) ).toBeInTheDocument();
	} );

	it( 'renders the partial data badge on each section in the tabbed view', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( { formIDs: [ '5' ], availabilityDate: 20260519 } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );

		const { getAllByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getAllByText( 'Partial data' ).length ).toBeGreaterThanOrEqual(
			3
		);
	} );

	it( 'renders only the Key action on the Other sources tab', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( { formIDs: [ '5' ] } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );
		// The Other sources tab applies no section filter (its single metric comes
		// from the breakdown report), so it falls back to the unfiltered reports.
		const otherTabDates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		provideAnalytics4MockReport(
			registry,
			buildLeadEventsReportOptions( otherTabDates, [
				ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
			] )
		);
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions(
				buildLeadEventsReportOptions( otherTabDates, [
					ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
				] )
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( otherTabDates )
		);

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		// The lead "Other sources" tab uses a goal-specific label.
		fireEvent.click(
			getByRole( 'tab', { name: 'Other form completions' } )
		);

		await waitFor( () => {
			expect( getByText( 'Key action' ) ).toBeInTheDocument();
		} );
		// Only the aggregate total renders: no rate tile, no chart tile, no
		// engagement section, and no drivers.
		expect( getByText( 'Total form completions' ) ).toBeInTheDocument();
		expect( queryByText( 'Form completion rate' ) ).not.toBeInTheDocument();
		expect(
			queryByText( 'Total form completions in the last 28 days' )
		).not.toBeInTheDocument();
		expect(
			queryByText( 'How are your visitors engaging?' )
		).not.toBeInTheDocument();
		expect(
			queryByText( 'What’s helping you reach your goals?' )
		).not.toBeInTheDocument();
		// The explanatory notice is shown.
		expect(
			getByText( /Site Kit doesn’t track additional data/i )
		).toBeInTheDocument();
	} );

	it( 'does not render an Other sources tab when there is no unattributed data', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( { formIDs: [ '5' ], hasOtherSources: false } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );

		const { getByRole, queryByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByRole( 'tab', { name: /Contact/ } ) ).toBeInTheDocument();
		expect(
			queryByRole( 'tab', { name: 'Other form completions' } )
		).not.toBeInTheDocument();
	} );

	it( 'renders the deactivated plugin notice on a form tab whose plugin is not active', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [ 'contact-form-7' ],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( {
			formIDs: [ '5' ],
			formProviders: { 5: 'wpforms' },
		} );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );

		const { getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Form plugin no longer found' )
		).toBeInTheDocument();
	} );

	it( 'renders no deactivated plugin notice when the form tab plugin is still active', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [ 'wpforms' ],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( {
			formIDs: [ '5' ],
			formProviders: { 5: 'wpforms' },
		} );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );

		const { queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			queryByText( 'Form plugin no longer found' )
		).not.toBeInTheDocument();
	} );

	it( 'renders no deactivated plugin notice when the form tab has no plugin slug', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( { formIDs: [ '5' ] } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );

		const { queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			queryByText( 'Form plugin no longer found' )
		).not.toBeInTheDocument();
	} );

	it( 'shows the deactivated plugin notice on the form tab whose plugin is not active and hides it after a click on the tab whose plugin is active', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [ 'ninja-forms' ],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( {
			formIDs: [ '5', '12' ],
			formProviders: { 5: 'wpforms', 12: 'ninja-forms' },
		} );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' }, 12: { title: 'Newsletter' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );
		seedTabbedReports( { [ FORM_DIMENSION ]: '12' } );

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Form plugin no longer found' )
		).toBeInTheDocument();

		fireEvent.click( getByRole( 'tab', { name: /Newsletter/ } ) );

		await waitFor( () => {
			expect(
				queryByText( 'Form plugin no longer found' )
			).not.toBeInTheDocument();
		} );
	} );

	it( 'hides the deactivated plugin notice after a click on the Other form completions tab', async () => {
		provideSiteInfo( registry, {
			activeConversionEventProviders: [],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedBreakdown( {
			formIDs: [ '5' ],
			formProviders: { 5: 'wpforms' },
		} );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );
		const otherTabDates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		provideAnalytics4MockReport(
			registry,
			buildLeadEventsReportOptions( otherTabDates, [
				ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
			] )
		);
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions(
				buildLeadEventsReportOptions( otherTabDates, [
					ENUM_CONVERSION_EVENTS.GENERATE_LEAD,
				] )
			)
		);
		provideAnalytics4MockReport(
			registry,
			buildEngagementReportOptions( otherTabDates )
		);

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( 'Form plugin no longer found' )
		).toBeInTheDocument();

		fireEvent.click(
			getByRole( 'tab', { name: 'Other form completions' } )
		);

		await waitFor( () => {
			expect(
				queryByText( 'Form plugin no longer found' )
			).not.toBeInTheDocument();
		} );
	} );

	it( 'replaces the widget without tabs with the removal notice when no form plugin is active and the selected date range has no lead events', async () => {
		provideSiteInfo( registry, {
			hasActiveLeadEventProviders: false,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'generate_lead' ] );
		seedSiteGoalsEventCountReport( registry, 'lead', '0' );

		const dates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);
		provideAnalytics4MockReport(
			registry,
			buildLeadEventsReportOptions( dates, [ 'generate_lead' ] )
		);
		provideAnalytics4MockReport(
			registry,
			toKeyActionSessionsReportOptions(
				buildLeadEventsReportOptions( dates, [ 'generate_lead' ] )
			)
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
		} = render( <LeadGenerationPerformanceWidget { ...widgetProps } />, {
			registry,
		} );
		await waitForRegistry();

		expect(
			getByText( /Lead generation performance was removed/ )
		).toBeInTheDocument();
		expect( getByRole( 'button', { name: /Got it/ } ) ).toBeInTheDocument();
		expect( queryByText( 'Key action' ) ).not.toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-widget--analyticsLeadGenerationPerformance'
			)
		).not.toBeInTheDocument();
	} );

	it( 'replaces the tabs and the "Form plugin no longer found" notice with the removal notice when no form plugin is active and the selected date range has no lead events', async () => {
		provideSiteInfo( registry, {
			hasActiveLeadEventProviders: false,
			activeConversionEventProviders: [],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'generate_lead' ] );
		seedBreakdown( {
			formIDs: [ '5' ],
			formProviders: { 5: 'wpforms' },
		} );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );
		seedSiteGoalsEventCountReport( registry, 'lead', '0' );

		const { getByText, queryByRole, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect(
			getByText( /Lead generation performance was removed/ )
		).toBeInTheDocument();
		expect( queryByRole( 'tab' ) ).not.toBeInTheDocument();
		expect(
			queryByText( 'Form plugin no longer found' )
		).not.toBeInTheDocument();
	} );

	it( 'renders the widget when a form plugin is active and the selected date range has no lead events', async () => {
		provideSiteInfo( registry, {
			hasActiveLeadEventProviders: true,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'generate_lead' ] );
		seedSiteGoalsEventCountReport( registry, 'lead', '0' );
		seedReadyReports();

		const { getByText, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Key action' ) ).toBeInTheDocument();
		expect(
			queryByText( /Lead generation performance was removed/ )
		).not.toBeInTheDocument();
	} );

	it( 'renders the widget when no form plugin is active and the selected date range has lead events', async () => {
		provideSiteInfo( registry, {
			hasActiveLeadEventProviders: false,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'generate_lead' ] );
		seedSiteGoalsEventCountReport( registry, 'lead', '4' );
		seedReadyReports();

		const { getByText, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getByText( 'Key action' ) ).toBeInTheDocument();
		expect(
			queryByText( /Lead generation performance was removed/ )
		).not.toBeInTheDocument();
	} );

	it( 'shows the widget title and a loading block when no form plugin is active and the report of lead events is loading', () => {
		provideSiteInfo( registry, {
			hasActiveLeadEventProviders: false,
		} );

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'generate_lead' ] );

		seedReadyReports();

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getReport', [
				buildSiteGoalsEventCountReportOptions( registry, 'lead' ),
			] );

		const { container, getByText, queryByText, unmount } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);

		expect(
			getByText( 'Lead generation performance' )
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-widget--analyticsLeadGenerationPerformance .googlesitekit-preview-block'
			)
		).toBeInTheDocument();
		expect( queryByText( 'Key action' ) ).not.toBeInTheDocument();
		expect(
			queryByText( /Lead generation performance was removed/ )
		).not.toBeInTheDocument();
		unmount();
	} );

	it( 'keeps the same widget element across re-renders', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();

		const { container, rerender, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		const widgetElement = container.querySelector(
			'.googlesitekit-widget--analyticsLeadGenerationPerformance'
		);
		expect( widgetElement ).toBeInTheDocument();

		rerender( <LeadGenerationPerformanceWidget { ...widgetProps } /> );

		expect(
			container.querySelector(
				'.googlesitekit-widget--analyticsLeadGenerationPerformance'
			)
		).toBe( widgetElement );
	} );

	it( 'observes the widget element after it renders', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();

		const { container, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry }
		);
		await waitForRegistry();

		expect( getObservedElements() ).toContain(
			container.querySelector(
				'.googlesitekit-widget--analyticsLeadGenerationPerformance'
			)
		);
	} );

	it( 'should render the insight notice above the Key action section and the AI disclosure line next to "Is this section helpful?" when the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2020-09-07',
			} );

		const { container, getByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry, features: [ 'siteGoalsInsights' ] }
		);
		await waitForRegistry();

		const notice = getByRole( 'status' );

		expect( notice ).toHaveTextContent(
			'Leads are up 60% over the past 28 days.'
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

	it( 'should render the insight notice and the AI disclosure line on the view-only dashboard when the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();
		// A view-only user isn't connected to Google, and Analytics is shared
		// with their role.
		provideUserAuthentication( registry, { authenticated: false } );
		provideUserCapabilities( registry, {
			[ getMetaCapabilityPropertyName(
				PERMISSION_READ_SHARED_MODULE_DATA,
				MODULE_SLUG_ANALYTICS_4
			) ]: true,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2020-09-07',
			} );

		const { getByRole, getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{
				registry,
				features: [ 'siteGoalsInsights' ],
				viewContext: VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
			}
		);
		await waitForRegistry();

		expect( getByRole( 'status' ) ).toHaveTextContent(
			'Leads are up 60% over the past 28 days.'
		);
		expect(
			getByText( /This section contains data created using AI/ )
		).toBeInTheDocument();
	} );

	it( 'should request no insight for the whole widget while the form tabs load when the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();
		// The report the form tabs come from is still loading.
		registry.dispatch( MODULES_ANALYTICS_4 ).startResolution( 'getReport', [
			{
				startDate: '2020-06-10',
				endDate: '2020-09-08',
				dimensions: [ FORM_DIMENSION ],
				dimensionFilters: {
					[ FORM_DIMENSION ]: {
						filterType: 'emptyFilter',
						notExpression: true,
					},
				},
				metrics: [ { name: 'eventCount' } ],
				orderby: [
					{ metric: { metricName: 'eventCount' }, desc: true },
				],
				reportID:
					'analytics-4_site-goals-breakdown_values_googlesitekit_form_id',
			},
		] );
		fetchMock.post( conversionInsightsEndpoint, { body: {}, status: 200 } );

		const { container, getByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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

	it( 'should render the insight of the open form tab and the AI disclosure line when the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		// The form ID dimension has data from before "Last 28 days" starts on
		// 2020-08-12, so the tabs are not in the partial data state.
		seedBreakdown( { formIDs: [ '5' ], availabilityDate: 20200101 } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: { 5: { title: 'Contact' } },
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				text: 'Contact form completions are up 25% over the past 28 days.',
			},
			{ goalType: GOAL_TYPES.LEAD, tabID: '5', endDate: '2020-09-07' }
		);

		const { getByRole, getByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry, features: [ 'siteGoalsInsights' ] }
		);
		await waitForRegistry();

		expect( getByRole( 'status' ) ).toHaveTextContent(
			'Contact form completions are up 25% over the past 28 days.'
		);
		expect(
			getByText( /This section contains data created using AI/ )
		).toBeInTheDocument();
	} );

	it( 'should request the insight of another form tab only when that tab is first opened, and render it there, when the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		// The form ID dimension has data from before "Last 28 days" starts on
		// 2020-08-12, so the tabs are not in the partial data state.
		seedBreakdown( { formIDs: [ '5', '12' ], availabilityDate: 20200101 } );
		fetchMock.getOnce( formMetadataEndpoint, {
			body: {
				5: { title: 'Contact' },
				12: { title: 'Newsletter signup' },
			},
			status: 200,
		} );
		seedTabbedReports( { [ FORM_DIMENSION ]: '5' } );
		seedTabbedReports( { [ FORM_DIMENSION ]: '12' } );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				text: 'Contact form completions are up 25% over the past 28 days.',
			},
			{ goalType: GOAL_TYPES.LEAD, tabID: '5', endDate: '2020-09-07' }
		);
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				text: 'Newsletter signups are down 10% over the past 28 days.',
			},
			{ goalType: GOAL_TYPES.LEAD, tabID: '12', endDate: '2020-09-07' }
		);

		const { getByRole, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{ registry, features: [ 'siteGoalsInsights' ] }
		);
		await waitForRegistry();

		expect(
			registry
				.select( MODULES_ANALYTICS_4 )
				.hasStartedResolution( 'getConversionInsight', [
					GOAL_TYPES.LEAD,
					'12',
					'2020-09-07',
				] )
		).toBe( false );

		fireEvent.click( getByRole( 'tab', { name: /Newsletter signup/ } ) );

		await waitFor( () =>
			expect( getByRole( 'status' ) ).toHaveTextContent(
				'Newsletter signups are down 10% over the past 28 days.'
			)
		);
		expect(
			registry
				.select( MODULES_ANALYTICS_4 )
				.hasStartedResolution( 'getConversionInsight', [
					GOAL_TYPES.LEAD,
					'12',
					'2020-09-07',
				] )
		).toBe( true );
	} );

	it( 'should render "Is this section helpful?" without the AI disclosure line when the insight has nothing to show and the `siteGoalsInsights` feature flag is enabled', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( null, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2020-09-07',
			} );

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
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
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.GENERATE_LEAD ] );
		seedReadyReports();
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2020-09-07',
			} );

		const { container, getByText, queryByText, waitForRegistry } = render(
			<LeadGenerationPerformanceWidget { ...widgetProps } />,
			{
				registry,
			}
		);
		await waitForRegistry();

		expect( getByText( 'Is this section helpful?' ) ).toBeInTheDocument();
		expect(
			queryByText( 'Leads are up 60% over the past 28 days.', {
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
