/**
 * KeyMetricsSetupApp component tests.
 *
 * Site Kit by Google, Copyright 2025 Google LLC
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
import { addQueryArgs } from '@wordpress/url';

/**
 * Internal dependencies
 */
import { ALL_SERVICES_TAB_PATH } from '@/js/components/feature-discovery/constants';
import { VIEW_CONTEXT_KEY_METRICS_SETUP } from '@/js/googlesitekit/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	consumePendingSetup,
	setPendingSetup,
} from '@/js/googlesitekit/feature-discovery/pending-setup';
import { withConnected } from '@/js/googlesitekit/modules/datastore/__fixtures__';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import * as analyticsFixtures from '@/js/modules/analytics-4/datastore/__fixtures__';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { MODULE_SLUG_SEARCH_CONSOLE } from '@/js/modules/search-console/constants';
import * as searchConsoleFixtures from '@/js/modules/search-console/datastore/__fixtures__';
import { MODULES_SEARCH_CONSOLE } from '@/js/modules/search-console/datastore/constants';
import * as tracking from '@/js/util/tracking';
import { setupAdaptiveFooterLayoutTests } from '@tests/js/adaptive-footer-layout-utils';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	fireEvent,
	freezeFetch,
	muteFetch,
	provideGatheringDataState,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	render,
	waitFor,
	waitForTimeouts,
} from '@tests/js/test-utils';
import { setViewportHeight } from '@tests/js/viewport-utils';
import KeyMetricsSetupApp from './KeyMetricsSetupApp';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'KeyMetricsSetupApp', () => {
	mockLocation();

	let registry;

	const analytics4SettingsEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/analytics-4/data/settings'
	);

	const syncAudiencesEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/analytics-4/data/sync-audiences'
	);

	const syncCustomDimensionsEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/analytics-4/data/sync-custom-dimensions'
	);

	const coreUserInputSettingsEndpointRegExp = new RegExp(
		'^/google-site-kit/v1/core/user/data/user-input-settings'
	);

	const initialSetupSettingsEndpoint = new RegExp(
		'^/google-site-kit/v1/core/user/data/initial-setup-settings'
	);

	const searchAnalyticsRegexp = new RegExp(
		'^/google-site-kit/v1/modules/search-console/data/searchanalytics'
	);
	const analytics4ReportRegexp = new RegExp(
		'^/google-site-kit/v1/modules/analytics-4/data/report'
	);

	const searchConsoleDataAvailableRegexp = new RegExp(
		'^/google-site-kit/v1/modules/search-console/data/data-available'
	);
	const analytics4DataAvailableRegexp = new RegExp(
		'^/google-site-kit/v1/modules/analytics-4/data/data-available'
	);

	// The `UserInputSelectOptions` automatically focuses the first radio/checkbox
	// 50 milliseconds after it renders, which causes inconsistencies in snapshots,
	// so we advance the timer to make sure it's focused before we capture the snapshot.
	async function waitForFocus() {
		return await waitForTimeouts( 100 );
	}

	beforeEach( () => {
		registry = createTestRegistry();

		provideUserAuthentication( registry );
		provideSiteInfo( registry );

		registry.dispatch( CORE_USER ).receiveGetUserInputSettings( {} );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( {} );
		registry.dispatch( CORE_USER ).receiveGetCapabilities( {} );

		fetchMock.post( syncAudiencesEndpoint, { body: [], status: 200 } );
		fetchMock.post( syncCustomDimensionsEndpoint, {
			body: [],
			status: 200,
		} );

		fetchMock.getOnce( searchAnalyticsRegexp, {
			body: searchConsoleFixtures.report,
		} );
		fetchMock.getOnce( analytics4ReportRegexp, {
			body: analyticsFixtures.report,
		} );
		muteFetch( searchConsoleDataAvailableRegexp );
		muteFetch( analytics4DataAvailableRegexp );

		registry.dispatch( CORE_USER ).receiveGetUserAudienceSettings( {
			configuredAudiences: null,
			isAudienceSegmentationWidgetHidden: false,
			didSetAudiences: false,
		} );

		registry.dispatch( CORE_USER ).receiveGetInitialSetupSettings( {
			isAnalyticsSetupComplete: false,
		} );

		registry
			.dispatch( CORE_MODULES )
			.receiveGetModules( withConnected( MODULE_SLUG_ANALYTICS_4 ) );
	} );

	afterEach( async () => {
		await consumePendingSetup();
		jest.clearAllMocks();
	} );

	it( 'should render correctly', async () => {
		const { container, getByText, getByRole, waitForRegistry } = render(
			<KeyMetricsSetupApp />,
			{
				registry,
				viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
			}
		);

		await waitForRegistry();
		await waitForFocus();

		expect( container ).toMatchSnapshot();

		expect(
			getByText( 'Tell us your main goal to get tailored metrics' )
		).toBeInTheDocument();

		expect(
			getByRole( 'button', { name: 'Complete setup' } )
		).toBeInTheDocument();
	} );

	it( 'should exclude the "Other" option from the options list', async () => {
		const { getAllByRole, getByRole, queryByRole, waitForRegistry } =
			render( <KeyMetricsSetupApp />, {
				registry,
				viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
			} );

		await waitForRegistry();

		[
			'Sell products',
			'Provide services',
			'Monetize content',
			'Publish a blog',
			'Publish news content',
			'Portfolio or business card',
		].forEach( ( option ) => {
			expect(
				getByRole( 'radio', { name: option } )
			).toBeInTheDocument();
		} );

		expect(
			queryByRole( 'radio', { name: 'Other' } )
		).not.toBeInTheDocument();

		expect( getAllByRole( 'radio' ) ).toHaveLength( 6 );
	} );

	it( 'should save the answer when the CTA is clicked', async () => {
		freezeFetch( coreUserInputSettingsEndpointRegExp );

		const { getByRole, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );

		fireEvent.click( getByRole( 'button', { name: 'Complete setup' } ) );

		await waitForRegistry();

		expect( fetchMock ).toHaveFetched(
			coreUserInputSettingsEndpointRegExp,
			{
				method: 'POST',
				body: { data: { settings: { purpose: [ 'publish_blog' ] } } },
			}
		);
	} );

	it( 'should mark Analytics setup and the site purpose answer complete after successful setup', async () => {
		fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
			body: {
				purpose: {
					values: [ 'publish_blog' ],
					scope: 'site',
				},
			},
			status: 200,
		} );

		fetchMock.postOnce( initialSetupSettingsEndpoint, {
			body: {
				settings: {
					isAnalyticsSetupComplete: true,
					hasSitePurposeAnswer: true,
				},
			},
			status: 200,
		} );

		const { getByRole, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );
		fireEvent.click( getByRole( 'button', { name: 'Complete setup' } ) );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetched( initialSetupSettingsEndpoint, {
				method: 'POST',
				body: {
					data: {
						settings: {
							isAnalyticsSetupComplete: true,
							hasSitePurposeAnswer: true,
						},
					},
				},
			} );
		} );
	} );

	it( 'should not navigate to the dashboard when saving fails', async () => {
		fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
			body: {
				code: 'internal_server_error',
				message: 'Internal server error',
				data: { status: 500 },
			},
			status: 500,
		} );

		const { getByRole, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );
		fireEvent.click( getByRole( 'button', { name: 'Complete setup' } ) );

		await waitForRegistry();

		expect( global.location.assign ).not.toHaveBeenCalled();
		expect( console ).toHaveErrored();
	} );

	it( 'should navigate back to the Feature Discovery Hub when pending setup matches Analytics', async () => {
		global.location.href =
			'http://example.com/wp-admin/admin.php?page=googlesitekit-key-metrics-setup&featureDiscoverySetup=analytics';
		await setPendingSetup( 'analytics', ALL_SERVICES_TAB_PATH );

		const featuresURL = registry
			.select( CORE_SITE )
			.getAdminURL( 'googlesitekit-features' );

		fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
			body: {
				purpose: {
					values: [ 'publish_blog' ],
					scope: 'site',
				},
			},
			status: 200,
		} );

		fetchMock.postOnce( initialSetupSettingsEndpoint, {
			body: {
				settings: {
					isAnalyticsSetupComplete: true,
					hasSitePurposeAnswer: true,
				},
			},
			status: 200,
		} );

		const { getByRole, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );
		fireEvent.click( getByRole( 'button', { name: 'Complete setup' } ) );

		await waitFor( () => {
			expect( global.location.assign ).toHaveBeenCalledWith(
				featuresURL
			);
		} );
	} );

	it( 'should navigate on the dashboard success URL when pending setup does not match Analytics', async () => {
		global.location.href =
			'http://example.com/wp-admin/admin.php?page=googlesitekit-key-metrics-setup';
		await setPendingSetup( 'ads', ALL_SERVICES_TAB_PATH );

		fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
			body: {
				purpose: {
					values: [ 'publish_blog' ],
					scope: 'site',
				},
			},
			status: 200,
		} );

		fetchMock.postOnce( initialSetupSettingsEndpoint, {
			body: {
				settings: {
					isAnalyticsSetupComplete: true,
					hasSitePurposeAnswer: true,
				},
			},
			status: 200,
		} );

		const { getByRole, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );
		fireEvent.click( getByRole( 'button', { name: 'Complete setup' } ) );

		const dashboardURL = registry
			.select( CORE_SITE )
			.getAdminURL( 'googlesitekit-dashboard' );
		const expectedURL = addQueryArgs( dashboardURL, {
			notification: 'authentication_success',
			slug: 'analytics-4',
		} );

		await waitFor( () => {
			expect( global.location.assign ).toHaveBeenCalledWith(
				expectedURL
			);
		} );
	} );

	it( 'should navigate on the dashboard success URL when pending setup matches Analytics but the URL does not mark the setup as launched from the hub', async () => {
		global.location.href =
			'http://example.com/wp-admin/admin.php?page=googlesitekit-key-metrics-setup';
		await setPendingSetup( 'analytics', ALL_SERVICES_TAB_PATH );

		fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
			body: {
				purpose: {
					values: [ 'publish_blog' ],
					scope: 'site',
				},
			},
			status: 200,
		} );

		fetchMock.postOnce( initialSetupSettingsEndpoint, {
			body: {
				settings: {
					isAnalyticsSetupComplete: true,
					hasSitePurposeAnswer: true,
				},
			},
			status: 200,
		} );

		const { getByRole, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );
		fireEvent.click( getByRole( 'button', { name: 'Complete setup' } ) );

		const dashboardURL = registry
			.select( CORE_SITE )
			.getAdminURL( 'googlesitekit-dashboard' );
		const expectedURL = addQueryArgs( dashboardURL, {
			notification: 'authentication_success',
			slug: 'analytics-4',
		} );

		await waitFor( () => {
			expect( global.location.assign ).toHaveBeenCalledWith(
				expectedURL
			);
		} );
	} );

	it( 'should show the analytics setup success toast notice', async () => {
		const { container, getByText, waitForRegistry } = render(
			<KeyMetricsSetupApp />,
			{
				registry,
				viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
			}
		);

		await waitForRegistry();
		await waitForFocus();

		expect( container ).toMatchSnapshot();

		expect(
			getByText( 'Google Analytics was successfully set up' )
		).toBeInTheDocument();
	} );

	it( 'should sync audiences and custom dimensions on render when GA4 settings are loaded', async () => {
		fetchMock.getOnce( analytics4SettingsEndpoint, {
			body: analyticsFixtures.defaultSettings,
		} );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetAudienceSettings( {
			availableAudiences: null,
		} );

		const { waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		expect( fetchMock ).toHaveFetched( analytics4SettingsEndpoint );
		expect( fetchMock ).toHaveFetched( syncAudiencesEndpoint );
		expect( fetchMock ).toHaveFetched( syncCustomDimensionsEndpoint );
	} );

	it( 'should not sync audiences and custom dimensions on render when GA4 settings are not loaded yet', async () => {
		freezeFetch( analytics4SettingsEndpoint );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetAudienceSettings( {
			availableAudiences: null,
		} );

		const { waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		expect( fetchMock ).toHaveFetched( analytics4SettingsEndpoint );
		expect( fetchMock ).not.toHaveFetched( syncAudiencesEndpoint );
		expect( fetchMock ).not.toHaveFetched( syncCustomDimensionsEndpoint );
	} );

	it.each( [
		[ 'not active', false ],
		[ 'active but not connected', true ],
	] )(
		'should not sync audiences and custom dimensions on render when the Analytics module is %s',
		async ( _, active ) => {
			provideModules( registry, [
				{
					slug: MODULE_SLUG_ANALYTICS_4,
					active,
					connected: false,
				},
			] );

			fetchMock.getOnce( analytics4SettingsEndpoint, {
				body: analyticsFixtures.defaultSettings,
			} );

			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveGetAudienceSettings( {
					availableAudiences: null,
				} );

			const { waitForRegistry } = render( <KeyMetricsSetupApp />, {
				registry,
				viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
			} );

			await waitForRegistry();

			expect( fetchMock ).not.toHaveFetched( syncAudiencesEndpoint );
			expect( fetchMock ).not.toHaveFetched(
				syncCustomDimensionsEndpoint
			);
		}
	);

	it( 'should sync audiences and custom dimensions once the module list has loaded when Analytics is connected', async () => {
		// The `beforeEach()` registry already has the module list, so start from
		// a fresh one.
		registry = createTestRegistry();

		provideUserAuthentication( registry );
		provideSiteInfo( registry );

		registry.dispatch( CORE_USER ).receiveGetUserInputSettings( {} );
		registry.dispatch( CORE_USER ).receiveGetUserAudienceSettings( {
			configuredAudiences: null,
			isAudienceSegmentationWidgetHidden: false,
			didSetAudiences: false,
		} );

		// Keep the module list request pending, so the sync can be checked before
		// the module list arrives, as on the first render of the screen.
		freezeFetch(
			new RegExp( '^/google-site-kit/v1/core/modules/data/list' )
		);

		fetchMock.getOnce( analytics4SettingsEndpoint, {
			body: analyticsFixtures.defaultSettings,
		} );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetAudienceSettings( {
			availableAudiences: null,
		} );

		const { waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		expect( fetchMock ).not.toHaveFetched( syncAudiencesEndpoint );

		provideModules(
			registry,
			withConnected( MODULE_SLUG_ANALYTICS_4, MODULE_SLUG_SEARCH_CONSOLE )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( syncAudiencesEndpoint )
		);
		expect( fetchMock ).toHaveFetched( syncCustomDimensionsEndpoint );

		await waitForRegistry();
	} );

	it( 'should not attempt to sync again while syncing is already in progress', async () => {
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {} );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetAudienceSettings( {
			availableAudiences: null,
		} );

		const { rerender, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes( 1, syncAudiencesEndpoint );
		expect( fetchMock ).toHaveFetchedTimes(
			1,
			syncCustomDimensionsEndpoint
		);

		rerender( <KeyMetricsSetupApp /> );
		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes( 1, syncAudiencesEndpoint );
		expect( fetchMock ).toHaveFetchedTimes(
			1,
			syncCustomDimensionsEndpoint
		);
	} );

	it( 'should resolve data availability for both Analytics and Search Console on render when Analytics is connected', async () => {
		expect(
			registry
				.select( MODULES_ANALYTICS_4 )
				.hasStartedResolution( 'isGatheringData', [] )
		).toBe( false );

		expect(
			registry
				.select( MODULES_SEARCH_CONSOLE )
				.hasStartedResolution( 'isGatheringData', [] )
		).toBe( false );

		const { waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		expect(
			registry
				.select( MODULES_ANALYTICS_4 )
				.hasFinishedResolution( 'isGatheringData', [] )
		).toBe( true );
		expect(
			registry
				.select( MODULES_SEARCH_CONSOLE )
				.hasFinishedResolution( 'isGatheringData', [] )
		).toBe( true );
	} );

	it.each( [
		[ 'not active', false ],
		[ 'active but not connected', true ],
	] )(
		'should not request an Analytics report when Analytics is %s',
		async ( _, active ) => {
			provideModules( registry, [
				{
					slug: MODULE_SLUG_ANALYTICS_4,
					active,
					connected: false,
				},
			] );

			provideGatheringDataState( registry, {
				[ MODULE_SLUG_SEARCH_CONSOLE ]: true,
			} );

			const { waitForRegistry } = render( <KeyMetricsSetupApp />, {
				registry,
				viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
			} );

			await waitForRegistry();

			expect( fetchMock ).not.toHaveFetched( analytics4ReportRegexp );
		}
	);

	it.each( [
		[
			'connected',
			withConnected(
				MODULE_SLUG_ANALYTICS_4,
				MODULE_SLUG_SEARCH_CONSOLE
			),
		],
		[ 'not connected', withConnected( MODULE_SLUG_SEARCH_CONSOLE ) ],
	] )(
		'should enable the "Complete setup" button only once the module list has loaded when Analytics is %s',
		async ( _, modules ) => {
			// The `beforeEach()` registry already has the module list, so start
			// from a fresh one.
			registry = createTestRegistry();

			provideUserAuthentication( registry );
			provideSiteInfo( registry );

			registry.dispatch( CORE_USER ).receiveGetUserInputSettings( {} );

			// Keep the module list request pending, so the button can be checked
			// before the module list arrives, as on the first render of the screen.
			freezeFetch(
				new RegExp( '^/google-site-kit/v1/core/modules/data/list' )
			);

			provideGatheringDataState( registry, {
				[ MODULE_SLUG_SEARCH_CONSOLE ]: true,
			} );

			const { getByRole, waitForRegistry } = render(
				<KeyMetricsSetupApp />,
				{
					registry,
					viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
				}
			);

			await waitForRegistry();

			fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );

			// Search Console has answered, so only the module list keeps the
			// button disabled.
			expect(
				registry
					.select( MODULES_SEARCH_CONSOLE )
					.hasFinishedResolution( 'isGatheringData', [] )
			).toBe( true );
			expect(
				getByRole( 'button', { name: 'Complete setup' } )
			).toBeDisabled();

			provideModules( registry, modules );

			await waitFor( () =>
				expect(
					getByRole( 'button', { name: 'Complete setup' } )
				).toBeEnabled()
			);
		}
	);

	it( 'should keep the "Complete setup" button disabled when Analytics is connected and its data availability has not resolved', async () => {
		// Replace the `beforeEach()` report route, so the Analytics data
		// availability request stays pending.
		fetchMock.getOnce( analytics4ReportRegexp, new Promise( () => {} ), {
			overwriteRoutes: true,
		} );

		provideGatheringDataState( registry, {
			[ MODULE_SLUG_SEARCH_CONSOLE ]: true,
		} );

		const { getByRole, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );

		expect( fetchMock ).toHaveFetched( analytics4ReportRegexp );
		expect(
			registry
				.select( MODULES_SEARCH_CONSOLE )
				.hasFinishedResolution( 'isGatheringData', [] )
		).toBe( true );
		expect(
			getByRole( 'button', { name: 'Complete setup' } )
		).toBeDisabled();
	} );

	it( 'should keep the "Complete setup" button disabled when Analytics is not connected and Search Console data availability has not resolved', async () => {
		provideModules( registry, [
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: false,
				connected: false,
			},
		] );

		// Replace the `beforeEach()` report route, so the Search Console data
		// availability request stays pending.
		fetchMock.getOnce( searchAnalyticsRegexp, new Promise( () => {} ), {
			overwriteRoutes: true,
		} );

		const { getByRole, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );

		expect( fetchMock ).toHaveFetched( searchAnalyticsRegexp );
		expect(
			getByRole( 'button', { name: 'Complete setup' } )
		).toBeDisabled();
	} );

	it( 'should display the help menu in the header', async () => {
		const { container, waitForRegistry } = render( <KeyMetricsSetupApp />, {
			registry,
			viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
		} );

		await waitForRegistry();

		expect(
			container.querySelector( '.googlesitekit-help-menu__button' )
		).toBeInTheDocument();
	} );

	describe( 'initial setup flow', () => {
		beforeEach( () => {
			global.location.href =
				'http://example.com/wp-admin/admin.php?page=googlesitekit-key-metrics-setup&showProgress=true';
		} );

		it( 'should display the progress indicator when the showProgress query arg is present', async () => {
			const { container, waitForRegistry } = render(
				<KeyMetricsSetupApp />,
				{
					registry,
					viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
				}
			);

			await waitForRegistry();

			await waitForFocus();

			expect( container ).toMatchSnapshot();

			expect(
				document.querySelector(
					'.googlesitekit-key-metrics-initial-setup .googlesitekit-layout > .googlesitekit-progress-indicator'
				)
			).toBeInTheDocument();
		} );

		it( 'should track `setup_flow_v3_view_key_metrics_step` event when key metric setup screen is mounted', async () => {
			const { waitForRegistry } = render( <KeyMetricsSetupApp />, {
				registry,
				viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
			} );

			await waitForRegistry();

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				`${ VIEW_CONTEXT_KEY_METRICS_SETUP }_setup`,
				'setup_flow_v3_view_key_metrics_step'
			);
		} );

		it( 'should track `setup_flow_v3_select_key_metrics_answer` event when an answer is selected', async () => {
			const { getByRole, waitForRegistry } = render(
				<KeyMetricsSetupApp />,
				{
					registry,
					viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
				}
			);

			await waitForRegistry();

			// Clear the event tracked on mount.
			mockTrackEvent.mockClear();

			fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				`${ VIEW_CONTEXT_KEY_METRICS_SETUP }_setup`,
				'setup_flow_v3_select_key_metrics_answer',
				'publish_blog'
			);

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should track `setup_flow_v3_exit_setup` event when the user clicks the "Exit setup" button', async () => {
			const { getByRole, waitForRegistry } = render(
				<KeyMetricsSetupApp />,
				{
					registry,
					viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
				}
			);

			await waitForRegistry();

			// Clear the event tracked on mount.
			mockTrackEvent.mockClear();

			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: 'Exit setup' } )
				);
				await waitForTimeouts( 100 );
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				`${ VIEW_CONTEXT_KEY_METRICS_SETUP }_setup`,
				'setup_flow_v3_exit_setup',
				'key-metrics'
			);

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should navigate to the dashboard without the slug param when saving is successful', async () => {
			fetchMock.postOnce( initialSetupSettingsEndpoint, {
				body: { settings: { isAnalyticsSetupComplete: true } },
			} );

			fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
				body: {
					purpose: {
						values: [ 'publish_blog' ],
						scope: 'site',
					},
				},
				status: 200,
			} );

			const { getByRole, waitForRegistry } = render(
				<KeyMetricsSetupApp />,
				{
					registry,
					viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
				}
			);

			await waitForRegistry();

			fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );
			fireEvent.click(
				getByRole( 'button', { name: 'Complete setup' } )
			);

			await waitFor( () => {
				expect( global.location.assign ).toHaveBeenCalledWith(
					'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&notification=initial_setup_success'
				);
			} );
		} );
	} );

	describe( 'non-initial setup flow', () => {
		beforeEach( () => {
			global.location.href =
				'http://example.com/wp-admin/admin.php?page=googlesitekit-key-metrics-setup';
		} );

		it( 'should navigate to the dashboard with notification and slug params when saving is successful', async () => {
			fetchMock.postOnce( initialSetupSettingsEndpoint, {
				body: { settings: { isAnalyticsSetupComplete: true } },
			} );

			fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
				body: {
					purpose: {
						values: [ 'publish_blog' ],
						scope: 'site',
					},
				},
				status: 200,
			} );

			const { getByRole, waitForRegistry } = render(
				<KeyMetricsSetupApp />,
				{
					registry,
					viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
				}
			);

			await waitForRegistry();

			fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );
			fireEvent.click(
				getByRole( 'button', { name: 'Complete setup' } )
			);

			await waitFor( () => {
				expect( global.location.assign ).toHaveBeenCalledWith(
					'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&notification=authentication_success&slug=analytics-4'
				);
			} );
		} );

		it( 'should preserve forwarded params when navigating to the dashboard after successful save', async () => {
			global.location.href =
				'http://example.com/wp-admin/admin.php?page=googlesitekit-key-metrics-setup&panel=email-reporting';

			fetchMock.postOnce( initialSetupSettingsEndpoint, {
				body: { settings: { isAnalyticsSetupComplete: true } },
			} );

			fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
				body: {
					purpose: {
						values: [ 'publish_blog' ],
						scope: 'site',
					},
				},
				status: 200,
			} );

			const { getByRole, waitForRegistry } = render(
				<KeyMetricsSetupApp />,
				{
					registry,
					viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
				}
			);

			await waitForRegistry();

			fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );
			fireEvent.click(
				getByRole( 'button', { name: 'Complete setup' } )
			);

			await waitFor( () =>
				expect( global.location.assign ).toHaveBeenCalled()
			);

			const redirectURL = new URL(
				global.location.assign.mock.calls[ 0 ][ 0 ]
			);
			expect( redirectURL.searchParams.get( 'notification' ) ).toEqual(
				'authentication_success'
			);
			expect( redirectURL.searchParams.get( 'slug' ) ).toEqual(
				'analytics-4'
			);
			expect( redirectURL.searchParams.get( 'panel' ) ).toEqual(
				'email-reporting'
			);
		} );

		it( 'should track `view_key_metrics_step` event viewing key metrics step', async () => {
			const { waitForRegistry } = render( <KeyMetricsSetupApp />, {
				registry,
				viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
			} );

			await waitForRegistry();

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				VIEW_CONTEXT_KEY_METRICS_SETUP,
				'view_key_metrics_step'
			);
		} );

		it( 'should track `select_key_metrics_answer` event when an answer is selected', async () => {
			const { getByRole, waitForRegistry } = render(
				<KeyMetricsSetupApp />,
				{
					registry,
					viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
				}
			);

			await waitForRegistry();

			// Clear the event tracked on mount.
			mockTrackEvent.mockClear();

			fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				VIEW_CONTEXT_KEY_METRICS_SETUP,
				'select_key_metrics_answer',
				'publish_blog'
			);

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should track `complete_key_metrics_step` event when completing key metrics step by clicking `Complete setup` CTA', async () => {
			freezeFetch( coreUserInputSettingsEndpointRegExp );

			const { getByRole, waitForRegistry } = render(
				<KeyMetricsSetupApp />,
				{
					registry,
					viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
				}
			);

			await waitForRegistry();

			fireEvent.click( getByRole( 'radio', { name: 'Publish a blog' } ) );

			// Clear the events tracked so far.
			mockTrackEvent.mockClear();

			fireEvent.click(
				getByRole( 'button', { name: 'Complete setup' } )
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				VIEW_CONTEXT_KEY_METRICS_SETUP,
				'complete_key_metrics_step'
			);

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		} );
	} );

	describe( 'error handling', () => {
		const adaptiveFooterMeasurements = setupAdaptiveFooterLayoutTests(
			'googlesitekit-key-metrics-setup__content',
			'googlesitekit-key-metrics-setup__footer'
		);

		describe( 'when saving the user input fails', () => {
			beforeEach( () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetSettings( {} );
			} );

			it( 'should show an error and a `Continue without saving` button', async () => {
				fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				const { container, getByRole, getByText, waitForRegistry } =
					render( <KeyMetricsSetupApp />, {
						registry,
						viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
					} );

				await waitForRegistry();
				await waitForFocus();

				act( () => {
					fireEvent.click(
						getByRole( 'radio', { name: 'Publish a blog' } )
					);
				} );

				act( () => {
					fireEvent.click(
						getByRole( 'button', { name: 'Complete setup' } )
					);
				} );

				await waitForRegistry();

				expect(
					getByText( 'Saving your answer failed' )
				).toBeInTheDocument();

				expect(
					getByText(
						'Retry to save your answer, or continue without saving. You can always edit your answer in Settings later.'
					)
				).toBeInTheDocument();

				expect(
					getByRole( 'button', { name: 'Continue without saving' } )
				).toBeInTheDocument();

				expect( container ).toMatchSnapshot();

				expect( console ).toHaveErroredWith( [
					'Google Site Kit API Error',
					'method:POST',
					'datapoint:user-input-settings',
					'type:core',
					'identifier:user',
					'error:"Internal server error"',
				] );
			} );

			it( 'should continue without saving user input when the `Continue without saving` is clicked', async () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetSettings( {} );

				fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				fetchMock.postOnce( initialSetupSettingsEndpoint, {
					body: { settings: { isAnalyticsSetupComplete: true } },
				} );

				const { getByRole, waitForRegistry } = render(
					<KeyMetricsSetupApp />,
					{
						registry,
						viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
					}
				);

				await waitForRegistry();
				await waitForFocus();

				act( () => {
					fireEvent.click(
						getByRole( 'radio', { name: 'Publish a blog' } )
					);
				} );

				act( () => {
					fireEvent.click(
						getByRole( 'button', { name: 'Complete setup' } )
					);
				} );

				await waitForRegistry();

				fireEvent.click(
					getByRole( 'button', { name: 'Continue without saving' } )
				);

				await waitFor( () => {
					expect( global.location.assign ).toHaveBeenCalledWith(
						'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&notification=authentication_success&slug=analytics-4'
					);
				} );
			} );

			it( 'should apply the inline class to the error notice when the content and footer fit in the viewport', async () => {
				adaptiveFooterMeasurements.contentBottom = 300;
				adaptiveFooterMeasurements.footerHeight = 100;
				setViewportHeight( 500 );

				fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				const { container, getByRole, waitForRegistry } = render(
					<KeyMetricsSetupApp />,
					{
						registry,
						viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
					}
				);

				await waitForRegistry();
				await waitForFocus();

				act( () => {
					fireEvent.click(
						getByRole( 'radio', { name: 'Publish a blog' } )
					);
				} );

				act( () => {
					fireEvent.click(
						getByRole( 'button', { name: 'Complete setup' } )
					);
				} );

				await waitForRegistry();

				const errorElement = container.querySelector(
					'.googlesitekit-key-metrics-setup__error'
				);

				expect( errorElement ).toHaveClass(
					'googlesitekit-key-metrics-setup__error--inline'
				);

				expect( console ).toHaveErroredWith( [
					'Google Site Kit API Error',
					'method:POST',
					'datapoint:user-input-settings',
					'type:core',
					'identifier:user',
					'error:"Internal server error"',
				] );
			} );

			it( 'should not apply the inline class to the error notice when the content and footer do not fit in the viewport', async () => {
				adaptiveFooterMeasurements.contentBottom = 300;
				adaptiveFooterMeasurements.footerHeight = 100;
				setViewportHeight( 300 );

				fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				const { container, getByRole, waitForRegistry } = render(
					<KeyMetricsSetupApp />,
					{
						registry,
						viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
					}
				);

				await waitForRegistry();
				await waitForFocus();

				act( () => {
					fireEvent.click(
						getByRole( 'radio', { name: 'Publish a blog' } )
					);
				} );

				act( () => {
					fireEvent.click(
						getByRole( 'button', { name: 'Complete setup' } )
					);
				} );

				await waitForRegistry();

				const errorElement = container.querySelector(
					'.googlesitekit-key-metrics-setup__error'
				);

				expect( errorElement ).not.toHaveClass(
					'googlesitekit-key-metrics-setup__error--inline'
				);

				expect( console ).toHaveErroredWith( [
					'Google Site Kit API Error',
					'method:POST',
					'datapoint:user-input-settings',
					'type:core',
					'identifier:user',
					'error:"Internal server error"',
				] );
			} );
		} );

		describe( 'when saving the initial setup settings fails', () => {
			beforeEach( () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetSettings( {} );
			} );

			it( 'should show an error', async () => {
				fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				fetchMock.postOnce( initialSetupSettingsEndpoint, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				const { container, getByRole, getByText, waitForRegistry } =
					render( <KeyMetricsSetupApp />, {
						registry,
						viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
					} );

				await waitForRegistry();
				await waitForFocus();

				act( () => {
					fireEvent.click(
						getByRole( 'radio', { name: 'Publish a blog' } )
					);
				} );

				fireEvent.click(
					getByRole( 'button', { name: 'Complete setup' } )
				);

				await waitForRegistry();

				fireEvent.click(
					getByRole( 'button', { name: 'Continue without saving' } )
				);

				await waitForRegistry();

				await waitFor( () => {
					expect(
						getByText( 'Something went wrong, please try again' )
					).toBeInTheDocument();
				} );

				expect( container ).toMatchSnapshot();
			} );

			it( 'should apply the inline class to the error notice when the content and footer fit in the viewport', async () => {
				adaptiveFooterMeasurements.contentBottom = 300;
				adaptiveFooterMeasurements.footerHeight = 100;
				setViewportHeight( 500 );

				fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				fetchMock.postOnce( initialSetupSettingsEndpoint, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				const { container, getByRole, getByText, waitForRegistry } =
					render( <KeyMetricsSetupApp />, {
						registry,
						viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
					} );

				await waitForRegistry();
				await waitForFocus();

				act( () => {
					fireEvent.click(
						getByRole( 'radio', { name: 'Publish a blog' } )
					);
				} );

				fireEvent.click(
					getByRole( 'button', { name: 'Complete setup' } )
				);

				await waitForRegistry();

				fireEvent.click(
					getByRole( 'button', { name: 'Continue without saving' } )
				);

				await waitForRegistry();

				await waitFor( () => {
					expect(
						getByText( 'Something went wrong, please try again' )
					).toBeInTheDocument();
				} );

				const errorElement = container.querySelector(
					'.googlesitekit-key-metrics-setup__error'
				);

				expect( errorElement ).toHaveClass(
					'googlesitekit-key-metrics-setup__error--inline'
				);
			} );

			it( 'should not apply the inline class to the error notice when the content and footer do not fit in the viewport', async () => {
				adaptiveFooterMeasurements.contentBottom = 300;
				adaptiveFooterMeasurements.footerHeight = 100;
				setViewportHeight( 300 );

				fetchMock.postOnce( coreUserInputSettingsEndpointRegExp, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				fetchMock.postOnce( initialSetupSettingsEndpoint, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );

				const { container, getByRole, getByText, waitForRegistry } =
					render( <KeyMetricsSetupApp />, {
						registry,
						viewContext: VIEW_CONTEXT_KEY_METRICS_SETUP,
					} );

				await waitForRegistry();
				await waitForFocus();

				act( () => {
					fireEvent.click(
						getByRole( 'radio', { name: 'Publish a blog' } )
					);
				} );

				fireEvent.click(
					getByRole( 'button', { name: 'Complete setup' } )
				);

				await waitForRegistry();

				fireEvent.click(
					getByRole( 'button', { name: 'Continue without saving' } )
				);

				await waitForRegistry();

				await waitFor( () => {
					expect(
						getByText( 'Something went wrong, please try again' )
					).toBeInTheDocument();
				} );

				const errorElement = container.querySelector(
					'.googlesitekit-key-metrics-setup__error'
				);

				expect( errorElement ).not.toHaveClass(
					'googlesitekit-key-metrics-setup__error--inline'
				);
			} );
		} );
	} );
} );
