/**
 * PDF data loader tests for the Online store performance widget.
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
import { Registry } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { createTestRegistry, provideModules } from '@tests/js/utils';
import getOnlineStorePerformancePDFData from './getOnlineStorePerformancePDFData';
import { ONLINE_STORE_PDF_REPORT_FIXTURES } from './pdf/__fixtures__';
import {
	analyticsReportEndpoint,
	provideDetectedEvents,
	provideSiteGoalsPDFReports,
	runSiteGoalsPDFLoader,
} from './pdf/test-utils';

describe( 'getOnlineStorePerformancePDFData', () => {
	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, active: true, connected: true },
		] );
		registry.dispatch( CORE_USER ).setReferenceDate( '2025-02-05' );
		registry.dispatch( CORE_USER ).setDateRange( 'last-28-days' );
	} );

	it( 'builds one group per supported ecommerce plugin, named after the ecommerce plugin in question', async () => {
		provideDetectedEvents( registry, [ 'purchase' ] );
		provideSiteGoalsPDFReports( ONLINE_STORE_PDF_REPORT_FIXTURES );

		const { data } = await runSiteGoalsPDFLoader(
			getOnlineStorePerformancePDFData,
			registry
		);

		expect( data?.primaryEvent ).toBe( 'purchase' );
		expect( data?.dateRangeLength ).toBe( 28 );
		expect( data?.groups.slice( 0, 2 ) ).toEqual( [
			{
				id: 'woocommerce',
				label: 'WooCommerce',
				total: { current: 85, previous: 76 },
				sessions: { current: 5600, previous: 5250 },
				rate: { current: 70 / 5600, previous: 63 / 5250 },
				engagementRate: { current: 0.36, previous: 0.39 },
				engagementSessions: { current: 3400, previous: 3800 },
			},
			{
				id: 'easy-digital-downloads',
				label: 'Easy Digital Downloads',
				total: { current: 20, previous: 25 },
				sessions: { current: 5600, previous: 5250 },
				rate: { current: 14 / 5600, previous: 21 / 5250 },
				engagementRate: { current: 0.5, previous: 0.25 },
				engagementSessions: { current: 500, previous: 500 },
			},
		] );
	} );

	it( 'counts a sale from an unsupported plugin under "Other sources"', async () => {
		provideDetectedEvents( registry, [ 'purchase' ] );
		provideSiteGoalsPDFReports( ONLINE_STORE_PDF_REPORT_FIXTURES );

		const { data } = await runSiteGoalsPDFLoader(
			getOnlineStorePerformancePDFData,
			registry
		);

		// The 9 sales from `shopify` and the 7 with no provider both go into
		// the "Other sources" group.
		expect( data?.groups[ data.groups.length - 1 ] ).toEqual( {
			id: 'other-sources',
			label: 'Other sources',
			total: { current: 16, previous: 10 },
		} );
	} );

	it( 'falls back to a single group for the whole site when no plugin is found', async () => {
		provideDetectedEvents( registry, [ 'purchase' ] );
		provideSiteGoalsPDFReports( {
			...ONLINE_STORE_PDF_REPORT_FIXTURES,
			discoveryReport: { rows: [] },
		} );

		const { data } = await runSiteGoalsPDFLoader(
			getOnlineStorePerformancePDFData,
			registry
		);

		expect( data?.groups ).toEqual( [
			{
				id: 'aggregated',
				label: 'Online store performance',
				total: { current: 121, previous: 111 },
				sessions: { current: 5600, previous: 5250 },
				rate: { current: 112 / 5600, previous: 105 / 5250 },
				engagementRate: { current: 0.42, previous: 0.4 },
				engagementSessions: { current: 5600, previous: 5250 },
			},
		] );
	} );

	it( 'falls back to a single group for the whole site when the property has no breakdown dimension', async () => {
		provideDetectedEvents( registry, [ 'purchase' ], [] );
		provideSiteGoalsPDFReports( ONLINE_STORE_PDF_REPORT_FIXTURES );

		const { data } = await runSiteGoalsPDFLoader(
			getOnlineStorePerformancePDFData,
			registry
		);

		expect( data?.groups ).toEqual( [
			{
				id: 'aggregated',
				label: 'Online store performance',
				total: { current: 121, previous: 111 },
				sessions: { current: 5600, previous: 5250 },
				rate: { current: 112 / 5600, previous: 105 / 5250 },
				engagementRate: { current: 0.42, previous: 0.4 },
				engagementSessions: { current: 5600, previous: 5250 },
			},
		] );
	} );

	it( 'requests no grouped report when the property has no breakdown dimension', async () => {
		provideDetectedEvents( registry, [ 'purchase' ], [] );
		provideSiteGoalsPDFReports( ONLINE_STORE_PDF_REPORT_FIXTURES );

		await runSiteGoalsPDFLoader(
			getOnlineStorePerformancePDFData,
			registry
		);

		const requestedURLs = fetchMock
			.calls( analyticsReportEndpoint )
			.map( ( [ requestURL ] ) =>
				decodeURIComponent( String( requestURL ) )
			);

		expect( requestedURLs ).toHaveLength( 3 );

		requestedURLs.forEach( ( requestURL ) => {
			expect( requestURL ).not.toContain(
				'customEvent:googlesitekit_event_provider'
			);
		} );
	} );

	it( 'requests no grouped report when the breakdown dimension holds no supported ecommerce plugin', async () => {
		provideDetectedEvents( registry, [ 'purchase' ] );
		provideSiteGoalsPDFReports( {
			...ONLINE_STORE_PDF_REPORT_FIXTURES,
			discoveryReport: {
				rows: [
					{
						dimensionValues: [ { value: 'shopify' } ],
						metricValues: [ { value: '9' } ],
					},
				],
			},
		} );

		await runSiteGoalsPDFLoader(
			getOnlineStorePerformancePDFData,
			registry
		);

		// Only the discovery report, which lists the values, groups by the
		// breakdown dimension.
		const groupedURLs = fetchMock
			.calls( analyticsReportEndpoint )
			.map( ( [ requestURL ] ) =>
				decodeURIComponent( String( requestURL ) )
			)
			.filter( ( requestURL ) => ! requestURL.includes( 'emptyFilter' ) )
			.filter( ( requestURL ) =>
				requestURL.includes(
					'customEvent:googlesitekit_event_provider'
				)
			);

		expect( groupedURLs ).toHaveLength( 0 );
	} );

	it( 'returns no data when every Analytics report is empty', async () => {
		provideDetectedEvents( registry, [ 'purchase' ] );
		provideSiteGoalsPDFReports( {
			...ONLINE_STORE_PDF_REPORT_FIXTURES,
			discoveryReport: { rows: [] },
			aggregatedEventsReport: {},
			aggregatedEngagementReport: {},
		} );

		expect(
			await runSiteGoalsPDFLoader(
				getOnlineStorePerformancePDFData,
				registry
			)
		).toEqual( {
			data: null,
		} );
	} );

	it( 'returns no data when no ecommerce event is detected', async () => {
		provideDetectedEvents( registry, [ 'contact' ] );

		expect(
			await runSiteGoalsPDFLoader(
				getOnlineStorePerformancePDFData,
				registry
			)
		).toEqual( {
			data: null,
		} );
		expect( fetchMock ).not.toHaveFetched( analyticsReportEndpoint );
	} );

	it( 'returns no data and requests no report when the signal is already aborted', async () => {
		provideDetectedEvents( registry, [ 'purchase' ] );
		provideSiteGoalsPDFReports( ONLINE_STORE_PDF_REPORT_FIXTURES );

		expect(
			await runSiteGoalsPDFLoader(
				getOnlineStorePerformancePDFData,
				registry,
				{
					isAborted: true,
				}
			)
		).toEqual( {
			data: null,
		} );
		expect( fetchMock ).not.toHaveFetched( analyticsReportEndpoint );
	} );
} );
