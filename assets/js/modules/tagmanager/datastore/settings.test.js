/**
 * `modules/tagmanager` data store: settings tests.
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
import fetchMock from 'fetch-mock';

/**
 * Internal dependencies
 */
import { setUsingCache } from 'googlesitekit-api';
import { createCacheKey } from '@/js/googlesitekit/api';
import { getItem, setItem } from '@/js/googlesitekit/api/cache';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import {
	AMP_MODE_PRIMARY,
	AMP_MODE_SECONDARY,
	CORE_SITE,
} from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import defaultModules from '@/js/googlesitekit/modules/datastore/__fixtures__';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { GTG_SETUP_CTA_BANNER_NOTIFICATION } from '@/js/googlesitekit/notifications/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { MODULE_SLUG_TAGMANAGER } from '@/js/modules/tagmanager/constants';
import { getNormalizedContainerName } from '@/js/modules/tagmanager/util';
import {
	createTestRegistry,
	muteFetch,
	provideModules,
	provideNotifications,
	provideUserAuthentication,
	subscribeUntil,
	untilResolved,
} from '@tests/js/utils';
import {
	accountBuilder,
	buildAccountWithContainers,
	containerBuilder,
} from './__factories__';
import { createBuildAndReceivers } from './__factories__/utils';
import * as fixtures from './__fixtures__';
import {
	ACCOUNT_CREATE,
	CONTAINER_CREATE,
	CONTEXT_AMP,
	CONTEXT_WEB,
	FORM_SETUP,
	MODULES_TAGMANAGER,
} from './constants';
import {
	INVARIANT_INVALID_ACCOUNT_ID,
	INVARIANT_INVALID_AMP_CONTAINER_SELECTION,
	INVARIANT_INVALID_AMP_INTERNAL_CONTAINER_ID,
	INVARIANT_INVALID_CONTAINER_NAME,
	INVARIANT_INVALID_CONTAINER_SELECTION,
	INVARIANT_INVALID_INTERNAL_CONTAINER_ID,
} from './settings';

describe( 'modules/tagmanager settings', () => {
	let registry;

	const defaultSettings = {
		accountID: '',
		ampContainerID: '',
		containerID: '',
		internalAMPContainerID: '',
		internalContainerID: '',
		useSnippet: true,
	};

	const validSettings = {
		accountID: '100',
		containerID: 'GTM-WEB1234',
		internalContainerID: '300',
		useSnippet: true,
	};

	const validSettingsAMP = {
		accountID: '100',
		ampContainerID: 'GTM-AMP1234',
		internalAMPContainerID: '399',
		useSnippet: true,
	};

	const WPError = {
		code: 'internal_error',
		message: 'Something wrong happened.',
		data: { status: 500 },
	};

	beforeAll( () => {
		setUsingCache( false );
	} );

	beforeEach( () => {
		registry = createTestRegistry();
		// TODO: the analytics module should not be connected by default in the module fixtures assets/js/googlesitekit/modules/datastore/fixtures.json
		provideModules( registry, [
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: false,
			},
		] );
		registry.dispatch( CORE_SITE ).receiveSiteInfo( {} );
	} );

	afterAll( () => {
		setUsingCache( true );
	} );

	function setPrimaryAMP() {
		registry
			.dispatch( CORE_SITE )
			.receiveSiteInfo( { ampMode: AMP_MODE_PRIMARY } );
	}
	function setSecondaryAMP() {
		registry
			.dispatch( CORE_SITE )
			.receiveSiteInfo( { ampMode: AMP_MODE_SECONDARY } );
	}

	describe( 'actions', () => {
		beforeEach( () => {
			// Receive empty settings to prevent unexpected fetch by resolver.
			registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {} );
		} );

		describe( 'submitChanges', () => {
			const settingsEndpoint = new RegExp(
				'^/google-site-kit/v1/modules/tagmanager/data/settings'
			);
			const gtgSettingsEndpoint = new RegExp(
				'^/google-site-kit/v1/core/site/data/gtg-settings'
			);
			const dismissItemEndpoint = new RegExp(
				'^/google-site-kit/v1/core/user/data/dismiss-item'
			);

			const errorResponse = {
				code: 'internal_error',
				message: 'Something wrong happened.',
				data: { status: 500 },
			};

			describe( 'with no AMP', () => {
				it( 'dispatches createContainer if the "set up a new container" option is chosen', async () => {
					registry.dispatch( MODULES_TAGMANAGER ).setSettings( {
						...validSettings,
						accountID: '12345',
						containerID: CONTAINER_CREATE,
					} );

					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						containerName: 'Sitekit',
					} );

					const createdContainer = {
						...fixtures.createContainer,
					};

					fetchMock.postOnce(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/create-container'
						),
						{ body: createdContainer, status: 200 }
					);
					fetchMock.postOnce(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/settings'
						),
						( url, opts ) => {
							const { data } = JSON.parse( opts.body );
							// Return the same settings passed to the API.
							return { body: data, status: 200 };
						}
					);

					const result = await registry
						.dispatch( MODULES_TAGMANAGER )
						.submitChanges();

					expect( fetchMock ).toHaveFetched(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/create-container'
						),
						{
							body: {
								data: {
									accountID: '12345',
									usageContext: CONTEXT_WEB,
									name: 'Sitekit',
								},
							},
						}
					);

					expect( result.error ).toBeFalsy();
					expect(
						registry.select( MODULES_TAGMANAGER ).getContainerID()
						// eslint-disable-next-line sitekit/acronym-case
					).toBe( createdContainer.publicId );
					expect(
						registry
							.select( MODULES_TAGMANAGER )
							.getInternalContainerID()
						// eslint-disable-next-line sitekit/acronym-case
					).toBe( createdContainer.containerId );
				} );

				it( 'handles an error if set while creating a container', async () => {
					registry.dispatch( MODULES_TAGMANAGER ).setSettings( {
						...validSettings,
						accountID: '12345',
						containerID: CONTAINER_CREATE,
					} );

					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						containerName: 'Sitekit',
					} );

					fetchMock.postOnce(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/create-container'
						),
						{ body: WPError, status: 500 }
					);

					await registry
						.dispatch( MODULES_TAGMANAGER )
						.submitChanges();

					expect( fetchMock ).toHaveFetched(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/create-container'
						),
						{
							body: {
								data: {
									accountID: '12345',
									usageContext: CONTEXT_WEB,
									name: 'Sitekit',
								},
							},
						}
					);

					expect(
						registry.select( MODULES_TAGMANAGER ).getContainerID()
					).toBe( CONTAINER_CREATE );
					expect(
						registry
							.select( MODULES_TAGMANAGER )
							.getErrorForAction( 'submitChanges' )
					).toEqual( WPError );
					expect( console ).toHaveErrored();
				} );

				it( 'dispatches saveSettings', async () => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setSettings( validSettings );

					fetchMock.postOnce(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/settings'
						),
						{ body: validSettings, status: 200 }
					);

					await registry
						.dispatch( MODULES_TAGMANAGER )
						.submitChanges();

					expect( fetchMock ).toHaveFetched(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/settings'
						),
						{
							body: { data: validSettings },
						}
					);

					expect(
						registry
							.select( MODULES_TAGMANAGER )
							.haveSettingsChanged()
					).toBe( false );
				} );

				it( 'returns an error if saveSettings fails', async () => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setSettings( validSettings );

					fetchMock.postOnce(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/settings'
						),
						{ body: WPError, status: 500 }
					);

					const result = await registry
						.dispatch( MODULES_TAGMANAGER )
						.submitChanges();

					expect( fetchMock ).toHaveFetched(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/settings'
						),
						{
							body: { data: validSettings },
						}
					);
					expect( result.error ).toEqual( WPError );
					expect( console ).toHaveErrored();
				} );

				it( 'invalidates module cache on success', async () => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setSettings( validSettings );

					muteFetch(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/settings'
						)
					);
					const cacheKey = createCacheKey(
						'modules',
						MODULE_SLUG_TAGMANAGER,
						'arbitrary-datapoint'
					);
					expect( await setItem( cacheKey, 'test-value' ) ).toBe(
						true
					);
					expect(
						( await getItem( cacheKey ) ).value
					).not.toBeFalsy();

					await registry
						.dispatch( MODULES_TAGMANAGER )
						.submitChanges();

					expect( ( await getItem( cacheKey ) ).value ).toBeFalsy();
				} );

				it( 'should reset the Ads connection status when Tag Manager settings have successfully saved', async () => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setSettings( validSettings );

					fetchMock.postOnce(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/settings'
						),
						{ body: validSettings, status: 200 }
					);

					registry
						.dispatch( CORE_SITE )
						.receiveGetAdsMeasurementStatus(
							{ connected: true },
							{ useCache: false }
						);

					expect(
						registry.select( CORE_SITE ).isAdsConnectedUncached()
					).toBe( true );

					await registry
						.dispatch( MODULES_TAGMANAGER )
						.submitChanges();

					// The refetch itself is covered in the test for `resetAdsConnected()`.
					muteFetch(
						new RegExp(
							'^/google-site-kit/v1/core/site/data/ads-measurement-status'
						)
					);

					expect(
						registry.select( CORE_SITE ).isAdsConnectedUncached()
					).toBeUndefined();

					await untilResolved(
						registry,
						CORE_SITE
					).isAdsConnectedUncached();
				} );
			} );

			describe( 'with primary AMP', () => {
				beforeEach( () => setPrimaryAMP() );

				it( 'dispatches createContainer if the "set up a new container" option is chosen', async () => {
					registry.dispatch( MODULES_TAGMANAGER ).setSettings( {
						...validSettings,
						accountID: '12345',
						ampContainerID: CONTAINER_CREATE,
					} );

					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						ampContainerName: 'Sitekit AMP',
					} );

					const createdAMPContainer = containerBuilder( {
						// eslint-disable-next-line sitekit/acronym-case
						accountId: '12345',
						usageContext: [ CONTEXT_AMP ],
					} );

					fetchMock.postOnce(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/create-container'
						),
						{ body: createdAMPContainer, status: 200 }
					);

					fetchMock.postOnce(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/settings'
						),
						( url, opts ) => {
							const { data } = JSON.parse( opts.body );
							// Return the same settings passed to the API.
							return { body: data, status: 200 };
						}
					);

					await registry
						.dispatch( MODULES_TAGMANAGER )
						.submitChanges();

					expect( fetchMock ).toHaveFetched(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/create-container'
						),
						{
							body: {
								data: {
									accountID: '12345',
									usageContext: CONTEXT_AMP,
									name: 'Sitekit AMP',
								},
							},
						}
					);

					expect(
						registry
							.select( MODULES_TAGMANAGER )
							.getAMPContainerID()
						// eslint-disable-next-line sitekit/acronym-case
					).toBe( createdAMPContainer.publicId );
				} );
			} );

			describe( 'with secondary AMP', () => {
				beforeEach( () => setSecondaryAMP() );

				it( 'dispatches createContainer for both web and AMP containers when selected', async () => {
					registry.dispatch( MODULES_TAGMANAGER ).setSettings( {
						...validSettings,
						containerID: CONTAINER_CREATE,
						ampContainerID: CONTAINER_CREATE,
					} );

					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						containerName: 'Sitekit',
						ampContainerName: 'Sitekit AMP',
					} );

					const account = accountBuilder();
					const createdWebContainer = containerBuilder( {
						// eslint-disable-next-line sitekit/acronym-case
						accountId: account.accountId,
						usageContext: [ CONTEXT_WEB ],
					} );
					const createdAMPContainer = containerBuilder( {
						// eslint-disable-next-line sitekit/acronym-case
						accountId: account.accountId,
						usageContext: [ CONTEXT_AMP ],
					} );

					fetchMock.postOnce(
						{
							url: new RegExp(
								'^/google-site-kit/v1/modules/tagmanager/data/create-container'
							),
							body: { data: { usageContext: CONTEXT_WEB } },
						},
						{ body: createdWebContainer, status: 200 },
						{ matchPartialBody: true }
					);
					fetchMock.postOnce(
						{
							url: new RegExp(
								'^/google-site-kit/v1/modules/tagmanager/data/create-container'
							),
							body: { data: { usageContext: CONTEXT_AMP } },
						},
						{ body: createdAMPContainer, status: 200 },
						{ matchPartialBody: true }
					);
					fetchMock.postOnce(
						new RegExp(
							'^/google-site-kit/v1/modules/tagmanager/data/settings'
						),
						( url, opts ) => {
							const { data } = JSON.parse( opts.body );
							// Return the same settings passed to the API.
							return { body: data, status: 200 };
						}
					);

					const { error } = await registry
						.dispatch( MODULES_TAGMANAGER )
						.submitChanges();

					expect( error ).toBe( undefined );
					expect(
						registry.select( MODULES_TAGMANAGER ).getContainerID()
						// eslint-disable-next-line sitekit/acronym-case
					).toBe( createdWebContainer.publicId );
					expect(
						registry
							.select( MODULES_TAGMANAGER )
							.getAMPContainerID()
						// eslint-disable-next-line sitekit/acronym-case
					).toBe( createdAMPContainer.publicId );
				} );
			} );

			it( 'should send a POST request to the GTG settings endpoint when the toggle state is changed', async () => {
				provideUserAuthentication( registry );

				registry
					.dispatch( CORE_SITE )
					.receiveGetGoogleTagGatewaySettings( {
						isEnabled: false,
						isGTGHealthy: true,
						isScriptAccessEnabled: true,
					} );

				registry
					.dispatch( CORE_USER )
					.receiveGetDismissedItems( [
						GTG_SETUP_CTA_BANNER_NOTIFICATION,
					] );

				provideNotifications( registry );

				fetchMock.postOnce( settingsEndpoint, ( url, opts ) => ( {
					body: JSON.parse( opts.body )?.data,
					status: 200,
				} ) );

				fetchMock.postOnce( gtgSettingsEndpoint, ( url, opts ) => {
					const {
						data: {
							settings: { isEnabled },
						},
					} = JSON.parse( opts.body );

					return {
						body: {
							isEnabled, // Return the `isEnabled` value passed to the API.
							isGTGHealthy: true,
							isScriptAccessEnabled: true,
						},
						status: 200,
					};
				} );

				registry
					.dispatch( CORE_SITE )
					.setGoogleTagGatewayEnabled( true );
				await registry.dispatch( MODULES_TAGMANAGER ).submitChanges();

				expect( fetchMock ).toHaveFetched( gtgSettingsEndpoint, {
					body: {
						data: {
							settings: { isEnabled: true },
						},
					},
				} );
			} );

			it( 'should handle an error when sending a POST request to the GTG settings endpoint', async () => {
				registry
					.dispatch( CORE_SITE )
					.receiveGetGoogleTagGatewaySettings( {
						isEnabled: false,
						isGTGHealthy: true,
						isScriptAccessEnabled: true,
					} );

				fetchMock.postOnce( settingsEndpoint, ( url, opts ) => ( {
					body: JSON.parse( opts.body ).data,
					status: 200,
				} ) );

				fetchMock.postOnce( gtgSettingsEndpoint, {
					body: errorResponse,
					status: 500,
				} );

				registry
					.dispatch( CORE_SITE )
					.setGoogleTagGatewayEnabled( true );
				const { error: submitChangesError } = await registry
					.dispatch( MODULES_TAGMANAGER )
					.submitChanges();

				expect( submitChangesError ).toEqual( errorResponse );

				expect( console ).toHaveErrored();
			} );

			it( 'should not send a POST request to the GTG settings endpoint when the toggle state is not changed', async () => {
				registry
					.dispatch( CORE_SITE )
					.receiveGetGoogleTagGatewaySettings( {
						isEnabled: false,
						isGTGHealthy: true,
						isScriptAccessEnabled: true,
					} );

				fetchMock.postOnce( settingsEndpoint, ( url, opts ) => ( {
					body: JSON.parse( opts.body )?.data,
					status: 200,
				} ) );

				await registry.dispatch( MODULES_TAGMANAGER ).submitChanges();

				expect( fetchMock ).not.toHaveFetched( gtgSettingsEndpoint );
			} );

			it( 'should dismiss the GTG setup CTA banner when the GTG `isEnabled` setting is changed to `true`', async () => {
				provideUserAuthentication( registry );
				provideNotifications( registry );

				registry
					.dispatch( CORE_SITE )
					.receiveGetGoogleTagGatewaySettings( {
						isEnabled: false,
						isGTGHealthy: true,
						isScriptAccessEnabled: true,
					} );

				registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

				fetchMock.postOnce( settingsEndpoint, ( url, opts ) => ( {
					body: JSON.parse( opts.body ).data,
					status: 200,
				} ) );

				fetchMock.postOnce( gtgSettingsEndpoint, ( url, opts ) => {
					const {
						data: {
							settings: { isEnabled },
						},
					} = JSON.parse( opts.body );

					return {
						body: {
							isEnabled, // Return the `isEnabled` value passed to the API.
							isGTGHealthy: true,
							isScriptAccessEnabled: true,
						},
						status: 200,
					};
				} );

				fetchMock.postOnce( dismissItemEndpoint, {
					body: [ GTG_SETUP_CTA_BANNER_NOTIFICATION ],
					status: 200,
				} );

				registry
					.dispatch( CORE_SITE )
					.setGoogleTagGatewayEnabled( true );
				await registry.dispatch( MODULES_TAGMANAGER ).submitChanges();

				expect( fetchMock ).toHaveFetched( dismissItemEndpoint, {
					body: {
						data: {
							slug: GTG_SETUP_CTA_BANNER_NOTIFICATION,
							expiration: 0,
						},
					},
				} );
			} );

			it( 'should handle an error when dismissing the GTG setup CTA banner', async () => {
				provideUserAuthentication( registry );
				provideNotifications( registry );

				registry
					.dispatch( CORE_SITE )
					.receiveGetGoogleTagGatewaySettings( {
						isEnabled: false,
						isGTGHealthy: true,
						isScriptAccessEnabled: true,
					} );

				registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

				fetchMock.postOnce( settingsEndpoint, ( url, opts ) => ( {
					body: JSON.parse( opts.body ).data,
					status: 200,
				} ) );

				fetchMock.postOnce( gtgSettingsEndpoint, ( url, opts ) => {
					const {
						data: {
							settings: { isEnabled },
						},
					} = JSON.parse( opts.body );

					return {
						body: {
							isEnabled, // Return the `isEnabled` value passed to the API.
							isGTGHealthy: true,
							isScriptAccessEnabled: true,
						},
						status: 200,
					};
				} );

				fetchMock.postOnce( dismissItemEndpoint, {
					body: errorResponse,
					status: 500,
				} );

				registry
					.dispatch( CORE_SITE )
					.setGoogleTagGatewayEnabled( true );
				const { error: submitChangesError } = await registry
					.dispatch( MODULES_TAGMANAGER )
					.submitChanges();

				expect( submitChangesError ).toEqual( errorResponse );
				expect( console ).toHaveErrored();
			} );

			it( 'should not dismiss the GTG setup CTA banner when the GTG `isEnabled` setting is changed to `false`', async () => {
				provideNotifications( registry );

				registry
					.dispatch( CORE_SITE )
					.receiveGetGoogleTagGatewaySettings( {
						isEnabled: true,
						isGTGHealthy: true,
						isScriptAccessEnabled: true,
					} );

				registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

				fetchMock.postOnce( settingsEndpoint, ( url, opts ) => ( {
					body: JSON.parse( opts.body ).data,
					status: 200,
				} ) );

				fetchMock.postOnce( gtgSettingsEndpoint, ( url, opts ) => {
					const {
						data: {
							settings: { isEnabled },
						},
					} = JSON.parse( opts.body );

					return {
						body: {
							isEnabled, // Return the `isEnabled` value passed to the API.
							isGTGHealthy: true,
							isScriptAccessEnabled: true,
						},
						status: 200,
					};
				} );

				registry
					.dispatch( CORE_SITE )
					.setGoogleTagGatewayEnabled( false );
				await registry.dispatch( MODULES_TAGMANAGER ).submitChanges();

				expect( fetchMock ).not.toHaveFetched( dismissItemEndpoint );
				expect( fetchMock ).toHaveFetchedTimes( 2 );
			} );
		} );

		describe( 'rollbackChanges', () => {
			it( 'should revert to the original settings', () => {
				const tagManagerSettings = {
					ownerID: 0,
					accountID: '12345',
					ampContainerID: 'GTM-ABC123',
					containerID: 'GTM-DEF567',
					internalContainerID: '23456',
					internalAMPContainerID: '34567',
					useSnippet: true,
				};

				const googleTagGatewaySettings = {
					isEnabled: false,
					isGTGHealthy: true,
					isScriptAccessEnabled: true,
				};

				registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
					...tagManagerSettings,
				} );
				registry.dispatch( MODULES_TAGMANAGER ).setAccountID( '54321' );

				registry
					.dispatch( CORE_SITE )
					.receiveGetGoogleTagGatewaySettings( {
						...googleTagGatewaySettings,
					} );

				registry
					.dispatch( CORE_SITE )
					.setGoogleTagGatewayEnabled( true );

				registry.dispatch( MODULES_TAGMANAGER ).rollbackChanges();

				expect(
					registry.select( MODULES_TAGMANAGER ).getSettings()
				).toEqual( tagManagerSettings );

				expect(
					registry.select( CORE_SITE ).getGoogleTagGatewaySettings()
				).toEqual( googleTagGatewaySettings );
			} );
		} );
	} );

	describe( 'selectors', () => {
		describe( 'areSettingsEditDependenciesLoaded', () => {
			it( 'should return false if getAccounts selector has not resolved', () => {
				registry
					.dispatch( MODULES_TAGMANAGER )
					.startResolution( 'getAccounts', [] );

				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.areSettingsEditDependenciesLoaded()
				).toBe( false );
			} );

			it( 'should return true if getAccounts selector has resolved', () => {
				registry
					.dispatch( MODULES_TAGMANAGER )
					.finishResolution( 'getAccounts', [] );

				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.areSettingsEditDependenciesLoaded()
				).toBe( true );
			} );
		} );

		describe( 'isDoingSubmitChanges', () => {
			it( 'returns true while submitting changes', async () => {
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetSettings( validSettings );

				expect(
					registry.select( MODULES_TAGMANAGER ).haveSettingsChanged()
				).toBe( false );
				expect(
					registry.select( MODULES_TAGMANAGER ).isDoingSubmitChanges()
				).toBe( false );

				const promise = registry
					.dispatch( MODULES_TAGMANAGER )
					.submitChanges();

				expect(
					registry.select( MODULES_TAGMANAGER ).isDoingSubmitChanges()
				).toBe( true );

				await promise;

				expect(
					registry.select( MODULES_TAGMANAGER ).isDoingSubmitChanges()
				).toBe( false );
			} );
		} );

		describe( 'canSubmitChanges', () => {
			beforeEach( () => {
				// Preload default settings to prevent the resolver from making unexpected requests
				// as this is covered in settings store tests.
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetSettings( defaultSettings );
			} );

			describe( 'with no AMP', () => {
				beforeEach( () => {
					const { accountID, internalContainerID } = validSettings;
					registry
						.dispatch( CORE_SITE )
						.receiveSiteInfo( { ampMode: false } );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setSettings( validSettings );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetExistingTag( null );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion(
							fixtures.liveContainerVersion,
							{ accountID, internalContainerID }
						);
					registry
						.dispatch( CORE_MODULES )
						.receiveGetModules( defaultModules );
				} );

				it( 'requires a valid accountID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry.dispatch( MODULES_TAGMANAGER ).setAccountID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_ACCOUNT_ID );
				} );

				it( 'requires a valid containerID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setContainerID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_CONTAINER_SELECTION );
				} );

				it( 'requires a valid internal container ID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalContainerID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_INTERNAL_CONTAINER_ID );
				} );

				it( 'should throw if a new container name is invalid', () => {
					const { account, containers } = buildAccountWithContainers(
						{
							container: { usageContext: [ CONTEXT_WEB ] },
							count: 2,
						}
					);
					const accountID = account.accountId; // eslint-disable-line sitekit/acronym-case

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( accountID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetContainers( containers, { accountID } );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setContainerID( CONTAINER_CREATE );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalContainerID( '' );
					registry
						.dispatch( CORE_FORMS )
						.setValues( FORM_SETUP, { containerName: '     ' } );

					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_CONTAINER_NAME );
				} );

				it( 'should require a unique container name when creating a new web container', () => {
					const { account, containers } = buildAccountWithContainers(
						{
							container: { usageContext: [ CONTEXT_WEB ] },
							count: 2,
						}
					);
					const accountID = account.accountId; // eslint-disable-line sitekit/acronym-case

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( accountID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetContainers( containers, { accountID } );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setContainerID( CONTAINER_CREATE );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalContainerID( '' );
					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						containerName: containers[ 0 ].name,
					} );

					const normalizedContainerName = getNormalizedContainerName(
						containers[ 0 ].name
					);
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow(
						`a container with "${ normalizedContainerName }" name already exists`
					);

					registry
						.dispatch( CORE_FORMS )
						.setValues( FORM_SETUP, { containerName: 'SiteKit' } );
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );
				} );

				it( 'does not support creating an account', () => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( ACCOUNT_CREATE );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
				} );
			} );

			describe( 'with primary AMP', () => {
				beforeEach( () => {
					setPrimaryAMP();
					const {
						accountID,
						internalAMPContainerID: internalContainerID,
					} = validSettingsAMP;
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setSettings( validSettingsAMP );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetExistingTag( null );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion(
							fixtures.liveContainerVersion,
							{ accountID, internalContainerID }
						);
					registry
						.dispatch( CORE_MODULES )
						.receiveGetModules( defaultModules );
				} );

				it( 'requires a valid accountID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry.dispatch( MODULES_TAGMANAGER ).setAccountID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_ACCOUNT_ID );
				} );

				it( 'requires a valid AMP containerID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					// Invalid web container ID is allowed (although technically not possible).
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setContainerID( '0' );
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAMPContainerID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_AMP_CONTAINER_SELECTION );
				} );

				it( 'requires a valid internal AMP container ID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					// Invalid internal web container ID is allowed (although technically not possible).
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalContainerID( '0' );
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalAMPContainerID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_AMP_INTERNAL_CONTAINER_ID );
				} );

				it( 'should throw if a new container name is invalid', () => {
					const { buildAndReceiveWebAndAMP } =
						createBuildAndReceivers( registry );
					const { accountID } = buildAndReceiveWebAndAMP( {
						webPropertyID: 'UA-12345-1',
						ampPropertyID: 'UA-12345-1',
					} );

					const { containers } = buildAccountWithContainers( {
						account: { accountId: accountID }, // eslint-disable-line sitekit/acronym-case
						container: { usageContext: [ CONTEXT_AMP ] },
						count: 2,
					} );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( accountID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetContainers( containers, { accountID } );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAMPContainerID( CONTAINER_CREATE );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalAMPContainerID( '' );
					registry
						.dispatch( CORE_FORMS )
						.setValues( FORM_SETUP, { ampContainerName: '___' } );

					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_CONTAINER_NAME );
				} );

				it( 'supports creating an AMP container', () => {
					const { buildAndReceiveWebAndAMP } =
						createBuildAndReceivers( registry );
					const { accountID } = buildAndReceiveWebAndAMP( {
						webPropertyID: 'UA-12345-1',
						ampPropertyID: 'UA-12345-1',
					} );

					const { containers } = buildAccountWithContainers( {
						account: { accountId: accountID }, // eslint-disable-line sitekit/acronym-case
						container: { usageContext: [ CONTEXT_AMP ] },
						count: 2,
					} );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( accountID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetContainers( containers, { accountID } );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAMPContainerID( CONTAINER_CREATE );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalAMPContainerID( '' );
					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						ampContainerName: containers[ 0 ].name,
					} );

					const normalizedContainerName = getNormalizedContainerName(
						containers[ 0 ].name
					);
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow(
						`an AMP container with "${ normalizedContainerName }" name already exists`
					);

					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						ampContainerName: 'Sitekit AMP',
					} );
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );
				} );

				it( 'does not support creating an account', () => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( ACCOUNT_CREATE );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_ACCOUNT_ID );
				} );
			} );

			describe( 'with secondary AMP', () => {
				beforeEach( () => {
					setSecondaryAMP();
					registry.dispatch( MODULES_TAGMANAGER ).setSettings( {
						...validSettings,
						...validSettingsAMP,
					} );
					const { accountID, internalContainerID } = validSettings;
					const { internalAMPContainerID } = validSettingsAMP;
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetExistingTag( null );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetExistingTag( null );
					registry
						.dispatch( CORE_MODULES )
						.receiveGetModules( defaultModules );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion(
							fixtures.liveContainerVersions.web.noGAWithVariable,
							{ accountID, internalContainerID }
						);
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion(
							fixtures.liveContainerVersions.amp.noGA,
							{
								accountID,
								internalContainerID: internalAMPContainerID,
							}
						);
				} );

				it( 'requires a valid accountID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry.dispatch( MODULES_TAGMANAGER ).setAccountID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_ACCOUNT_ID );
				} );

				it( 'requires valid containerID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setContainerID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_CONTAINER_SELECTION );
				} );

				it( 'requires a valid AMP containerID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAMPContainerID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_AMP_CONTAINER_SELECTION );
				} );

				it( 'requires a valid internal container ID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalContainerID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_INTERNAL_CONTAINER_ID );
				} );

				it( 'requires a valid internal AMP container ID', () => {
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalAMPContainerID( '0' );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_AMP_INTERNAL_CONTAINER_ID );
				} );

				it( 'supports creating a web container', () => {
					const { buildAndReceiveWebAndAMP } =
						createBuildAndReceivers( registry );
					const { accountID } = buildAndReceiveWebAndAMP( {
						webPropertyID: 'UA-12345-1',
						ampPropertyID: 'UA-12345-1',
					} );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( accountID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetContainers( [], { accountID } );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setContainerID( CONTAINER_CREATE );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalContainerID( '' );
					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						containerName: 'Sitekit',
					} );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );
				} );

				it( 'supports creating an AMP container', () => {
					const { buildAndReceiveWebAndAMP } =
						createBuildAndReceivers( registry );
					const { accountID } = buildAndReceiveWebAndAMP( {
						webPropertyID: 'UA-12345-1',
						ampPropertyID: 'UA-12345-1',
					} );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( accountID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetContainers( [], { accountID } );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAMPContainerID( CONTAINER_CREATE );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalAMPContainerID( '' );
					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						ampContainerName: 'Sitekit AMP',
					} );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );
				} );

				it( 'supports creating an AMP container and a web container', () => {
					const { account, containers } = buildAccountWithContainers(
						{
							container: {
								usageContext: [ CONTEXT_WEB, CONTEXT_AMP ],
							},
							count: 2,
						}
					);
					const accountID = account.accountId; // eslint-disable-line sitekit/acronym-case

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( accountID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetContainers( containers, { accountID } );

					registry
						.dispatch( MODULES_TAGMANAGER )
						.setContainerID( CONTAINER_CREATE );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalContainerID( '' );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAMPContainerID( CONTAINER_CREATE );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalAMPContainerID( '' );

					// Creating a web container requires a unique container name.
					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						containerName: containers[ 0 ].name,
						ampContainerName: 'Sitekit AMP',
					} );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );

					const normalizedContainerName = getNormalizedContainerName(
						containers[ 0 ].name
					);
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow(
						`a container with "${ normalizedContainerName }" name already exists`
					);

					// Creating an AMP container requires a unique container name.
					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						containerName: 'Sitekit',
						ampContainerName: containers[ 1 ].name,
					} );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );

					const normalizedAMPContainerName =
						getNormalizedContainerName( containers[ 1 ].name );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow(
						`an AMP container with "${ normalizedAMPContainerName }" name already exists`
					);

					// Creating containers with unique names.
					registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
						containerName: 'Sitekit',
						ampContainerName: 'Sitekit AMP',
					} );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );
				} );

				it( 'does not support creating an account', () => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAccountID( ACCOUNT_CREATE );

					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( false );
					expect( () =>
						registry
							.select( MODULES_TAGMANAGER )
							.__dangerousCanSubmitChanges()
					).toThrow( INVARIANT_INVALID_ACCOUNT_ID );
				} );

				it( 'requires both containers to reference the same propertyID when an Analytics tag is present', () => {
					registry
						.dispatch( MODULES_ANALYTICS_4 )
						.receiveGetSettings( { propertyID: '' } );
					const { buildAndReceiveWebAndAMP } =
						createBuildAndReceivers( registry );

					// Matching property IDs
					buildAndReceiveWebAndAMP( {
						webPropertyID: 'UA-12345-1',
						ampPropertyID: 'UA-12345-1',
					} );
					registry
						.select( MODULES_TAGMANAGER )
						.__dangerousCanSubmitChanges();
					expect(
						registry.select( MODULES_TAGMANAGER ).canSubmitChanges()
					).toBe( true );
				} );
			} );
		} );

		describe( 'haveSettingsChanged', () => {
			const googleTagGatewaySettingsEndpointRegExp = new RegExp(
				'^/google-site-kit/v1/core/site/data/gtg-settings'
			);

			it( 'should return true when GTG settings have changed', async () => {
				registry
					.dispatch( CORE_SITE )
					.receiveGetGoogleTagGatewaySettings( {
						isEnabled: false,
					} );

				// Initially false.
				expect(
					registry.select( MODULES_TAGMANAGER ).haveSettingsChanged()
				).toEqual( false );

				fetchMock.getOnce( googleTagGatewaySettingsEndpointRegExp, {
					body: { isEnabled: false },
					status: 200,
				} );

				registry.select( CORE_SITE ).getGoogleTagGatewaySettings();
				await subscribeUntil(
					registry,
					() =>
						registry
							.select( CORE_SITE )
							.getGoogleTagGatewaySettings() !== undefined
				);

				// Still false after fetching settings from server.
				expect(
					registry.select( MODULES_TAGMANAGER ).haveSettingsChanged()
				).toEqual( false );

				// True after updating settings on client.
				registry
					.dispatch( CORE_SITE )
					.setGoogleTagGatewayEnabled( true );
				expect(
					registry.select( MODULES_TAGMANAGER ).haveSettingsChanged()
				).toEqual( true );

				// Verify the selector returns false after reverting to the original value.
				registry
					.dispatch( CORE_SITE )
					.setGoogleTagGatewayEnabled( false );
				expect(
					registry.select( MODULES_TAGMANAGER ).haveSettingsChanged()
				).toEqual( false );
			} );
		} );
	} );
} );
