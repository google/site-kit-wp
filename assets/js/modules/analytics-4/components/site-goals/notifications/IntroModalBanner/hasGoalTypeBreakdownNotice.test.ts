/**
 * Site Goals breakdown notice presence helper tests.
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
import { Registry, Select } from 'googlesitekit-data';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS,
	SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE,
	SITE_GOALS_BREAKDOWN_NOTICE,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import {
	seedSiteGoalsBreakdownValuesReport,
	seedSiteGoalsEventCountReport,
} from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import {
	createTestRegistry,
	muteFetch,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	untilResolved,
	waitForDefaultTimeouts,
} from '@tests/js/test-utils';
import { hasGoalTypeBreakdownNotice } from './hasGoalTypeBreakdownNotice';

const analyticsSettingsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/settings'
);
const syncCustomDimensionsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/sync-custom-dimensions'
);
const siteGoalsSettingsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/site-goals-settings'
);
const dismissedItemsEndpoint = new RegExp(
	'^/google-site-kit/v1/core/user/data/dismissed-items'
);

describe( 'hasGoalTypeBreakdownNotice', () => {
	let registry: Registry;
	let select: Select;

	interface NoticeState {
		activeWidgets?: string[];
		availableCustomDimensions?: string[];
		detectedEvents?: string[];
		dismissedItems?: string[];
		conversionTracking?: boolean;
	}

	const BOTH_WIDGETS: string[] = [ GOAL_TYPES.ECOMMERCE, GOAL_TYPES.LEAD ];
	/**
	 * One event per goal type, so both widgets render by default.
	 */
	const BOTH_WIDGET_EVENTS: string[] = [ 'purchase', 'contact' ];

	function provideActiveWidgets(
		activeWidgets: NoticeState[ 'activeWidgets' ] = BOTH_WIDGETS
	): void {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetSiteGoalsSettings( { activeWidgets } );
	}

	function provideCustomDimensions(
		availableCustomDimensions: NoticeState[ 'availableCustomDimensions' ] = [],
		detectedEvents: NoticeState[ 'detectedEvents' ] = BOTH_WIDGET_EVENTS
	): void {
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			availableCustomDimensions,
			detectedEvents,
		} );
	}

	function provideDismissedItems(
		dismissedItems: NoticeState[ 'dismissedItems' ] = []
	): void {
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( dismissedItems );
	}

	/**
	 * Puts the store in the state where both widgets show the notice.
	 *
	 * Each test then overrides the one condition it covers.
	 *
	 * @since 1.184.0
	 *
	 * @param  overrides                           The state to set in place of the defaults.
	 * @param  overrides.activeWidgets             The goal types whose widget the dashboard shows.
	 * @param  overrides.availableCustomDimensions The custom dimensions the GA4 property already holds.
	 * @param  overrides.detectedEvents            The conversion events currently detected.
	 * @param  overrides.dismissedItems            The dismissed item slugs.
	 * @param  overrides.conversionTracking        Whether plugin conversion tracking is on.
	 * @return {void}
	 */
	function provideNoticeState( {
		activeWidgets,
		availableCustomDimensions,
		detectedEvents,
		dismissedItems,
		conversionTracking = true,
	}: NoticeState = {} ): void {
		provideActiveWidgets( activeWidgets );
		provideCustomDimensions( availableCustomDimensions, detectedEvents );
		provideDismissedItems( dismissedItems );
		registry.dispatch( CORE_SITE ).receiveGetConversionTrackingSettings( {
			enabled: conversionTracking,
		} );
	}

	beforeEach( () => {
		registry = createTestRegistry();

		select = registry.select as Select;

		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, active: true, connected: true },
		] );
		provideUserAuthentication( registry );
		provideUserCapabilities( registry );
	} );

	// Let the resolvers each check starts finish within its own test.
	afterEach( () => waitForDefaultTimeouts() );

	it( 'returns true when the widget is active, its dimension is missing, and the notice is not dismissed', () => {
		provideNoticeState();

		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( true );
		expect( hasGoalTypeBreakdownNotice( select, GOAL_TYPES.LEAD ) ).toBe(
			true
		);
	} );

	it( 'returns false for a goal type whose widget is not active', () => {
		provideNoticeState( { activeWidgets: [ GOAL_TYPES.ECOMMERCE ] } );

		expect( hasGoalTypeBreakdownNotice( select, GOAL_TYPES.LEAD ) ).toBe(
			false
		);
		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( true );
	} );

	it( 'returns false for a goal type whose events are no longer detected', () => {
		// Both widgets stay in `activeWidgets`, which is never pruned, but only
		// the ecommerce widget still has a detected event, so only that one
		// renders and can show the notice.
		provideNoticeState( { detectedEvents: [ 'purchase' ] } );

		expect( hasGoalTypeBreakdownNotice( select, GOAL_TYPES.LEAD ) ).toBe(
			false
		);
		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( true );
	} );

	it( 'returns `false` for a goal type whose widget shows the removal notice', () => {
		provideNoticeState();
		provideSiteInfo( registry, {
			hasActiveEcommerceEventProviders: false,
		} );
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '0' );

		expect( hasGoalTypeBreakdownNotice( select, 'ecommerce' ) ).toBe(
			false
		);
		expect( hasGoalTypeBreakdownNotice( select, 'lead' ) ).toBe( true );
	} );

	it( 'returns false for a goal type whose breakdown is enabled', () => {
		const ecommerceDimension =
			SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE[
				GOAL_TYPES.ECOMMERCE
			];

		provideNoticeState( {
			availableCustomDimensions: [ ecommerceDimension ],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveIsCustomDimensionGatheringData( {
				customDimension: ecommerceDimension,
				gatheringData: false,
			} );
		seedSiteGoalsBreakdownValuesReport(
			registry,
			GOAL_TYPES.ECOMMERCE,
			[]
		);

		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( false );
		expect( hasGoalTypeBreakdownNotice( select, GOAL_TYPES.LEAD ) ).toBe(
			true
		);
	} );

	it( 'returns true when the breakdown dimensions exist and plugin conversion tracking is off', () => {
		provideNoticeState( {
			availableCustomDimensions: SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS,
			conversionTracking: false,
		} );
		seedSiteGoalsBreakdownValuesReport(
			registry,
			GOAL_TYPES.ECOMMERCE,
			[]
		);
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [] );

		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( true );
		expect( hasGoalTypeBreakdownNotice( select, GOAL_TYPES.LEAD ) ).toBe(
			true
		);
	} );

	it( 'returns false for every goal type while the conversion tracking disabled notice shows', () => {
		provideNoticeState( {
			availableCustomDimensions: SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS,
			conversionTracking: false,
		} );
		// The online store breakdown has no tabs, while the lead generation one
		// keeps its tabs, so the conversion tracking disabled notice shows.
		seedSiteGoalsBreakdownValuesReport(
			registry,
			GOAL_TYPES.ECOMMERCE,
			[]
		);
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
			'5',
		] );

		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( false );
		expect( hasGoalTypeBreakdownNotice( select, GOAL_TYPES.LEAD ) ).toBe(
			false
		);
	} );

	it( 'returns false for every goal type once the notice is dismissed', () => {
		provideNoticeState( {
			dismissedItems: [ SITE_GOALS_BREAKDOWN_NOTICE ],
		} );

		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( false );
		expect( hasGoalTypeBreakdownNotice( select, GOAL_TYPES.LEAD ) ).toBe(
			false
		);
	} );

	it( 'returns false while the available custom dimensions have not loaded', async () => {
		muteFetch( analyticsSettingsEndpoint );
		// The resolver syncs the dimension list from GA4 for a user who can
		// manage options, so mock that request too.
		fetchMock.post( syncCustomDimensionsEndpoint, {
			body: [],
			status: 200,
		} );
		provideActiveWidgets();
		provideDismissedItems();

		// Before the dimension list loads, `getAvailableCustomDimensions`
		// reads `undefined`. Assert that here, so the `false` below is the
		// loading case, not a resolved `false`.
		expect(
			registry
				.select( MODULES_ANALYTICS_4 )
				.getAvailableCustomDimensions()
		).toBeUndefined();
		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( false );

		// Wait for the resolver to finish its GA4 sync request. fetch-mock
		// resets after each test. If the request finishes after that reset, no
		// mock answers it, and fetch-mock throws an error.
		await untilResolved(
			registry,
			MODULES_ANALYTICS_4
		).getAvailableCustomDimensions();
	} );

	it( 'returns false while the site goals settings have not loaded', async () => {
		muteFetch( siteGoalsSettingsEndpoint );
		provideCustomDimensions();
		provideDismissedItems();

		// Before the settings load, `isSiteGoalsWidgetRenderable` reads
		// `undefined`. Assert that here, so the `false` below is the loading
		// case, not a resolved `false`.
		expect(
			registry
				.select( MODULES_ANALYTICS_4 )
				.isSiteGoalsWidgetRenderable( GOAL_TYPES.ECOMMERCE )
		).toBeUndefined();
		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( false );

		// Wait for the resolver to finish its settings request. The resolver
		// awaits the module connection check before it fetches, so without this
		// wait the request can run after fetch-mock resets for the next test.
		await untilResolved(
			registry,
			MODULES_ANALYTICS_4
		).getSiteGoalsSettings();
	} );

	it( 'returns false while the dismissed items have not loaded', () => {
		muteFetch( dismissedItemsEndpoint );
		provideActiveWidgets( [ GOAL_TYPES.ECOMMERCE ] );
		provideCustomDimensions();
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: true } );

		// Before the dismissed items load, `isItemDismissed` reads
		// `undefined`. Assert that here, so the `false` below is the loading
		// case, not a resolved `false`.
		expect(
			registry
				.select( CORE_USER )
				.isItemDismissed( SITE_GOALS_BREAKDOWN_NOTICE )
		).toBeUndefined();
		expect(
			hasGoalTypeBreakdownNotice( select, GOAL_TYPES.ECOMMERCE )
		).toBe( false );
	} );
} );
