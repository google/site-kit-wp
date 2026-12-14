/**
 * Site Goals `useSiteGoalsWidgetViewAction` hook tests.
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
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS } from '@/js/modules/analytics-4/components/site-goals/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import {
	seedSiteGoalsBreakdownValuesReport,
	seedSiteGoalsEventCountReport,
} from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import {
	createTestRegistry,
	provideModules,
	provideSiteInfo,
	provideUserCapabilities,
	renderHook,
} from '@tests/js/test-utils';
import { useSiteGoalsWidgetViewAction } from './useSiteGoalsWidgetViewAction';

describe( 'useSiteGoalsWidgetViewAction', () => {
	const breakdownDimension = 'googlesitekit_form_id';

	let registry: WPDataRegistry;

	/**
	 * Stores the lead generation widget's breakdown state.
	 *
	 * @since n.e.x.t
	 *
	 * @param {Object}        args                             The state to store.
	 * @param {Array<string>} [args.availableCustomDimensions] Optional. The custom dimensions the property has. Defaults to both breakdown dimensions.
	 * @param {boolean}       [args.conversionTracking]        Optional. Whether plugin conversion tracking is on. Defaults to `true`.
	 * @param {boolean}       [args.gatheringData]             Optional. Whether the form ID dimension is still gathering data. Defaults to `false`.
	 * @param {number}        [args.availableSince]            Optional. The date the form ID dimension has data since, as `YYYYMMDD`. Defaults to long before the selected date range.
	 * @param {Array<string>} [args.breakdownValues]           Optional. The form IDs the breakdown values report returns. Defaults to none.
	 * @return {void}
	 */
	function provideBreakdownState( {
		availableCustomDimensions = SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS,
		conversionTracking = true,
		gatheringData = false,
		availableSince = 20200101,
		breakdownValues = [],
	}: {
		availableCustomDimensions?: string[];
		conversionTracking?: boolean;
		gatheringData?: boolean;
		availableSince?: number;
		breakdownValues?: string[];
	} = {} ) {
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			propertyID: '12345',
			availableCustomDimensions,
			detectedEvents: [ 'contact' ],
		} );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSiteGoalsSettings( {
			activeWidgets: [ GOAL_TYPES.LEAD ],
		} );
		registry.dispatch( CORE_SITE ).receiveGetConversionTrackingSettings( {
			enabled: conversionTracking,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveIsCustomDimensionGatheringData( {
				customDimension: breakdownDimension,
				gatheringData,
			} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveIsGatheringData( false );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
			resourceAvailabilityDates: {
				audience: {},
				customDimension: { [ breakdownDimension ]: availableSince },
				property: {},
			},
		} );
		seedSiteGoalsBreakdownValuesReport(
			registry,
			GOAL_TYPES.LEAD,
			breakdownValues
		);
	}

	beforeEach( () => {
		registry = createTestRegistry();
		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, active: true, connected: true },
		] );
		provideUserCapabilities( registry );
		registry.dispatch( CORE_USER ).setReferenceDate( '2020-09-08' );
	} );

	it( 'should return view_widget when the breakdown is not enabled', () => {
		provideBreakdownState( { availableCustomDimensions: [] } );

		const { result } = renderHook(
			() => useSiteGoalsWidgetViewAction( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current ).toBe( 'view_widget' );
	} );

	it( 'should return view_widget while conversion tracking is off and the widget shows no tabs', () => {
		provideBreakdownState( { conversionTracking: false } );

		const { result } = renderHook(
			() => useSiteGoalsWidgetViewAction( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current ).toBe( 'view_widget' );
	} );

	it( 'should return view_widget_gathering_data while the breakdown gathers data', () => {
		provideBreakdownState( {
			gatheringData: true,
			breakdownValues: [ '5' ],
		} );

		const { result } = renderHook(
			() => useSiteGoalsWidgetViewAction( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current ).toBe( 'view_widget_gathering_data' );
	} );

	it( 'should return view_widget when the breakdown has no values yet', () => {
		provideBreakdownState();

		const { result } = renderHook(
			() => useSiteGoalsWidgetViewAction( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current ).toBe( 'view_widget' );
	} );

	it( 'should return view_widget_breakdown when the widget shows tabs', () => {
		provideBreakdownState( { breakdownValues: [ '5' ] } );

		const { result } = renderHook(
			() => useSiteGoalsWidgetViewAction( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current ).toBe( 'view_widget_breakdown' );
	} );

	it( 'should return view_widget_partial_data when the tabs cover part of the selected date range', () => {
		provideBreakdownState( {
			breakdownValues: [ '5' ],
			availableSince: 20200901,
		} );

		const { result } = renderHook(
			() => useSiteGoalsWidgetViewAction( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current ).toBe( 'view_widget_partial_data' );
	} );

	it( 'should return view_widget_breakdown while conversion tracking is off and the widget shows tabs', () => {
		provideBreakdownState( {
			conversionTracking: false,
			breakdownValues: [ '5' ],
		} );

		const { result } = renderHook(
			() => useSiteGoalsWidgetViewAction( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current ).toBe( 'view_widget_breakdown' );
	} );

	it( 'should return undefined while the widget shows the removal notice', () => {
		provideBreakdownState( { breakdownValues: [ '5' ] } );
		provideSiteInfo( registry, { hasActiveLeadEventProviders: false } );
		seedSiteGoalsEventCountReport( registry, GOAL_TYPES.LEAD, '0' );

		const { result } = renderHook(
			() => useSiteGoalsWidgetViewAction( GOAL_TYPES.LEAD ),
			{ registry }
		);

		expect( result.current ).toBeUndefined();
	} );

	it( 'should return undefined while the widget is out of view', () => {
		provideBreakdownState();

		const { result } = renderHook(
			() => useSiteGoalsWidgetViewAction( GOAL_TYPES.LEAD ),
			{ registry, inView: false }
		);

		expect( result.current ).toBeUndefined();
	} );
} );
