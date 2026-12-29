/**
 * Site Goals GatheringBreakdownDataBadge tests.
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
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS,
	SITE_GOALS_SELECTION_PANEL_OPENED_KEY,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import {
	seedSiteGoalsBreakdownValuesReport,
	seedSiteGoalsEventCountReport,
} from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { render } from '@tests/js/test-utils';
import {
	createTestRegistry,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	waitForDefaultTimeouts,
} from '@tests/js/utils';
import GatheringBreakdownDataBadge from './GatheringBreakdownDataBadge';

describe( 'GatheringBreakdownDataBadge', () => {
	let registry: Registry;

	function seedAvailableCustomDimensions(
		availableCustomDimensions: string[]
	) {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetSettings( { availableCustomDimensions } );
	}

	function seedGatheringData( gatheringData: boolean ) {
		SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS.forEach( ( customDimension ) => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveIsCustomDimensionGatheringData( {
					customDimension,
					gatheringData,
				} );
		} );
	}

	beforeEach( () => {
		registry = createTestRegistry();
		provideUserAuthentication( registry );
		provideUserCapabilities( registry );
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: true } );
		provideModules( registry, [
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: true,
				connected: true,
			},
		] );
		registry.dispatch( CORE_USER ).setReferenceDate( '2020-09-08' );
		// The lead generation widget renders, so it has a breakdown state.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			detectedEvents: [ 'contact' ],
		} );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSiteGoalsSettings( {
			activeWidgets: [ GOAL_TYPES.LEAD ],
		} );
		registry
			.dispatch( CORE_UI )
			.setValue( SITE_GOALS_SELECTION_PANEL_OPENED_KEY, true );
	} );

	// Let the resolvers each badge starts finish within its own test.
	afterEach( () => waitForDefaultTimeouts() );

	it( 'renders when the section breakdown dimension exists and is gathering data', () => {
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		seedGatheringData( true );

		const { getByText } = render(
			<GatheringBreakdownDataBadge goalType={ GOAL_TYPES.LEAD } />,
			{ registry }
		);

		expect( getByText( 'Gathering data' ) ).toBeInTheDocument();
	} );

	it( 'renders the widget variant label', () => {
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		seedGatheringData( true );

		const { getByText } = render(
			<GatheringBreakdownDataBadge
				goalType={ GOAL_TYPES.LEAD }
				variant="widget"
			/>,
			{ registry }
		);

		expect( getByText( 'Gathering breakdown data' ) ).toBeInTheDocument();
	} );

	it( 'does not read the breakdown state of the widget variant before the widget is in view', () => {
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		seedGatheringData( true );

		const { container } = render(
			<GatheringBreakdownDataBadge
				goalType={ GOAL_TYPES.LEAD }
				variant="widget"
			/>,
			{ registry, inView: false }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders the panel variant outside a widget in view', () => {
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		seedGatheringData( true );

		const { getByText } = render(
			<GatheringBreakdownDataBadge goalType={ GOAL_TYPES.LEAD } />,
			{ registry, inView: false }
		);

		expect( getByText( 'Gathering data' ) ).toBeInTheDocument();
	} );

	it( 'requests no report for the panel variant while the selection panel is closed', async () => {
		registry
			.dispatch( CORE_UI )
			.setValue( SITE_GOALS_SELECTION_PANEL_OPENED_KEY, false );
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		seedGatheringData( false );

		const { container } = render(
			<GatheringBreakdownDataBadge goalType={ GOAL_TYPES.LEAD } />,
			{ registry }
		);

		await waitForDefaultTimeouts();

		expect( container ).toBeEmptyDOMElement();
		expect( fetchMock ).not.toHaveFetched();
	} );

	it( 'does not render when the section breakdown dimension does not exist', () => {
		seedAvailableCustomDimensions( [] );
		seedGatheringData( true );

		const { container } = render(
			<GatheringBreakdownDataBadge goalType={ GOAL_TYPES.LEAD } />,
			{ registry }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'does not render when the dimension exists but plugin conversion tracking is off', () => {
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: false } );
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		seedGatheringData( true );
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
			'5',
		] );

		const { container } = render(
			<GatheringBreakdownDataBadge goalType={ GOAL_TYPES.LEAD } />,
			{ registry }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'does not render when the dimension exists but is no longer gathering data', () => {
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		seedGatheringData( false );
		seedSiteGoalsBreakdownValuesReport( registry, GOAL_TYPES.LEAD, [
			'5',
		] );

		const { container } = render(
			<GatheringBreakdownDataBadge goalType={ GOAL_TYPES.LEAD } />,
			{ registry }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'does not render when the widget shows the removal notice', () => {
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		seedGatheringData( true );
		provideSiteInfo( registry, { hasActiveLeadEventProviders: false } );
		seedSiteGoalsEventCountReport( registry, GOAL_TYPES.LEAD, '0' );

		const { container } = render(
			<GatheringBreakdownDataBadge goalType={ GOAL_TYPES.LEAD } />,
			{ registry }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'does not render while the available custom dimensions are syncing', () => {
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		seedGatheringData( true );
		// A scheduled sync sets a timeout ID, which marks the dimensions as
		// syncing until it resolves.
		registry.dispatch( MODULES_ANALYTICS_4 ).setSyncTimeoutID( 1 );

		const { container } = render(
			<GatheringBreakdownDataBadge goalType={ GOAL_TYPES.LEAD } />,
			{ registry }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'does not render while the gathering data state is still resolving', () => {
		seedAvailableCustomDimensions( SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS );
		// Mark the gathering data resolution as in progress so the selector
		// returns undefined without triggering a network request.
		SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS.forEach( ( customDimension ) => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.startResolution( 'isCustomDimensionGatheringData', [
					customDimension,
				] );
		} );

		const { container } = render(
			<GatheringBreakdownDataBadge goalType={ GOAL_TYPES.LEAD } />,
			{ registry }
		);

		expect( container ).toBeEmptyDOMElement();
	} );
} );
