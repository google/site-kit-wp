/**
 * AdsModuleSetupCTABanner component tests.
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
 * Internal dependencies
 */
import { getItem } from '@/js/googlesitekit/api/cache';
import { VIEW_CONTEXT_MAIN_DASHBOARD } from '@/js/googlesitekit/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { CORE_NOTIFICATIONS } from '@/js/googlesitekit/notifications/datastore/constants';
import { withNotificationComponentProps } from '@/js/googlesitekit/notifications/util/component-props';
import { MODULE_SLUG_ADS } from '@/js/modules/ads/constants';
import {
	ADS_WOOCOMMERCE_REDIRECT_MODAL_CACHE_KEY,
	MODULES_ADS,
	PLUGINS,
} from '@/js/modules/ads/datastore/constants';
import { ADS_NOTIFICATIONS } from '@/js/modules/ads/notifications';
import { MINUTE_IN_SECONDS } from '@/js/util';
import { mockLocation } from '@tests/js/mock-browser-utils';
import { dismissPromptEndpoint } from '@tests/js/mock-dismiss-prompt-endpoints';
import {
	createTestRegistry,
	fireEvent,
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	render,
	waitFor,
} from '@tests/js/test-utils';
import AdsModuleSetupCTABanner from './AdsModuleSetupCTABanner';

const mockShowTooltip = jest.fn();
jest.mock( '../../../../components/AdminScreenTooltip', () => ( {
	__esModule: true,
	default: jest.fn(),
	useShowTooltip: jest.fn( () => mockShowTooltip ),
} ) );

const NOTIFICATION_ID = 'ads-setup-cta';

describe( 'AdsModuleSetupCTABanner', () => {
	let registry;

	const notification = ADS_NOTIFICATIONS[ NOTIFICATION_ID ];

	const AdsModuleSetupCTABannerComponent = withNotificationComponentProps(
		NOTIFICATION_ID
	)( AdsModuleSetupCTABanner );

	beforeEach( () => {
		registry = createTestRegistry();

		provideModules( registry, [
			{
				slug: MODULE_SLUG_ADS,
				active: false,
				connected: false,
			},
		] );
		provideUserAuthentication( registry );
		// Avoid invoking survey triggers for now.
		provideSiteInfo( registry, { usingProxy: false } );

		registry.dispatch( MODULES_ADS ).receiveModuleData( {
			plugins: {
				[ PLUGINS.GOOGLE_FOR_WOOCOMMERCE ]: {
					active: false,
					adsConnected: false,
				},
			},
		} );

		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( [] );
	} );

	describe( 'Primary CTA', () => {
		mockLocation();

		beforeEach( () => {
			provideUserCapabilities( registry );

			registry
				.dispatch( CORE_NOTIFICATIONS )
				.registerNotification( NOTIFICATION_ID, notification );

			registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

			registry
				.dispatch( CORE_USER )
				.finishResolution( 'getDismissedPrompts', [] );
		} );

		it( 'should trigger WooCommerce redirect modal when WooCommerce is active but Google For WooCommerce is not', async () => {
			provideSiteInfo( registry, {
				usingProxy: false,
				wooCommerceActive: true,
			} );
			registry.dispatch( MODULES_ADS ).receiveModuleData( {
				plugins: {
					[ PLUGINS.GOOGLE_FOR_WOOCOMMERCE ]: {
						active: false,
						adsConnected: false,
					},
				},
			} );

			fetchMock.postOnce( dismissPromptEndpoint, {
				body: {
					[ NOTIFICATION_ID ]: { expires: 0, count: 1 },
				},
			} );

			const { getByText, waitForRegistry } = render(
				<AdsModuleSetupCTABannerComponent />,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			const primaryCTA = getByText( 'Set up Ads' );
			fireEvent.click( primaryCTA );

			await waitForRegistry();

			expect(
				document.querySelector( '.mdc-dialog' )
			).toBeInTheDocument();
			// Dismissal should be triggered when the modal is opened.
			expect( fetchMock ).toHaveFetchedTimes( 1 );
		} );

		it( 'should trigger WooCommerce redirect modal when both WooCommerce and Google For WooCommerce are active but Ads account is not connected', async () => {
			provideSiteInfo( registry, {
				usingProxy: false,
				wooCommerceActive: true,
			} );
			registry.dispatch( MODULES_ADS ).receiveModuleData( {
				plugins: {
					[ PLUGINS.GOOGLE_FOR_WOOCOMMERCE ]: {
						active: true,
						adsConnected: false,
					},
				},
			} );

			fetchMock.postOnce( dismissPromptEndpoint, {
				body: {
					[ NOTIFICATION_ID ]: { expires: 0, count: 1 },
				},
			} );

			const { getByText, waitForRegistry } = render(
				<AdsModuleSetupCTABannerComponent />,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			const primaryCTA = getByText( 'Set up Ads' );
			fireEvent.click( primaryCTA );

			await waitForRegistry();

			expect(
				document.querySelector( '.mdc-dialog' )
			).toBeInTheDocument();

			// Dismissal should be triggered when the modal is opened.
			expect( fetchMock ).toHaveFetchedTimes( 1 );
		} );

		it( 'should dismiss the notification, suppress the modal and activate the Ads module when "Continue with Site Kit" is clicked in the modal', async () => {
			provideModuleRegistrations( registry );

			provideSiteInfo( registry, {
				usingProxy: false,
				wooCommerceActive: true,
			} );
			registry.dispatch( MODULES_ADS ).receiveModuleData( {
				plugins: {
					[ PLUGINS.GOOGLE_FOR_WOOCOMMERCE ]: {
						active: false,
						adsConnected: false,
					},
				},
			} );

			fetchMock.post( dismissPromptEndpoint, {
				body: {
					[ NOTIFICATION_ID ]: { expires: 0, count: 1 },
				},
			} );
			fetchMock.getOnce(
				RegExp( '^/google-site-kit/v1/core/user/data/authentication' ),
				{
					body: { needsReauthentication: false },
				}
			);
			fetchMock.postOnce(
				RegExp( 'google-site-kit/v1/core/modules/data/activation' ),
				{
					body: { success: true },
				}
			);

			const setCacheItemSpy = jest.spyOn(
				registry.dispatch( CORE_SITE ),
				'setCacheItem'
			);

			const { getByText, getByRole, waitForRegistry } = render(
				<AdsModuleSetupCTABannerComponent />,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click( getByText( 'Set up Ads' ) );

			await waitForRegistry();

			// Let the modal finish opening, as a user would. Its focus trap
			// activates at the end of the opening animation, and throws if the
			// buttons are already disabled by the click below.
			await waitFor( () => {
				const dialog = document.querySelector( '.mdc-dialog' );
				expect( dialog ).toBeInTheDocument();
				expect( dialog ).not.toHaveClass( 'mdc-dialog--opening' );
			} );

			fireEvent.click(
				getByRole( 'button', { name: /continue with site kit/i } )
			);

			await waitForRegistry();

			// The caller owns dismissing the notification, suppressing the
			// modal for subsequent CTA clicks, and activating the module.
			expect( fetchMock ).toHaveFetched( dismissPromptEndpoint );
			expect(
				( await getItem( ADS_WOOCOMMERCE_REDIRECT_MODAL_CACHE_KEY ) )
					.cacheHit
			).toBe( true );
			expect( setCacheItemSpy ).toHaveBeenCalledWith(
				ADS_WOOCOMMERCE_REDIRECT_MODAL_CACHE_KEY,
				true,
				{ ttl: 5 * MINUTE_IN_SECONDS }
			);
			expect(
				registry
					.select( CORE_MODULES )
					.isDoingSetModuleActivation( MODULE_SLUG_ADS )
			).toBe( true );
		} );

		it( 'should start Ads module activation when WooCommerce is not active', async () => {
			provideModuleRegistrations( registry );

			fetchMock.getOnce(
				RegExp( '^/google-site-kit/v1/core/user/data/authentication' ),
				{
					body: { needsReauthentication: false },
				}
			);
			fetchMock.postOnce(
				RegExp( 'google-site-kit/v1/core/modules/data/activation' ),
				{
					body: { success: true },
				}
			);
			fetchMock.postOnce( dismissPromptEndpoint, {
				body: {
					[ NOTIFICATION_ID ]: { expires: 0, count: 1 },
				},
			} );

			const { getByText, waitForRegistry } = render(
				<AdsModuleSetupCTABannerComponent />,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			const primaryCTA = getByText( 'Set up Ads' );
			fireEvent.click( primaryCTA );

			await waitForRegistry();

			expect(
				document.querySelector( '.mdc-dialog' )
			).not.toBeInTheDocument();

			expect(
				registry
					.select( CORE_MODULES )
					.isDoingSetModuleActivation( MODULE_SLUG_ADS )
			).toBe( true );

			// Dismissal should be triggered when the CTA is clicked.
			expect( fetchMock ).toHaveFetched( dismissPromptEndpoint );
		} );
	} );

	describe( 'Tertiary CTA', () => {
		beforeEach( () => {
			provideUserCapabilities( registry );

			registry
				.dispatch( CORE_NOTIFICATIONS )
				.registerNotification( NOTIFICATION_ID, notification );

			registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
			registry
				.dispatch( CORE_USER )
				.finishResolution( 'getDismissedPrompts', [] );
		} );

		it( 'should dismiss notification', async () => {
			fetchMock.postOnce( dismissPromptEndpoint, {
				body: {
					[ NOTIFICATION_ID ]: { expires: 0, count: 1 },
				},
			} );

			const { getByText, waitForRegistry } = render(
				<AdsModuleSetupCTABannerComponent />,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			const tertiaryCTA = getByText( 'Maybe later' );
			fireEvent.click( tertiaryCTA );

			await waitForRegistry();

			expect( mockShowTooltip ).toHaveBeenCalled();
			expect( fetchMock ).toHaveFetched( dismissPromptEndpoint );
		} );
	} );

	describe( 'checkRequirements', () => {
		it( 'is not active when Ads module is already connected', async () => {
			provideModules( registry, [
				{
					slug: MODULE_SLUG_ADS,
					active: true,
					connected: true,
				},
			] );

			const isActive = await notification.checkRequirements(
				registry,
				VIEW_CONTEXT_MAIN_DASHBOARD
			);

			expect( isActive ).toBe( false );
		} );

		it( 'is not active when Google for WooCommerce Ads account is linked', async () => {
			provideSiteInfo( registry, {
				usingProxy: false,
				wooCommerceActive: true,
			} );
			registry.dispatch( MODULES_ADS ).receiveModuleData( {
				plugins: {
					[ PLUGINS.GOOGLE_FOR_WOOCOMMERCE ]: {
						active: true,
						adsConnected: true,
					},
				},
			} );

			const isActive = await notification.checkRequirements(
				registry,
				VIEW_CONTEXT_MAIN_DASHBOARD
			);

			expect( isActive ).toBe( false );
		} );

		it( 'is active when Google for WooCommerce Ads account is not linked, notification was not dismissed and Ads is not active', async () => {
			const isActive = await notification.checkRequirements(
				registry,
				VIEW_CONTEXT_MAIN_DASHBOARD
			);

			expect( isActive ).toBe( true );
		} );
	} );
} );
