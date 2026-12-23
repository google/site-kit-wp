/**
 * Site Goals breakdown hook tests.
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
import { act } from '@testing-library/react-hooks';

/**
 * Internal dependencies
 */
import { Registry, Select } from 'googlesitekit-data';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { SITE_GOALS_BREAKDOWN_OTHER_SOURCES_TAB_ID } from '@/js/modules/analytics-4/components/site-goals/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import {
	buildSiteGoalsBreakdownValuesReportOptions,
	seedSiteGoalsBreakdownValuesReport,
} from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { selectSiteGoalsDateRangeDates } from '@/js/modules/analytics-4/components/site-goals/utils/dateRange';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { getPreviousDate } from '@/js/util';
import { createTestRegistry, renderHook } from '@tests/js/test-utils';
import {
	freezeFetch,
	provideModules,
	provideUserAuthentication,
	provideUserCapabilities,
	untilResolved,
	waitForDefaultTimeouts,
} from '@tests/js/utils';
import { useSiteGoalsBreakdown } from './useSiteGoalsBreakdown';

describe( 'useSiteGoalsBreakdown', () => {
	let registry: Registry;

	const FORM_DIMENSION = 'customEvent:googlesitekit_form_id';
	const PROPERTY_ID = '12345';

	// The fixed 90-day discovery window the tab structure is evaluated over.
	function getDiscoveryDates() {
		const endDate = registry.select( CORE_USER ).getReferenceDate();

		return { startDate: getPreviousDate( endDate, 90 ), endDate };
	}

	// Seeds the "Other sources" totals reports for both windows: the fixed
	// discovery window (decides whether the tab exists) and the current compare
	// range (its displayed count). otherSourcesCount = allCount − attributedCount.
	function seedOtherSourcesReport(
		eventNames: string[],
		tabValues: string[],
		allCount: number,
		attributedCount: number
	) {
		const eventNameFilter = {
			eventName: { filterType: 'inListFilter', value: eventNames },
		};

		function buildOptions( dates: Record< string, string >, kind: string ) {
			return {
				...dates,
				metrics: [ { name: 'eventCount' } ],
				dimensionFilters: {
					...eventNameFilter,
					...( 'attributed' === kind
						? {
								[ FORM_DIMENSION ]: {
									filterType: 'inListFilter',
									value: tabValues,
								},
						  }
						: {} ),
				},
				reportID: `analytics-4_site-goals-breakdown_other-sources-${ kind }_googlesitekit_form_id`,
			};
		}

		function seed( options: Record< string, unknown >, report: unknown ) {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveGetReport( report, { options } );
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.finishResolution( 'getReport', [ options ] );
		}

		// Existence over the discovery window (single-range totals).
		const discoveryDates = getDiscoveryDates();
		seed( buildOptions( discoveryDates, 'all' ), {
			totals: [ { metricValues: [ { value: String( allCount ) } ] } ],
		} );
		seed( buildOptions( discoveryDates, 'attributed' ), {
			totals: [
				{ metricValues: [ { value: String( attributedCount ) } ] },
			],
		} );

		// Displayed count over the current compare range.
		const compareDates = selectSiteGoalsDateRangeDates(
			registry.select as Select,
			{ compare: true }
		);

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

		seed( buildOptions( compareDates, 'all' ), compareTotals( allCount ) );
		seed(
			buildOptions( compareDates, 'attributed' ),
			compareTotals( attributedCount )
		);
	}

	beforeEach( () => {
		registry = createTestRegistry();
		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, active: true, connected: true },
		] );
		registry.dispatch( CORE_USER ).setReferenceDate( '2020-09-08' );
		provideUserCapabilities( registry );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			propertyID: PROPERTY_ID,
			availableCustomDimensions: [ 'googlesitekit_form_id' ],
		} );
	} );

	it( 'requests no breakdown report until the breakdown dimension exists on the property', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setSettings( { availableCustomDimensions: [] } );

		const { result, waitForRegistry } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);

		// Let the resolvers run: no report is seeded, so an ungated hook
		// reaches the network here — where Analytics answers 400 for a
		// dimension the property does not have yet.
		await waitForRegistry();

		expect(
			registry
				.select( MODULES_ANALYTICS_4 )
				.hasStartedResolution( 'getReport', [
					buildSiteGoalsBreakdownValuesReportOptions(
						registry,
						GOAL_TYPES.LEAD
					),
				] )
		).toBe( false );
		expect( result.current.breakdownValues ).toBeUndefined();
		expect( result.current.hasBreakdownTabs ).toBe( false );
		expect( result.current.hasOtherSources ).toBe( false );
	} );

	it( 'should keep the breakdown tabs while plugin conversion tracking is off', () => {
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: false } );
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
			'5',
			'12',
		] );

		const { result } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current.breakdownValues ).toEqual( [ '5', '12' ] );
		expect( result.current.hasBreakdownTabs ).toBe( true );
		expect( result.current.breakdownFilter ).toEqual( {
			[ FORM_DIMENSION ]: '5',
		} );
	} );

	it( 'should return an empty `knownActiveTabID` when the breakdown dimension doesn’t exist on the property', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setSettings( { availableCustomDimensions: [] } );

		const { result, waitForRegistry } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);
		await waitForRegistry();

		expect( result.current.knownActiveTabID ).toBe( '' );
	} );

	it( 'should return an empty `knownActiveTabID` when the property’s custom dimensions were never synced and the user can’t sync them', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setSettings( { availableCustomDimensions: null } );
		provideUserAuthentication( registry, { authenticated: false } );

		const { result, waitForRegistry } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);
		await waitForRegistry();

		expect( result.current.knownActiveTabID ).toBe( '' );
	} );

	it( 'should return an undefined `knownActiveTabID` while the Analytics settings load', () => {
		registry = createTestRegistry();
		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, active: true, connected: true },
		] );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getSettings', [] );

		const { result } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current.knownActiveTabID ).toBeUndefined();
	} );

	it( 'should return an undefined `knownActiveTabID` while the breakdown values load', async () => {
		// The custom dimensions are known, so only the breakdown values load.
		registry.select( MODULES_ANALYTICS_4 ).getAvailableCustomDimensions();
		await untilResolved(
			registry,
			MODULES_ANALYTICS_4
		).getAvailableCustomDimensions();
		freezeFetch(
			new RegExp( '^/google-site-kit/v1/modules/analytics-4/data/report' )
		);

		const { result } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current.activeTabID ).toBe( '' );
		expect( result.current.knownActiveTabID ).toBeUndefined();
	} );

	it( 'should return an empty `knownActiveTabID` when the report of breakdown values fails', async () => {
		fetchMock.getOnce(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/report'
			),
			{
				body: {
					code: 'internal_server_error',
					message: 'Internal server error',
					data: { status: 500 },
				},
				status: 500,
			}
		);

		const { result, waitForRegistry } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);
		await waitForRegistry();

		expect( console ).toHaveErrored();
		expect( result.current.breakdownValues ).toBeUndefined();
		expect( result.current.knownActiveTabID ).toBe( '' );
	} );

	it( 'should default the active tab to the first breakdown value', async () => {
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
			'5',
			'12',
		] );

		const { result, waitForRegistry } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);
		await waitForRegistry();

		expect( result.current.activeTabID ).toBe( '5' );
		expect( result.current.knownActiveTabID ).toBe( '5' );
		expect( result.current.breakdownFilter ).toEqual( {
			[ FORM_DIMENSION ]: '5',
		} );
	} );

	it( 'should return an undefined `knownActiveTabID` while the widget is out of view', async () => {
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
			'5',
			'12',
		] );

		const { result } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry, inView: false }
		);
		// No selector resolves out of view, so `waitForRegistry()` would see no
		// change.
		await waitForDefaultTimeouts();

		expect( result.current.knownActiveTabID ).toBeUndefined();
	} );

	it( 'returns no breakdown tabs and no section filter when the discovery report finds no values', () => {
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [] );

		const { result } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current.hasBreakdownTabs ).toBe( false );
		expect( result.current.breakdownFilter ).toBeUndefined();
	} );

	it( 'exposes the unattributed count and no section filter for the Other sources tab', () => {
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
			'5',
		] );
		// 25 total events − 20 attributed to form "5" = 5 unattributed.
		seedOtherSourcesReport( [ 'generate_lead' ], [ '5' ], 25, 20 );

		const { result } = renderHook(
			() =>
				useSiteGoalsBreakdown( GOAL_TYPES.LEAD, {
					detectionEventNames: [ 'generate_lead' ],
				} ),
			{ registry }
		);

		expect( result.current.hasOtherSources ).toBe( true );
		expect( result.current.otherSourcesCount ).toBe( 5 );

		act( () => {
			result.current.setSelectedTab(
				SITE_GOALS_BREAKDOWN_OTHER_SOURCES_TAB_ID
			);
		} );

		expect( result.current.isOtherSourcesTab ).toBe( true );
		// The Other sources tab drives its single metric from the count, so it
		// produces no section filter.
		expect( result.current.breakdownFilter ).toBeUndefined();
	} );

	it( 'reports no Other sources tab when all events are attributed', () => {
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
			'5',
		] );
		// All events are attributed (20 total − 20 attributed = 0 unattributed).
		seedOtherSourcesReport( [ 'generate_lead' ], [ '5' ], 20, 20 );

		const { result } = renderHook(
			() =>
				useSiteGoalsBreakdown( GOAL_TYPES.LEAD, {
					detectionEventNames: [ 'generate_lead' ],
				} ),
			{ registry }
		);

		expect( result.current.hasOtherSources ).toBe( false );
		expect( result.current.activeTabID ).toBe( '5' );
	} );

	it( 'keeps the tabs and selection when the dashboard date range changes', () => {
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
			'5',
			'12',
		] );

		const { result, rerender } = renderHook(
			() => useSiteGoalsBreakdown( GOAL_TYPES.LEAD ),
			{ registry }
		);

		act( () => {
			result.current.setSelectedTab( '12' );
		} );
		expect( result.current.activeTabID ).toBe( '12' );

		// The tab structure is evaluated over a fixed discovery window, so a
		// dashboard date range change leaves the tabs and selection untouched —
		// only the metrics follow the new range.
		act( () => {
			registry.dispatch( CORE_USER ).setDateRange( 'last-7-days' );
		} );
		rerender();

		expect( result.current.breakdownValues ).toEqual( [ '5', '12' ] );
		expect( result.current.activeTabID ).toBe( '12' );
		expect( result.current.breakdownFilter ).toEqual( {
			[ FORM_DIMENSION ]: '12',
		} );
	} );
} );
