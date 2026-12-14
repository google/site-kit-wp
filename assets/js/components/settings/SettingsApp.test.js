/**
 * SettingsApp component tests.
 *
 * Site Kit by Google, Copyright 2021 Google LLC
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
import { createHashHistory } from 'history';

/**
 * Internal dependencies
 */
import { USER_SETTINGS_SELECTION_PANEL_OPENED_KEY } from '@/js/components/email-reporting/constants';
import { VIEW_CONTEXT_SETTINGS } from '@/js/googlesitekit/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { MODULE_SLUG_ADSENSE } from '@/js/modules/adsense/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { MODULE_SLUG_PAGESPEED_INSIGHTS } from '@/js/modules/pagespeed-insights/constants';
import { MODULE_SLUG_TAGMANAGER } from '@/js/modules/tagmanager/constants';
import { mockCreateComponent } from '@tests/js/mock-component-utils';
import {
	createTestRegistry,
	fireEvent,
	muteFetch,
	provideModules,
	provideSiteInfo,
	render,
	waitFor,
} from '@tests/js/test-utils';
import SettingsApp from './SettingsApp';

const coreUserTrackingSettingsEndpointRegExp = new RegExp(
	'^/google-site-kit/v1/core/user/data/tracking'
);
const coreUserTrackingResponse = { status: 200, body: { enabled: false } };

jest.mock( '@/js/components/email-reporting/UserSettingsSelectionPanel', () =>
	mockCreateComponent( 'UserSettingsSelectionPanel' )
);

jest.mock( '@/js/components/settings/SettingsModules', () =>
	mockCreateComponent( 'SettingsModules' )
);

describe( 'SettingsApp', () => {
	// Create hash history to interact with HashRouter using `history.push`
	const history = createHashHistory();
	function getTabID( path ) {
		return SettingsApp.basePathToTabIndex[ path ];
	}
	let registry;

	beforeEach( () => {
		global.location.hash = '';

		registry = createTestRegistry();
		registry
			.dispatch( CORE_USER )
			.receiveGetAuthentication( { needsReauthentication: false } );
		registry.dispatch( CORE_USER ).receiveGetCapabilities( {} );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( {} );
		registry.dispatch( CORE_USER ).receiveConnectURL( 'test-url' );
		registry
			.dispatch( CORE_SITE )
			.receiveGetAdminBarSettings( { enabled: true } );
		registry
			.dispatch( CORE_SITE )
			.receiveGetWPDashboardWidgetSettings( { enabled: true } );
		registry
			.dispatch( CORE_SITE )
			.receiveGetConsentModeSettings( { enabled: false } );
		registry.dispatch( CORE_SITE ).receiveGetConsentAPIInfo( {
			hasConsentAPI: false,
			wpConsentPlugin: {
				installed: false,
				activateURL:
					'http://example.com/wp-admin/plugins.php?action=activate&plugin=some-plugin',
				installURL:
					'http://example.com/wp-admin/update.php?action=install-plugin&plugin=some-plugin',
			},
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetAudienceSettings( {} );

		provideSiteInfo( registry, {
			proxySupportLinkURL: 'https://test.com',
		} );

		provideModules( registry, [
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: true,
				connected: true,
				SettingsEditComponent() {
					return <div data-testid="edit-component">edit</div>;
				},
			},
			{
				slug: MODULE_SLUG_TAGMANAGER,
				active: true,
				connected: true,
			},
			{
				slug: MODULE_SLUG_ADSENSE,
				active: true,
				connected: true,
			},
			{
				slug: MODULE_SLUG_PAGESPEED_INSIGHTS,
				active: true,
				connected: true,
			},
		] );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {} );
	} );

	it( 'should not move focus to the selected tab when it renders', async () => {
		history.push( '/connected-services' );

		muteFetch(
			new RegExp( '^/google-site-kit/v1/modules/search-console/data' )
		);
		muteFetch(
			new RegExp( '^/google-site-kit/v1/modules/analytics-4/data' )
		);

		registry.dispatch( CORE_USER ).receiveGetUserAudienceSettings( {
			configuredAudiences: null,
			isAudienceSegmentationWidgetHidden: false,
		} );

		const { getAllByRole, waitForRegistry } = render( <SettingsApp />, {
			history,
			registry,
			viewContext: VIEW_CONTEXT_SETTINGS,
		} );
		await waitForRegistry();

		const selectedTab =
			getAllByRole( 'tab' )[ getTabID( 'connected-services' ) ];

		expect( selectedTab ).toHaveAttribute( 'aria-selected', 'true' );
		expect( selectedTab ).not.toHaveFocus();
	} );

	it( 'should switch to "/connected-services" route when corresponding tab is clicked.', async () => {
		fetchMock.getOnce(
			coreUserTrackingSettingsEndpointRegExp,
			coreUserTrackingResponse
		);

		fetchMock.get(
			new RegExp(
				'^/google-site-kit/v1/modules/search-console/data/searchanalytics'
			),
			{
				status: 200,
				body: {},
			}
		);
		fetchMock.get(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/report'
			),
			{
				status: 200,
				body: {},
			}
		);

		registry.dispatch( CORE_USER ).receiveGetUserAudienceSettings( {
			configuredAudiences: null,
			isAudienceSegmentationWidgetHidden: false,
		} );

		history.push( '/admin-settings' );

		const { getAllByRole, waitForRegistry } = render( <SettingsApp />, {
			history,
			registry,
			viewContext: VIEW_CONTEXT_SETTINGS,
		} );
		await waitForRegistry();

		fireEvent.click(
			getAllByRole( 'tab' )[ getTabID( 'connected-services' ) ]
		);

		expect( global.location.hash ).toEqual( '#/connected-services' );
	} );

	it( 'should switch to "/connect-more-services" route when corresponding tab is clicked.', async () => {
		const { getAllByRole, waitForRegistry } = render( <SettingsApp />, {
			history,
			registry,
			viewContext: VIEW_CONTEXT_SETTINGS,
		} );

		fireEvent.click(
			getAllByRole( 'tab' )[ getTabID( 'connect-more-services' ) ]
		);

		await waitForRegistry();

		expect( global.location.hash ).toEqual( '#/connect-more-services' );
	} );

	it( 'should switch to "/admin-settings" route when corresponding tab is clicked.', async () => {
		fetchMock.getOnce(
			coreUserTrackingSettingsEndpointRegExp,
			coreUserTrackingResponse
		);
		fetchMock.postOnce(
			coreUserTrackingSettingsEndpointRegExp,
			coreUserTrackingResponse
		);

		muteFetch(
			new RegExp( '^/google-site-kit/v1/modules/search-console/data' )
		);
		muteFetch(
			new RegExp( '^/google-site-kit/v1/modules/analytics-4/data' )
		);

		registry.dispatch( CORE_USER ).receiveGetUserAudienceSettings( {
			configuredAudiences: null,
			isAudienceSegmentationWidgetHidden: false,
		} );

		await registry.dispatch( CORE_USER ).setTrackingEnabled( false );

		const { getAllByRole, waitForRegistry } = render( <SettingsApp />, {
			history,
			registry,
			viewContext: VIEW_CONTEXT_SETTINGS,
		} );

		await waitForRegistry();

		fireEvent.click(
			getAllByRole( 'tab' )[ getTabID( 'admin-settings' ) ]
		);

		expect( global.location.hash ).toEqual( '#/admin-settings' );
	} );

	it( 'should open email reporting panel from panel query arg and remove it from URL', async () => {
		history.push( '/connected-services' );
		global.history.replaceState(
			{},
			'',
			'/wp-admin/admin.php?page=googlesitekit-settings&panel=email-reporting#/connected-services'
		);

		fetchMock.get(
			new RegExp(
				'^/google-site-kit/v1/modules/search-console/data/searchanalytics'
			),
			{
				status: 200,
				body: {},
			}
		);
		fetchMock.get(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/report'
			),
			{
				status: 200,
				body: {},
			}
		);

		registry.dispatch( CORE_USER ).receiveGetUserAudienceSettings( {
			configuredAudiences: null,
			isAudienceSegmentationWidgetHidden: false,
		} );

		const { waitForRegistry } = render( <SettingsApp />, {
			history,
			registry,
			viewContext: VIEW_CONTEXT_SETTINGS,
		} );

		await waitForRegistry();
		await waitFor( () =>
			expect(
				registry
					.select( CORE_UI )
					.getValue( USER_SETTINGS_SELECTION_PANEL_OPENED_KEY )
			).toEqual( true )
		);

		expect( global.location.href ).not.toContain( 'panel=email-reporting' );
	} );
} );
