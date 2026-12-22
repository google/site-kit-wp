/**
 * `modules/analytics-4` data store: site goals breakdown tests.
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
import fetchMock from 'fetch-mock';

/**
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { SITE_GOALS_BREAKDOWN_STATES } from '@/js/modules/analytics-4/components/site-goals/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import {
	buildSiteGoalsBreakdownValuesReportOptions,
	seedSiteGoalsBreakdownValuesReport,
	seedSiteGoalsEventCountReport,
} from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { getPreviousDate } from '@/js/util';
import { waitFor } from '@tests/js/test-utils';
import {
	createTestRegistry,
	freezeFetch,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	untilResolved,
	waitForDefaultTimeouts,
} from '@tests/js/utils';
import { MODULES_ANALYTICS_4 } from './constants';
import { ReportOptions } from './types';

describe( 'modules/analytics-4 site goals breakdown', () => {
	let registry: Registry;

	const formMetadataEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/analytics-4/data/form-metadata'
	);
	const reportEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/analytics-4/data/report'
	);
	const conversionTrackingEndpoint = new RegExp(
		'^/google-site-kit/v1/core/site/data/conversion-tracking'
	);
	const syncCustomDimensionsEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/analytics-4/data/sync-custom-dimensions'
	);
	const reportError = {
		code: 'internal_server_error',
		message: 'Internal server error',
		data: { status: 500 },
	};

	function metadata( title: string | null ) {
		return { title };
	}

	// `untilResolved` types its proxy selectors as zero-argument, but the runtime
	// forwards args; cast so resolver args (slugs, form IDs) can be passed.
	function resolved() {
		return untilResolved( registry, MODULES_ANALYTICS_4 ) as Record<
			string,
			( ...args: unknown[] ) => Promise< unknown >
		>;
	}

	// The tab structure is discovered over a fixed 90-day window ending at the
	// reference date, independent of the selected dashboard date range.
	function getDiscoveryDates() {
		const endDate = registry.select( CORE_USER ).getReferenceDate();

		return { startDate: getPreviousDate( endDate, 90 ), endDate };
	}

	// Written out rather than read from the breakdown config, so these tests
	// fail when the config changes.
	const providerDimension = 'googlesitekit_event_provider';
	const formDimension = 'googlesitekit_form_id';
	const ecommerceEvents = [ 'purchase', 'add_to_cart' ];

	beforeEach( () => {
		registry = createTestRegistry();
		registry.dispatch( CORE_USER ).setReferenceDate( '2020-09-08' );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {} );
	} );

	describe( 'getBreakdownValues', () => {
		it( 'returns distinct non-empty values from the discovery report', async () => {
			seedSiteGoalsBreakdownValuesReport(
				registry,
				GOAL_TYPES.LEAD,
				[ '5', '7', '5', '(not set)', '' ],
				{ eventCounts: [ '100', '99', '98', '97', '96' ] }
			);

			registry
				.select( MODULES_ANALYTICS_4 )
				.getBreakdownValues( formDimension );

			await resolved().getBreakdownValues( formDimension );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getBreakdownValues( formDimension )
			).toEqual( [ '5', '7' ] );
		} );

		it( 'returns an empty array when no custom dimension values exist', async () => {
			seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [] );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getBreakdownValues( formDimension );

			await resolved().getBreakdownValues( formDimension );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getBreakdownValues( formDimension )
			).toEqual( [] );
		} );

		it( 'scopes the discovered values to the provided event names', async () => {
			// Discovery scoped to ecommerce events surfaces only those providers.
			seedSiteGoalsBreakdownValuesReport(
				registry,
				GOAL_TYPES.ECOMMERCE,
				[ 'woocommerce' ]
			);

			registry
				.select( MODULES_ANALYTICS_4 )
				.getBreakdownValues( providerDimension, ecommerceEvents );

			await resolved().getBreakdownValues(
				providerDimension,
				ecommerceEvents
			);

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getBreakdownValues( providerDimension, ecommerceEvents )
			).toEqual( [ 'woocommerce' ] );
		} );

		it( 'returns undefined while the report is loading', () => {
			// Mark the report resolution as in progress so the selector returns
			// undefined without triggering a network request.
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.startResolution( 'getReport', [
					buildSiteGoalsBreakdownValuesReportOptions(
						registry,
						GOAL_TYPES.LEAD
					),
				] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getBreakdownValues( formDimension )
			).toBeUndefined();
		} );
	} );

	describe( 'isLoadingBreakdownValues', () => {
		it( 'should return true while the report of breakdown values loads', () => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.startResolution( 'getReport', [
					buildSiteGoalsBreakdownValuesReportOptions(
						registry,
						GOAL_TYPES.LEAD
					),
				] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.isLoadingBreakdownValues( formDimension )
			).toBe( true );
		} );

		it( 'should return false once the report of breakdown values has loaded', () => {
			seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
				'5',
			] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.isLoadingBreakdownValues( formDimension )
			).toBe( false );
		} );

		it( 'should return false when the report of breakdown values fails', async () => {
			fetchMock.getOnce( reportEndpoint, {
				body: reportError,
				status: 500,
			} );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getBreakdownValues( formDimension );
			await resolved().getReport(
				buildSiteGoalsBreakdownValuesReportOptions(
					registry,
					GOAL_TYPES.LEAD
				)
			);

			expect( console ).toHaveErrored();
			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getBreakdownValues( formDimension )
			).toBeUndefined();
			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.isLoadingBreakdownValues( formDimension )
			).toBe( false );
		} );
	} );

	describe( 'site goals breakdown state', () => {
		const allDimensions = [ providerDimension, formDimension ];

		/**
		 * Stores the state every breakdown check reads: both widgets render and
		 * show their content, with the given dimensions and conversion tracking
		 * setting.
		 *
		 * @since n.e.x.t
		 *
		 * @param {Object}        args                             The state to store.
		 * @param {Array<string>} [args.availableCustomDimensions] Optional. The custom dimensions the property has. Defaults to both breakdown dimensions.
		 * @param {?boolean}      [args.conversionTracking]        Optional. Whether plugin conversion tracking is on, or `null` to leave the setting unloaded. Defaults to `true`.
		 * @return {void}
		 */
		function provideBreakdownState( {
			availableCustomDimensions = allDimensions,
			conversionTracking = true,
		}: {
			availableCustomDimensions?: string[];
			conversionTracking?: boolean | null;
		} = {} ) {
			registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
				propertyID: '12345',
				availableCustomDimensions,
				// One detected event per goal type, so both widgets render.
				detectedEvents: [ 'purchase', 'contact' ],
			} );
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveGetSiteGoalsSettings( {
					activeWidgets: [ GOAL_TYPES.ECOMMERCE, GOAL_TYPES.LEAD ],
				} );

			if ( conversionTracking !== null ) {
				registry
					.dispatch( CORE_SITE )
					.receiveGetConversionTrackingSettings( {
						enabled: conversionTracking,
					} );
			}
		}

		/**
		 * Stores whether a breakdown dimension is still gathering data.
		 *
		 * @since n.e.x.t
		 *
		 * @param {Object}  args                 The gathering data state to store.
		 * @param {string}  args.customDimension The breakdown dimension.
		 * @param {boolean} args.gatheringData   Whether it is still gathering data.
		 * @return {void}
		 */
		function provideGatheringData( {
			customDimension,
			gatheringData,
		}: {
			customDimension: string;
			gatheringData: boolean;
		} ) {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveIsCustomDimensionGatheringData( {
					customDimension,
					gatheringData,
				} );
		}

		/**
		 * Checks whether the code under test asked for a goal type's breakdown
		 * values report.
		 *
		 * @since n.e.x.t
		 *
		 * @param {string} goalType The goal type whose report to check.
		 * @return {boolean} Whether the report was requested.
		 */
		function hasRequestedBreakdownValues(
			goalType: typeof GOAL_TYPES.LEAD | typeof GOAL_TYPES.ECOMMERCE
		) {
			return registry
				.select( MODULES_ANALYTICS_4 )
				.hasStartedResolution( 'getReport', [
					buildSiteGoalsBreakdownValuesReportOptions(
						registry,
						goalType
					),
				] );
		}

		/**
		 * Marks a goal type's breakdown values report as loading, without
		 * requesting it.
		 *
		 * @since n.e.x.t
		 *
		 * @param {string} goalType The goal type whose report to mark.
		 * @return {void}
		 */
		function startLoadingBreakdownValues(
			goalType: typeof GOAL_TYPES.LEAD | typeof GOAL_TYPES.ECOMMERCE
		) {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.startResolution( 'getReport', [
					buildSiteGoalsBreakdownValuesReportOptions(
						registry,
						goalType
					),
				] );
		}

		beforeEach( () => {
			provideModules( registry, [
				{
					slug: MODULE_SLUG_ANALYTICS_4,
					active: true,
					connected: true,
				},
			] );
			provideUserAuthentication( registry );
			provideUserCapabilities( registry );
		} );

		// Let the resolvers each check starts finish within its own test.
		afterEach( () => waitForDefaultTimeouts() );

		describe( 'isSiteGoalsBreakdownEnabled', () => {
			it( 'should return true when the dimension exists and conversion tracking is on', () => {
				provideBreakdownState();

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isSiteGoalsBreakdownEnabled( GOAL_TYPES.LEAD )
				).toBe( true );
			} );

			it( 'should return false when the dimension exists and conversion tracking is off', () => {
				provideBreakdownState( { conversionTracking: false } );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isSiteGoalsBreakdownEnabled( GOAL_TYPES.LEAD )
				).toBe( false );
			} );

			it( "should return false when the goal type's dimension is missing", () => {
				provideBreakdownState( {
					availableCustomDimensions: [ formDimension ],
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isSiteGoalsBreakdownEnabled( GOAL_TYPES.ECOMMERCE )
				).toBe( false );
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isSiteGoalsBreakdownEnabled( GOAL_TYPES.LEAD )
				).toBe( true );
			} );

			it( 'should return undefined while the conversion tracking setting loads', () => {
				freezeFetch( conversionTrackingEndpoint );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
					availableCustomDimensions: allDimensions,
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isSiteGoalsBreakdownEnabled( GOAL_TYPES.LEAD )
				).toBeUndefined();
			} );

			it( 'should return undefined while the dimensions load', async () => {
				// The property's dimensions were never synced, and the sync an
				// admin starts has not answered yet.
				freezeFetch( syncCustomDimensionsEndpoint );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
					availableCustomDimensions: null,
				} );
				registry
					.dispatch( CORE_SITE )
					.receiveGetConversionTrackingSettings( { enabled: true } );

				registry
					.select( MODULES_ANALYTICS_4 )
					.isSiteGoalsBreakdownEnabled( GOAL_TYPES.LEAD );
				await waitFor( () =>
					expect( fetchMock ).toHaveFetched(
						syncCustomDimensionsEndpoint
					)
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isSiteGoalsBreakdownEnabled( GOAL_TYPES.LEAD )
				).toBeUndefined();
			} );
		} );

		describe( 'getSiteGoalsBreakdownTabValues', () => {
			it( 'should return every value of a goal type without accepted values', () => {
				provideBreakdownState();
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
					'7',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD )
				).toEqual( [ '5', '7' ] );
			} );

			it( 'should return only the accepted values of a goal type', () => {
				provideBreakdownState();
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.ECOMMERCE,
					[
						'woocommerce',
						'unknown-plugin',
						'easy-digital-downloads',
					]
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownTabValues( GOAL_TYPES.ECOMMERCE )
				).toEqual( [ 'woocommerce', 'easy-digital-downloads' ] );
			} );

			it( 'should return the values while conversion tracking is off', () => {
				provideBreakdownState( { conversionTracking: false } );
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD )
				).toEqual( [ '5' ] );
			} );

			it( 'should return no values without requesting the report when the dimension is missing', async () => {
				provideBreakdownState( { availableCustomDimensions: [] } );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD )
				).toEqual( [] );

				await waitForDefaultTimeouts();

				expect( hasRequestedBreakdownValues( GOAL_TYPES.LEAD ) ).toBe(
					false
				);
			} );

			it( "should return no values once the lookup of the property's dimensions finishes without a list", async () => {
				// A signed-out user can't sync the dimensions, so they stay unset.
				provideUserAuthentication( registry, { authenticated: false } );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
					availableCustomDimensions: null,
				} );

				registry
					.select( MODULES_ANALYTICS_4 )
					.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD );
				await resolved().getAvailableCustomDimensions();

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD )
				).toEqual( [] );
			} );

			it( 'should return undefined while the values report loads', () => {
				provideBreakdownState();
				startLoadingBreakdownValues( GOAL_TYPES.LEAD );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD )
				).toBeUndefined();
			} );

			it( 'should return no values when the values report fails', async () => {
				provideBreakdownState();
				fetchMock.getOnce( reportEndpoint, {
					body: reportError,
					status: 500,
				} );

				registry
					.select( MODULES_ANALYTICS_4 )
					.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD );
				await resolved().getSiteGoalsBreakdownTabValues(
					GOAL_TYPES.LEAD
				);

				expect( console ).toHaveErrored();
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD )
				).toEqual( [] );
			} );

			it( 'should resolve the tab values from the values report', async () => {
				provideBreakdownState();
				fetchMock.getOnce( reportEndpoint, {
					body: {
						rows: [
							{
								dimensionValues: [ { value: '5' } ],
								metricValues: [ { value: '3' } ],
							},
						],
					},
				} );

				registry
					.select( MODULES_ANALYTICS_4 )
					.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD );
				await resolved().getSiteGoalsBreakdownTabValues(
					GOAL_TYPES.LEAD
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD )
				).toEqual( [ '5' ] );
			} );

			it( "should wait for the property's dimensions to sync before it resolves the tab values", async () => {
				// The property's dimensions were never synced, so an admin
				// syncs them first.
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
					availableCustomDimensions: null,
				} );
				fetchMock.postOnce( syncCustomDimensionsEndpoint, {
					body: [ formDimension ],
				} );
				fetchMock.getOnce( reportEndpoint, {
					body: {
						rows: [
							{
								dimensionValues: [ { value: '5' } ],
								metricValues: [ { value: '3' } ],
							},
						],
					},
				} );

				const tabValues = await registry
					.resolveSelect( MODULES_ANALYTICS_4 )
					.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD );

				expect( tabValues ).toEqual( [ '5' ] );
			} );
		} );

		describe( 'getSiteGoalsBreakdownState', () => {
			it( 'should return `unavailable` when the widget shows the removal notice', () => {
				provideBreakdownState();
				provideSiteInfo( registry, {
					hasActiveLeadEventProviders: false,
				} );
				seedSiteGoalsEventCountReport( registry, GOAL_TYPES.LEAD, '0' );
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBe( SITE_GOALS_BREAKDOWN_STATES.UNAVAILABLE );
			} );

			it( 'should return `not_enabled` without requesting the values report when the dimension is missing', async () => {
				provideBreakdownState( { availableCustomDimensions: [] } );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBe( SITE_GOALS_BREAKDOWN_STATES.NOT_ENABLED );

				await waitForDefaultTimeouts();

				expect( hasRequestedBreakdownValues( GOAL_TYPES.LEAD ) ).toBe(
					false
				);
			} );

			it( 'should return `not_enabled` when conversion tracking is off and there are no tab values', () => {
				provideBreakdownState( { conversionTracking: false } );
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.ECOMMERCE,
					[ 'unknown-plugin' ]
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.ECOMMERCE )
				).toBe( SITE_GOALS_BREAKDOWN_STATES.NOT_ENABLED );
			} );

			it( 'should return `paused` when conversion tracking is off and the tab values are kept', () => {
				provideBreakdownState( { conversionTracking: false } );
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBe( SITE_GOALS_BREAKDOWN_STATES.PAUSED );
			} );

			it( 'should return `gathering_data` while the enabled breakdown gathers data, even with tab values', () => {
				provideBreakdownState();
				provideGatheringData( {
					customDimension: formDimension,
					gatheringData: true,
				} );
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBe( SITE_GOALS_BREAKDOWN_STATES.GATHERING_DATA );
			} );

			it( 'should return `active` when the enabled breakdown has tab values', () => {
				provideBreakdownState();
				provideGatheringData( {
					customDimension: formDimension,
					gatheringData: false,
				} );
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBe( SITE_GOALS_BREAKDOWN_STATES.ACTIVE );
			} );

			it( 'should return `no_values` when the enabled breakdown has no tab values yet', () => {
				provideBreakdownState();
				provideGatheringData( {
					customDimension: providerDimension,
					gatheringData: false,
				} );
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.ECOMMERCE,
					[]
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.ECOMMERCE )
				).toBe( SITE_GOALS_BREAKDOWN_STATES.NO_VALUES );
			} );

			it( 'should return undefined while the removal notice check loads', () => {
				provideBreakdownState();
				provideSiteInfo( registry, {
					hasActiveLeadEventProviders: false,
				} );
				freezeFetch( reportEndpoint );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBeUndefined();
			} );

			it( 'should return undefined while the gathering data state loads', () => {
				provideBreakdownState();
				// Mark the gathering data check as in progress, so it stays
				// unresolved without requesting its reports.
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.startResolution( 'isCustomDimensionGatheringData', [
						formDimension,
					] );
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBeUndefined();
			} );

			it( 'should return undefined while the values report loads', () => {
				provideBreakdownState( { conversionTracking: false } );
				startLoadingBreakdownValues( GOAL_TYPES.LEAD );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBeUndefined();
			} );

			it( 'should return undefined while the conversion tracking setting loads, even with tab values', () => {
				freezeFetch( conversionTrackingEndpoint );
				provideBreakdownState( { conversionTracking: null } );
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBeUndefined();
			} );
		} );

		describe( 'shouldShowSiteGoalsConversionTrackingDisabledNotice', () => {
			it( 'should return true when only the Online store breakdown is paused', () => {
				provideBreakdownState( { conversionTracking: false } );
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.ECOMMERCE,
					[ 'woocommerce' ]
				);
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.LEAD,
					[]
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.shouldShowSiteGoalsConversionTrackingDisabledNotice()
				).toBe( true );
			} );

			it( 'should return true when only the Lead generation breakdown is paused', () => {
				provideBreakdownState( { conversionTracking: false } );
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.ECOMMERCE,
					[]
				);
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.shouldShowSiteGoalsConversionTrackingDisabledNotice()
				).toBe( true );
			} );

			it( 'should return false when no breakdown is paused', () => {
				provideBreakdownState( { conversionTracking: false } );
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.ECOMMERCE,
					[ 'unknown-plugin' ]
				);
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.LEAD,
					[]
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.shouldShowSiteGoalsConversionTrackingDisabledNotice()
				).toBe( false );
			} );

			it( 'should return false when the only paused values belong to a widget that shows the removal notice', () => {
				provideBreakdownState( { conversionTracking: false } );
				provideSiteInfo( registry, {
					hasActiveLeadEventProviders: false,
				} );
				seedSiteGoalsEventCountReport( registry, GOAL_TYPES.LEAD, '0' );
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.ECOMMERCE,
					[]
				);
				seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
					'5',
				] );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.shouldShowSiteGoalsConversionTrackingDisabledNotice()
				).toBe( false );
			} );

			it( 'should return false without requesting a values report while conversion tracking is on', async () => {
				provideBreakdownState();

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.shouldShowSiteGoalsConversionTrackingDisabledNotice()
				).toBe( false );

				await waitForDefaultTimeouts();

				expect(
					hasRequestedBreakdownValues( GOAL_TYPES.ECOMMERCE )
				).toBe( false );
				expect( hasRequestedBreakdownValues( GOAL_TYPES.LEAD ) ).toBe(
					false
				);
			} );

			it( 'should return false without loading the breakdown states while neither breakdown dimension exists', async () => {
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
					propertyID: '12345',
					availableCustomDimensions: [],
				} );
				registry
					.dispatch( CORE_SITE )
					.receiveGetConversionTrackingSettings( { enabled: false } );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.shouldShowSiteGoalsConversionTrackingDisabledNotice()
				).toBe( false );

				await waitForDefaultTimeouts();

				expect( fetchMock ).not.toHaveFetched();
			} );

			it( 'should return undefined while the conversion tracking setting loads', () => {
				freezeFetch( conversionTrackingEndpoint );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.shouldShowSiteGoalsConversionTrackingDisabledNotice()
				).toBeUndefined();
			} );

			it( 'should return undefined when a values report fails', async () => {
				provideBreakdownState( { conversionTracking: false } );
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.ECOMMERCE,
					[]
				);
				fetchMock.getOnce( reportEndpoint, {
					body: reportError,
					status: 500,
				} );

				await registry
					.resolveSelect( MODULES_ANALYTICS_4 )
					.getSiteGoalsBreakdownTabValues( GOAL_TYPES.LEAD );

				expect( console ).toHaveErrored();
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getSiteGoalsBreakdownState( GOAL_TYPES.LEAD )
				).toBe( SITE_GOALS_BREAKDOWN_STATES.NOT_ENABLED );
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.shouldShowSiteGoalsConversionTrackingDisabledNotice()
				).toBeUndefined();
			} );

			it( 'should return undefined while a breakdown state loads', () => {
				provideBreakdownState( { conversionTracking: false } );
				seedSiteGoalsBreakdownValuesReport(
					registry,
					GOAL_TYPES.ECOMMERCE,
					[]
				);
				startLoadingBreakdownValues( GOAL_TYPES.LEAD );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.shouldShowSiteGoalsConversionTrackingDisabledNotice()
				).toBeUndefined();
			} );
		} );
	} );

	describe( 'getFormMetadata', () => {
		it( 'returns resolved metadata mapped by form ID', async () => {
			fetchMock.getOnce( formMetadataEndpoint, {
				body: {
					5: metadata( 'Contact' ),
					12: metadata( 'Newsletter signup' ),
				},
				status: 200,
			} );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getFormMetadata( [ '5', '12' ] );
			await resolved().getFormMetadata( [ '5', '12' ] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormMetadata( [ '5', '12' ] )
			).toEqual( {
				5: metadata( 'Contact' ),
				12: metadata( 'Newsletter signup' ),
			} );
		} );

		it( 'resolves IDs the server omits to a null-metadata entry instead of hanging', async () => {
			// '0' is dropped server-side by absint, so it's absent from the body.
			fetchMock.getOnce( formMetadataEndpoint, {
				body: { 5: metadata( 'Contact' ) },
				status: 200,
			} );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getFormMetadata( [ '5', '0' ] );
			await resolved().getFormMetadata( [ '5', '0' ] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormMetadata( [ '5', '0' ] )
			).toEqual( {
				5: metadata( 'Contact' ),
				0: metadata( null ),
			} );
		} );

		it( 'caches results and does not re-fetch for the same IDs', async () => {
			fetchMock.getOnce( formMetadataEndpoint, {
				body: { 5: metadata( 'Contact' ) },
				status: 200,
			} );

			registry.select( MODULES_ANALYTICS_4 ).getFormMetadata( [ '5' ] );
			await resolved().getFormMetadata( [ '5' ] );

			// A second call for the same ID reads from the cache; a re-fetch would
			// miss the `getOnce` mock and surface as a console error.
			registry.select( MODULES_ANALYTICS_4 ).getFormMetadata( [ '5' ] );

			expect( fetchMock ).toHaveFetchedTimes( 1, formMetadataEndpoint );
		} );
	} );

	describe( 'getFormTitles', () => {
		it( 'computes quoted title labels from the resolved metadata', async () => {
			fetchMock.getOnce( formMetadataEndpoint, {
				body: {
					5: metadata( 'Contact' ),
					12: metadata( 'Newsletter signup' ),
				},
				status: 200,
			} );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getFormTitles( [ '5', '12' ] );
			await resolved().getFormMetadata( [ '5', '12' ] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormTitles( [ '5', '12' ] )
			).toEqual( {
				5: '“Contact” form',
				12: '“Newsletter signup” form',
			} );
		} );

		it( 'applies the fallback label when the title is null', async () => {
			fetchMock.getOnce( formMetadataEndpoint, {
				body: { 5: metadata( null ) },
				status: 200,
			} );

			registry.select( MODULES_ANALYTICS_4 ).getFormTitles( [ '5' ] );
			await resolved().getFormMetadata( [ '5' ] );

			expect(
				registry.select( MODULES_ANALYTICS_4 ).getFormTitles( [ '5' ] )
			).toEqual( { 5: 'Form #5' } );
		} );

		it( 'renders a real title of "0" rather than the fallback', async () => {
			fetchMock.getOnce( formMetadataEndpoint, {
				body: { 7: metadata( '0' ) },
				status: 200,
			} );

			registry.select( MODULES_ANALYTICS_4 ).getFormTitles( [ '7' ] );
			await resolved().getFormMetadata( [ '7' ] );

			expect(
				registry.select( MODULES_ANALYTICS_4 ).getFormTitles( [ '7' ] )
			).toEqual( { 7: '“0” form' } );
		} );

		it( 'labels a campaign slug with the campaign title', async () => {
			// An OptinMonster campaign reports its slug as the form ID, while
			// every other supported plugin reports a numeric ID.
			fetchMock.getOnce( formMetadataEndpoint, {
				body: {
					jnpfwoygltxurnayflew: metadata( 'Newsletter Popup' ),
				},
				status: 200,
			} );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getFormTitles( [ 'jnpfwoygltxurnayflew' ] );
			await resolved().getFormMetadata( [ 'jnpfwoygltxurnayflew' ] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormTitles( [ 'jnpfwoygltxurnayflew' ] )
			).toEqual( {
				jnpfwoygltxurnayflew: '“Newsletter Popup” form',
			} );
		} );
	} );

	describe( 'getFormPagePaths', () => {
		const FORM_SLUG = 'googlesitekit_form_id';

		function seedFormPagesReport(
			rows: Array< [ formID: string, pagePath: string, count: number ] >
		) {
			const dates = getDiscoveryDates();
			const dimension = `customEvent:${ FORM_SLUG }`;
			const options = {
				...dates,
				dimensions: [ dimension, 'pagePath' ],
				dimensionFilters: {
					[ dimension ]: {
						filterType: 'inListFilter',
						value: [ '5', '12' ],
					},
				},
				metrics: [ { name: 'eventCount' } ],
				orderby: [
					{ metric: { metricName: 'eventCount' }, desc: true },
				],
				reportID: `analytics-4_site-goals-breakdown_form-pages_${ FORM_SLUG }`,
			} as ReportOptions;

			registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
				{
					rows: rows.map( ( [ formID, pagePath, count ] ) => ( {
						dimensionValues: [
							{ value: formID },
							{ value: pagePath },
						],
						metricValues: [ { value: String( count ) } ],
					} ) ),
				},
				{ options }
			);
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.finishResolution( 'getReport', [ options ] );
		}

		it( 'groups pages per form, busiest first', async () => {
			seedFormPagesReport( [
				[ '5', '/contact', 80 ],
				[ '5', '/about', 20 ],
				[ '12', '/newsletter', 5 ],
			] );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getFormPagePaths( FORM_SLUG, [ '5', '12' ] );
			await resolved().getFormPagePaths( FORM_SLUG, [ '5', '12' ] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormPagePaths( FORM_SLUG, [ '5', '12' ] )
			).toEqual( {
				5: [ '/contact', '/about' ],
				12: [ '/newsletter' ],
			} );
		} );

		it( 'returns an empty object without querying when no form IDs are given', () => {
			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormPagePaths( FORM_SLUG, [] )
			).toEqual( {} );
		} );

		it( 'omits forms that appear on no pages', async () => {
			seedFormPagesReport( [ [ '5', '/contact', 80 ] ] );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getFormPagePaths( FORM_SLUG, [ '5', '12' ] );
			await resolved().getFormPagePaths( FORM_SLUG, [ '5', '12' ] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormPagePaths( FORM_SLUG, [ '5', '12' ] )
			).toEqual( { 5: [ '/contact' ] } );
		} );
	} );

	describe( 'getFormProviders', () => {
		const FORM_SLUG = 'googlesitekit_form_id';

		function seedFormProvidersReport(
			rows: Array< [ formID: string, provider: string, count: number ] >
		) {
			const dates = getDiscoveryDates();
			const dimension = `customEvent:${ FORM_SLUG }`;
			const options = {
				...dates,
				dimensions: [
					dimension,
					'customEvent:googlesitekit_event_provider',
				],
				dimensionFilters: {
					[ dimension ]: {
						filterType: 'inListFilter',
						value: [ '5', '12' ],
					},
				},
				metrics: [ { name: 'eventCount' } ],
				orderby: [
					{ metric: { metricName: 'eventCount' }, desc: true },
				],
				reportID: `analytics-4_site-goals-breakdown_form-providers_${ FORM_SLUG }`,
			} as ReportOptions;

			registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
				{
					rows: rows.map( ( [ formID, provider, count ] ) => ( {
						dimensionValues: [
							{ value: formID },
							{ value: provider },
						],
						metricValues: [ { value: String( count ) } ],
					} ) ),
				},
				{ options }
			);
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.finishResolution( 'getReport', [ options ] );
		}

		it( 'maps each form to its provider', async () => {
			seedFormProvidersReport( [
				[ '5', 'wpforms', 80 ],
				[ '12', 'optin-monster', 5 ],
			] );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getFormProviders( FORM_SLUG, [ '5', '12' ] );
			await resolved().getFormProviders( FORM_SLUG, [ '5', '12' ] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormProviders( FORM_SLUG, [ '5', '12' ] )
			).toEqual( { 5: 'wpforms', 12: 'optin-monster' } );
		} );

		it( 'returns an empty object without querying when no form IDs are given', () => {
			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormProviders( FORM_SLUG, [] )
			).toEqual( {} );
		} );

		it( 'omits forms with no provider rows', async () => {
			seedFormProvidersReport( [ [ '5', 'wpforms', 80 ] ] );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getFormProviders( FORM_SLUG, [ '5', '12' ] );
			await resolved().getFormProviders( FORM_SLUG, [ '5', '12' ] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormProviders( FORM_SLUG, [ '5', '12' ] )
			).toEqual( { 5: 'wpforms' } );
		} );

		it( 'drops a form ID reported by more than one provider, since its creator is ambiguous', async () => {
			// Form IDs aren't unique across plugins, so the same ID can carry two
			// providers; the creator can't be asserted, so the form is omitted.
			seedFormProvidersReport( [
				[ '5', 'wpforms', 80 ],
				[ '5', 'ninja-forms', 1 ],
				[ '12', 'optin-monster', 5 ],
			] );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getFormProviders( FORM_SLUG, [ '5', '12' ] );
			await resolved().getFormProviders( FORM_SLUG, [ '5', '12' ] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getFormProviders( FORM_SLUG, [ '5', '12' ] )
			).toEqual( { 12: 'optin-monster' } );
		} );
	} );

	describe( 'getUnattributedEventCounts', () => {
		const FORM_SLUG = 'googlesitekit_form_id';
		const LEAD_EVENTS = [ 'generate_lead' ];

		function seedTotalsReport( attributed: boolean, current: number ) {
			const dates = registry
				.select( CORE_USER )
				.getDateRangeDates( { compare: true } );
			const dimension = `customEvent:${ FORM_SLUG }`;
			const options = {
				...dates,
				metrics: [ { name: 'eventCount' } ],
				dimensionFilters: {
					eventName: {
						filterType: 'inListFilter',
						value: LEAD_EVENTS,
					},
					...( attributed
						? {
								[ dimension ]: {
									filterType: 'inListFilter',
									value: [ '5', '12' ],
								},
						  }
						: {} ),
				},
				reportID: `analytics-4_site-goals-breakdown_other-sources-${
					attributed ? 'attributed' : 'all'
				}_${ FORM_SLUG }`,
			} as ReportOptions;

			registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
				{
					totals: [
						{
							dimensionValues: [ { value: 'date_range_0' } ],
							metricValues: [ { value: String( current ) } ],
						},
						{
							dimensionValues: [ { value: 'date_range_1' } ],
							metricValues: [ { value: '0' } ],
						},
					],
				},
				{ options }
			);
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.finishResolution( 'getReport', [ options ] );
		}

		it( 'returns all minus attributed events as the unattributed count', async () => {
			seedTotalsReport( false, 100 );
			seedTotalsReport( true, 90 );

			registry
				.select( MODULES_ANALYTICS_4 )
				.getUnattributedEventCounts( FORM_SLUG, LEAD_EVENTS, [
					'5',
					'12',
				] );
			await resolved().getUnattributedEventCounts(
				FORM_SLUG,
				LEAD_EVENTS,
				[ '5', '12' ]
			);

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getUnattributedEventCounts( FORM_SLUG, LEAD_EVENTS, [
						'5',
						'12',
					] )
			).toEqual( { currentCount: 10, previousCount: 0 } );
		} );

		it( 'returns zero counts when there are no attributed values', () => {
			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.getUnattributedEventCounts( FORM_SLUG, LEAD_EVENTS, [] )
			).toEqual( { currentCount: 0, previousCount: 0 } );
		} );
	} );

	describe( 'hasUnattributedEvents', () => {
		const FORM_SLUG = 'googlesitekit_form_id';
		const LEAD_EVENTS = [ 'generate_lead' ];

		// Seeds a single-range totals report over the fixed discovery window.
		function seedDiscoveryTotalsReport(
			attributed: boolean,
			total: number
		) {
			const dimension = `customEvent:${ FORM_SLUG }`;
			const options = {
				...getDiscoveryDates(),
				metrics: [ { name: 'eventCount' } ],
				dimensionFilters: {
					eventName: {
						filterType: 'inListFilter',
						value: LEAD_EVENTS,
					},
					...( attributed
						? {
								[ dimension ]: {
									filterType: 'inListFilter',
									value: [ '5' ],
								},
						  }
						: {} ),
				},
				reportID: `analytics-4_site-goals-breakdown_other-sources-${
					attributed ? 'attributed' : 'all'
				}_${ FORM_SLUG }`,
			} as ReportOptions;

			registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
				{
					totals: [
						{ metricValues: [ { value: String( total ) } ] },
					],
				},
				{ options }
			);
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.finishResolution( 'getReport', [ options ] );
		}

		it( 'returns true when the discovery window has more events than the attributed total', async () => {
			seedDiscoveryTotalsReport( false, 110 );
			seedDiscoveryTotalsReport( true, 100 );

			registry
				.select( MODULES_ANALYTICS_4 )
				.hasUnattributedEvents( FORM_SLUG, LEAD_EVENTS, [ '5' ] );
			await resolved().hasUnattributedEvents( FORM_SLUG, LEAD_EVENTS, [
				'5',
			] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.hasUnattributedEvents( FORM_SLUG, LEAD_EVENTS, [ '5' ] )
			).toBe( true );
		} );

		it( 'returns false when all events in the discovery window are attributed', async () => {
			seedDiscoveryTotalsReport( false, 100 );
			seedDiscoveryTotalsReport( true, 100 );

			registry
				.select( MODULES_ANALYTICS_4 )
				.hasUnattributedEvents( FORM_SLUG, LEAD_EVENTS, [ '5' ] );
			await resolved().hasUnattributedEvents( FORM_SLUG, LEAD_EVENTS, [
				'5',
			] );

			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.hasUnattributedEvents( FORM_SLUG, LEAD_EVENTS, [ '5' ] )
			).toBe( false );
		} );
	} );
} );
