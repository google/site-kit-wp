/**
 * AdBlockingRecoverySetupCTAWidget - SetupMain component test.
 *
 * Site Kit by Google, Copyright 2023 Google LLC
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
import { VIEW_CONTEXT_AD_BLOCKING_RECOVERY } from '@/js/googlesitekit/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import {
	consumePendingSetup,
	setPendingSetup,
} from '@/js/googlesitekit/feature-discovery/pending-setup';
import { MODULE_SLUG_ADSENSE } from '@/js/modules/adsense/constants';
import { MODULES_ADSENSE } from '@/js/modules/adsense/datastore/constants';
import * as tracking from '@/js/util/tracking';
import { mockLocation } from '@tests/js/mock-browser-utils';
import { act, fireEvent, render, within } from '@tests/js/test-utils';
import {
	createTestRegistry,
	muteFetch,
	provideModules,
	provideSiteInfo,
} from '@tests/js/utils';
import SetupMain from './SetupMain';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'AdBlockingRecoverySetupCTAWidget - SetupMain', () => {
	mockLocation();

	let registry;
	let container;
	let getByRole;
	let queryByRole;

	beforeEach( () => {
		// The URL the hub opens the setup at, so that a pending setup record
		// for the feature returns the user there.
		global.location.href =
			'http://example.com/wp-admin/admin.php?page=googlesitekit-ad-blocking-recovery&featureDiscoverySetup=ad-blocking-recovery';

		mockTrackEvent.mockClear();
		registry = createTestRegistry();
		provideSiteInfo( registry );
		provideModules( registry, [
			{
				active: true,
				connected: true,
				slug: MODULE_SLUG_ADSENSE,
			},
		] );
		registry.dispatch( MODULES_ADSENSE ).setSettings( {
			adBlockingRecoverySetupStatus: '',
		} );

		const renderResult = render( <SetupMain />, {
			registry,
			viewContext: VIEW_CONTEXT_AD_BLOCKING_RECOVERY,
		} );

		container = renderResult.container;
		getByRole = renderResult.getByRole;
		queryByRole = renderResult.queryByRole;
	} );

	afterEach( async () => {
		await consumePendingSetup();
	} );

	describe( 'Place Tag step', () => {
		it( 'Should fire the event tracking when rendered', () => {
			expect( container ).toHaveTextContent(
				'Identify site visitors that have an ad blocker browser extension installed'
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'setup_place_tag'
			);
		} );

		it( 'should toggle error protection code checkbox when `Enable error protection code` is clicked', async () => {
			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'checkbox', {
						name: /enable error protection code/i,
					} )
				);
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'uncheck_box' // because it was checked by default
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'checkbox', {
						name: /enable error protection code/i,
					} )
				);
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'check_box'
			);
		} );

		it( 'should render the `Create message` step when `Enable message` button is clicked', async () => {
			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/sync-ad-blocking-recovery-tags'
				)
			);

			fetchMock.postOnce(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				),
				{ body: { success: true }, status: 200 }
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: /enable message/i } )
				);
			} );

			expect( container ).toHaveTextContent(
				'Create and publish an ad blocking recovery message in AdSense'
			);

			// Save updated Ad Blocking Recovery Settings.
			expect( JSON.parse( fetchMock.lastOptions().body ) ).toStrictEqual(
				{
					data: {
						adBlockingRecoverySetupStatus: 'tag-placed',
						useAdBlockingRecoveryErrorSnippet: true,
						useAdBlockingRecoverySnippet: true,
					},
				}
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'setup_enable_tag'
			);
		} );

		it( 'should return to the dashboard when the `Cancel` button is clicked after accessing from the dashboard', async () => {
			const dashboardURL = registry
				.select( CORE_SITE )
				.getAdminURL( 'googlesitekit-dashboard' );

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click( getByRole( 'button', { name: /cancel/i } ) );
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'cancel_setup',
				'on_place_tag_step'
			);

			expect( global.location.assign ).toHaveBeenCalled();
			expect( global.location.assign ).toHaveBeenCalledWith(
				dashboardURL
			);
		} );

		it( 'should return to the AdSense settings page when the `Cancel` button is clicked after accessing from AdSense settings', async () => {
			const originalReferrer = document.referrer;

			const settingsURL = registry
				.select( CORE_SITE )
				.getAdminURL( 'googlesitekit-settings' );

			// Mock the document.referrer to be the AdSense settings page.
			Object.defineProperty( document, 'referrer', {
				writable: true,
				value: settingsURL,
			} );

			const adSenseSettingsURL = registry
				.select( CORE_SITE )
				.getModuleSettingsURL( MODULE_SLUG_ADSENSE );
			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click( getByRole( 'button', { name: /cancel/i } ) );
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'cancel_setup',
				'on_place_tag_step'
			);

			expect( global.location.assign ).toHaveBeenCalled();
			expect( global.location.assign ).toHaveBeenCalledWith(
				adSenseSettingsURL
			);

			// Reset the document.referrer back to its original value.
			Object.defineProperty( document, 'referrer', {
				writable: true,
				value: originalReferrer,
			} );
		} );
	} );

	describe( 'Create Message step', () => {
		beforeEach( async () => {
			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/sync-ad-blocking-recovery-tags'
				)
			);

			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				)
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: /enable message/i } )
				);
			} );
		} );

		it( 'Should fire the event tracking when rendered', () => {
			expect( container ).toHaveTextContent(
				'Create and publish an ad blocking recovery message in AdSense'
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'setup_create_message'
			);
		} );

		it( 'should label the footer link `Cancel` before `Create message` is clicked', () => {
			expect(
				getByRole( 'button', { name: 'Cancel' } )
			).toBeInTheDocument();
			expect(
				queryByRole( 'button', { name: 'Exit setup' } )
			).not.toBeInTheDocument();
		} );

		it( 'should render the `Final (My message is ready)` step when `Create message` button is clicked', async () => {
			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: /create message/i } )
				);
			} );

			expect( container ).toHaveTextContent(
				'Ad blocking recovery only works if you’ve created and published your message in AdSense'
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'create_message',
				'primary_cta'
			);

			expect( container ).toHaveTextContent(
				'Ad blocking recovery only works if you’ve created and published your message in AdSense'
			);
		} );

		it( 'should return to the dashboard when the `Cancel` button is clicked after accessing from the dashboard', async () => {
			const dashboardURL = registry
				.select( CORE_SITE )
				.getAdminURL( 'googlesitekit-dashboard' );

			fetchMock.postOnce(
				/^\/google-site-kit\/v1\/modules\/adsense\/data\/settings/,
				{ body: { success: true }, status: 200 }
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click( getByRole( 'button', { name: /cancel/i } ) );
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'cancel_setup',
				'on_create_message_step'
			);

			// Rollback Ad Blocking Recovery Settings.
			expect( JSON.parse( fetchMock.lastOptions().body ) ).toStrictEqual(
				{
					data: {
						adBlockingRecoverySetupStatus: '',
						useAdBlockingRecoveryErrorSnippet: false,
						useAdBlockingRecoverySnippet: false,
					},
				}
			);

			expect( global.location.assign ).toHaveBeenCalled();
			expect( global.location.assign ).toHaveBeenCalledWith(
				dashboardURL
			);
		} );

		it( 'should return to the AdSense settings page when the `Cancel` button is clicked after accessing from AdSense settings', async () => {
			const originalReferrer = document.referrer;

			fetchMock.postOnce(
				/^\/google-site-kit\/v1\/modules\/adsense\/data\/settings/,
				{ body: { success: true }, status: 200 }
			);

			const settingsURL = registry
				.select( CORE_SITE )
				.getAdminURL( 'googlesitekit-settings' );

			// Mock the document.referrer to be the AdSense settings page.
			Object.defineProperty( document, 'referrer', {
				writable: true,
				value: settingsURL,
			} );

			const adSenseSettingsURL = registry
				.select( CORE_SITE )
				.getModuleSettingsURL( MODULE_SLUG_ADSENSE );
			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click( getByRole( 'button', { name: /cancel/i } ) );
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'cancel_setup',
				'on_create_message_step'
			);

			// Rollback Ad Blocking Recovery Settings.
			expect( JSON.parse( fetchMock.lastOptions().body ) ).toStrictEqual(
				{
					data: {
						adBlockingRecoverySetupStatus: '',
						useAdBlockingRecoveryErrorSnippet: false,
						useAdBlockingRecoverySnippet: false,
					},
				}
			);

			expect( global.location.assign ).toHaveBeenCalled();
			expect( global.location.assign ).toHaveBeenCalledWith(
				adSenseSettingsURL
			);

			// Reset the document.referrer back to its original value.
			Object.defineProperty( document, 'referrer', {
				writable: true,
				value: originalReferrer,
			} );
		} );
	} );

	describe( 'I published my message step', () => {
		beforeEach( async () => {
			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/sync-ad-blocking-recovery-tags'
				)
			);

			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				)
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: /enable message/i } )
				);
			} );
		} );

		it( 'should return to dashboard with success notice when `I published my message` link is clicked', async () => {
			const dashboardURL = registry
				.select( CORE_SITE )
				.getAdminURL( 'googlesitekit-dashboard' );

			const setupSuccessURL = addQueryArgs( dashboardURL, {
				notification: 'ad_blocking_recovery_setup_success',
			} );

			fetchMock.postOnce(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				),
				{ body: { success: true }, status: 200 }
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', {
						name: /I published my message/i,
					} )
				);
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'confirm_message_ready_secondary_cta'
			);

			// Save updated Ad Blocking Recovery Settings.
			expect( JSON.parse( fetchMock.lastOptions().body ) ).toStrictEqual(
				{
					data: {
						adBlockingRecoverySetupStatus: 'setup-confirmed',
					},
				}
			);

			expect( global.location.assign ).toHaveBeenCalled();
			expect( global.location.assign ).toHaveBeenCalledWith(
				setupSuccessURL
			);
		} );

		it( 'should return to the Feature Discovery Hub when `I published my message` is clicked and pending setup matches', async () => {
			await setPendingSetup(
				'ad-blocking-recovery',
				ALL_SERVICES_TAB_PATH
			);

			const pendingRegistry = createTestRegistry();
			provideSiteInfo( pendingRegistry );
			provideModules( pendingRegistry, [
				{
					active: true,
					connected: true,
					slug: MODULE_SLUG_ADSENSE,
				},
			] );
			pendingRegistry.dispatch( MODULES_ADSENSE ).setSettings( {
				adBlockingRecoverySetupStatus: '',
			} );

			const featuresURL = pendingRegistry
				.select( CORE_SITE )
				.getAdminURL( 'googlesitekit-features' );

			const { container: pendingContainer } = render( <SetupMain />, {
				registry: pendingRegistry,
				viewContext: VIEW_CONTEXT_AD_BLOCKING_RECOVERY,
			} );

			function getButtonFromPendingRender( name ) {
				return Array.from(
					pendingContainer.querySelectorAll( 'button' )
				).find( ( button ) => name.test( button.textContent ) );
			}

			await act( () => Promise.resolve() );

			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/sync-ad-blocking-recovery-tags'
				)
			);

			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				)
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getButtonFromPendingRender( /enable message/i )
				);
			} );

			fetchMock.postOnce(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				),
				{ body: { success: true }, status: 200 }
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getButtonFromPendingRender( /I published my message/i )
				);
			} );

			expect( global.location.assign ).toHaveBeenCalledWith(
				featuresURL
			);
		} );

		it( 'should fire the tracking event for `I published my message` when it is clicked', async () => {
			fetchMock.postOnce(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				),
				{ body: { success: true }, status: 200 }
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: /I published my message/i } )
				);
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'confirm_message_ready_secondary_cta'
			);
		} );
	} );

	describe( 'Final (My message is ready) step', () => {
		beforeEach( async () => {
			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/sync-ad-blocking-recovery-tags'
				)
			);

			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				)
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: /enable message/i } )
				);
			} );

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: /create message/i } )
				);
			} );
		} );

		it( 'Should fire the event tracking when rendered', () => {
			expect(
				getByRole( 'button', { name: /my message is ready/i } )
			).toBeInTheDocument();

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'setup_final_step'
			);
		} );

		it( 'should return to dashboard with success notice when `My message is ready` button is clicked', async () => {
			const dashboardURL = registry
				.select( CORE_SITE )
				.getAdminURL( 'googlesitekit-dashboard' );

			const setupSuccessURL = addQueryArgs( dashboardURL, {
				notification: 'ad_blocking_recovery_setup_success',
			} );

			fetchMock.postOnce(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				),
				{ body: { success: true }, status: 200 }
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: /my message is ready/i } )
				);
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'confirm_message_ready'
			);

			// Save updated Ad Blocking Recovery Settings.
			expect( JSON.parse( fetchMock.lastOptions().body ) ).toStrictEqual(
				{
					data: {
						adBlockingRecoverySetupStatus: 'setup-confirmed',
					},
				}
			);

			expect( global.location.assign ).toHaveBeenCalled();
			expect( global.location.assign ).toHaveBeenCalledWith(
				setupSuccessURL
			);
		} );

		it( 'should return to the Feature Discovery Hub when `My message is ready` is clicked and pending setup matches', async () => {
			await setPendingSetup(
				'ad-blocking-recovery',
				ALL_SERVICES_TAB_PATH
			);

			const pendingRegistry = createTestRegistry();
			provideSiteInfo( pendingRegistry );
			provideModules( pendingRegistry, [
				{
					active: true,
					connected: true,
					slug: MODULE_SLUG_ADSENSE,
				},
			] );
			pendingRegistry.dispatch( MODULES_ADSENSE ).setSettings( {
				adBlockingRecoverySetupStatus: '',
			} );

			const featuresURL = pendingRegistry
				.select( CORE_SITE )
				.getAdminURL( 'googlesitekit-features' );

			const { container: pendingContainer } = render( <SetupMain />, {
				registry: pendingRegistry,
				viewContext: VIEW_CONTEXT_AD_BLOCKING_RECOVERY,
			} );

			function getButtonFromPendingRender( name ) {
				return Array.from(
					pendingContainer.querySelectorAll( 'button' )
				).find( ( button ) => name.test( button.textContent ) );
			}

			await act( () => Promise.resolve() );

			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/sync-ad-blocking-recovery-tags'
				)
			);

			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				)
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getButtonFromPendingRender( /enable message/i )
				);
			} );

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getButtonFromPendingRender( /create message/i )
				);
			} );

			fetchMock.postOnce(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				),
				{ body: { success: true }, status: 200 }
			);

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getButtonFromPendingRender( /my message is ready/i )
				);
			} );

			expect( global.location.assign ).toHaveBeenCalledWith(
				featuresURL
			);
		} );

		it( 'should fire the tracking event for secondary `Create message` when it is clicked', async () => {
			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: /create message/i } )
				);
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'create_message',
				'secondary_cta'
			);
		} );

		it( 'should not render a `Cancel` link', () => {
			expect(
				queryByRole( 'button', { name: 'Cancel' } )
			).not.toBeInTheDocument();
		} );

		it( 'should return to AdSense settings page when `Exit setup` button is clicked', async () => {
			const adSenseSettingsURL = registry
				.select( CORE_SITE )
				.getModuleSettingsURL( MODULE_SLUG_ADSENSE );

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					getByRole( 'button', { name: 'Exit setup' } )
				);
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'cancel_setup',
				'on_final_step'
			);

			expect( global.location.assign ).toHaveBeenCalled();
			expect( global.location.assign ).toHaveBeenCalledWith(
				adSenseSettingsURL
			);
		} );
	} );

	describe( 'when a pending setup record exists but the URL does not mark the setup as launched from the hub', () => {
		it( 'should not return to the hub when `Cancel` is clicked on the Place Tag step', async () => {
			global.location.href =
				'http://example.com/wp-admin/admin.php?page=googlesitekit-ad-blocking-recovery';
			await setPendingSetup(
				'ad-blocking-recovery',
				ALL_SERVICES_TAB_PATH
			);

			const otherRegistry = createTestRegistry();
			provideSiteInfo( otherRegistry );
			provideModules( otherRegistry, [
				{
					active: true,
					connected: true,
					slug: MODULE_SLUG_ADSENSE,
				},
			] );
			otherRegistry.dispatch( MODULES_ADSENSE ).setSettings( {
				adBlockingRecoverySetupStatus: '',
			} );

			const { container: otherContainer } = render( <SetupMain />, {
				registry: otherRegistry,
				viewContext: VIEW_CONTEXT_AD_BLOCKING_RECOVERY,
			} );

			// Let the pending setup lookup, which runs on mount, settle.
			// eslint-disable-next-line require-await
			await act( async () => {
				await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
			} );

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					within( otherContainer ).getByRole( 'button', {
						name: 'Cancel',
					} )
				);
			} );

			expect( global.location.assign ).toHaveBeenCalled();
			expect( global.location.assign ).not.toHaveBeenCalledWith(
				otherRegistry
					.select( CORE_SITE )
					.getAdminURL( 'googlesitekit-features' )
			);
		} );
	} );

	describe( 'when the setup was started from the hub', () => {
		let hubRegistry;
		let hubQueries;

		beforeEach( async () => {
			await setPendingSetup(
				'ad-blocking-recovery',
				ALL_SERVICES_TAB_PATH
			);

			hubRegistry = createTestRegistry();
			provideSiteInfo( hubRegistry );
			provideModules( hubRegistry, [
				{
					active: true,
					connected: true,
					slug: MODULE_SLUG_ADSENSE,
				},
			] );
			hubRegistry.dispatch( MODULES_ADSENSE ).setSettings( {
				adBlockingRecoverySetupStatus: '',
			} );

			const { container: hubContainer } = render( <SetupMain />, {
				registry: hubRegistry,
				viewContext: VIEW_CONTEXT_AD_BLOCKING_RECOVERY,
			} );

			hubQueries = within( hubContainer );

			// Let the pending setup lookup, which runs on mount, settle.
			// eslint-disable-next-line require-await
			await act( async () => {
				await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
			} );

			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/sync-ad-blocking-recovery-tags'
				)
			);
		} );

		function getFeaturesURL() {
			return hubRegistry
				.select( CORE_SITE )
				.getAdminURL( 'googlesitekit-features' );
		}

		async function clickButton( name ) {
			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click( hubQueries.getByRole( 'button', { name } ) );
			} );
		}

		it( 'should return to the hub when `Cancel` is clicked on the Place Tag step', async () => {
			await clickButton( 'Cancel' );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'cancel_setup',
				'on_place_tag_step'
			);

			expect( global.location.assign ).toHaveBeenCalledWith(
				getFeaturesURL()
			);
		} );

		it( 'should return to the hub when `Cancel` is clicked on the Create Message step', async () => {
			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				)
			);

			await clickButton( /enable message/i );

			fetchMock.postOnce(
				/^\/google-site-kit\/v1\/modules\/adsense\/data\/settings/,
				{ body: { success: true }, status: 200 }
			);

			await clickButton( 'Cancel' );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'cancel_setup',
				'on_create_message_step'
			);

			// Rollback Ad Blocking Recovery Settings.
			expect( JSON.parse( fetchMock.lastOptions().body ) ).toStrictEqual(
				{
					data: {
						adBlockingRecoverySetupStatus: '',
						useAdBlockingRecoveryErrorSnippet: false,
						useAdBlockingRecoverySnippet: false,
					},
				}
			);

			expect( global.location.assign ).toHaveBeenCalledWith(
				getFeaturesURL()
			);
		} );

		it( 'should return to the hub when `Exit setup` is clicked after `Create message` is clicked', async () => {
			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/adsense/data/settings'
				)
			);

			await clickButton( /enable message/i );
			await clickButton( /create message/i );
			await clickButton( 'Exit setup' );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'adBlockingRecovery_adsense-abr',
				'cancel_setup',
				'on_final_step'
			);

			expect( global.location.assign ).toHaveBeenCalledWith(
				getFeaturesURL()
			);
		} );
	} );
} );
