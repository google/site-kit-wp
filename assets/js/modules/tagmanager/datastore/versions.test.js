/**
 * `modules/tagmanager` data store: versions tests.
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
 * Internal dependencies
 */
import { setUsingCache } from 'googlesitekit-api';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import {
	createTestRegistry,
	muteFetch,
	provideModules,
	untilResolved,
	waitForDefaultTimeouts,
} from '@tests/js/utils';
import * as factories from './__factories__';
import { parseLiveContainerVersionIDs as parseIDs } from './__factories__/utils';
import * as fixtures from './__fixtures__';
import { CONTAINER_CREATE, MODULES_TAGMANAGER } from './constants';

describe( 'modules/tagmanager versions', () => {
	let registry;

	beforeAll( () => {
		setUsingCache( false );
	} );

	beforeEach( () => {
		registry = createTestRegistry();
	} );

	afterAll( () => {
		setUsingCache( true );
	} );

	describe( 'actions', () => {
		describe( 'receiveGetLiveContainerVersion', () => {
			const validContainerVersion = {};
			const validAccountID = '100';
			const validInternalContainerID = '200';

			it( 'requires a liveContainerVersion object', () => {
				expect( () =>
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion()
				).toThrow( 'response is required.' );
			} );

			it( 'requires params', () => {
				expect( () =>
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion( validContainerVersion )
				).toThrow( 'params is required.' );
			} );

			it( 'does not throw with valid input', () => {
				expect( () => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion(
							validContainerVersion,
							{
								accountID: validAccountID,
								internalContainerID: validInternalContainerID,
							}
						);
				} ).not.toThrow();
			} );
		} );
	} );

	describe( 'selectors', () => {
		describe( 'getLiveContainerVariable', () => {
			it( 'returns the variable object from the live container object by variable name', () => {
				const liveContainerVersion =
					fixtures.liveContainerVersions.web.noGAWithVariable;
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const variableName = 'Test Variable';
				const variableObject = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerVariable(
						accountID,
						internalContainerID,
						variableName
					);

				expect( variableObject ).toEqual(
					liveContainerVersion.variable[ 0 ]
				);
			} );

			it( 'returns null if no variable exists by the given name', () => {
				const liveContainerVersion =
					fixtures.liveContainerVersions.web.noGAWithVariable;
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const variableName = 'Non-existent Variable';
				const variableObject = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerVariable(
						accountID,
						internalContainerID,
						variableName
					);

				expect( variableObject ).toStrictEqual( null );
			} );

			it( 'returns null if no live container version exists', () => {
				const { accountID, internalContainerID } = parseIDs(
					factories.buildLiveContainerVersionWeb()
				);
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( null, {
						accountID,
						internalContainerID,
					} );

				const variableName = 'Test Variable';
				const variableObject = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerVariable(
						accountID,
						internalContainerID,
						variableName
					);

				expect( variableObject ).toStrictEqual( null );
			} );

			it( 'returns undefined if the live container version is not loaded yet', async () => {
				const { accountID, internalContainerID } = parseIDs(
					factories.buildLiveContainerVersionWeb()
				);
				const variableName = 'Test Variable';

				muteFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					)
				);
				const variableObject = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerVariable(
						accountID,
						internalContainerID,
						variableName
					);

				expect( variableObject ).toStrictEqual( undefined );

				await waitForDefaultTimeouts();
			} );
		} );

		describe( 'getLiveContainerVersion', () => {
			it( 'uses a resolver to make a network request', async () => {
				const liveContainerVersion =
					factories.buildLiveContainerVersionWeb();
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );

				fetchMock.getOnce(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					),
					{ body: liveContainerVersion, status: 200 }
				);

				const initialContainerVersion = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerVersion( accountID, internalContainerID );

				expect( initialContainerVersion ).toEqual( undefined );
				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				expect( fetchMock ).toHaveFetchedTimes( 1 );
				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.getLiveContainerVersion(
							accountID,
							internalContainerID
						)
				).toEqual( liveContainerVersion );
			} );

			it( 'does not make a network request if the container version is already present', async () => {
				const liveContainerVersion =
					factories.buildLiveContainerVersionWeb();
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );

				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.getLiveContainerVersion(
							accountID,
							internalContainerID
						)
				).toEqual( liveContainerVersion );

				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				expect( fetchMock ).not.toHaveFetched();
			} );

			it( 'dispatches an error if the request fails', async () => {
				const { accountID, internalContainerID } = parseIDs(
					factories.buildLiveContainerVersionWeb()
				);
				const errorResponse = {
					code: 'internal_server_error',
					message: 'Internal server error',
					data: { status: 500 },
				};
				fetchMock.getOnce(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					),
					{ body: errorResponse, status: 500 }
				);

				registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerVersion( accountID, internalContainerID );
				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				expect( fetchMock ).toHaveFetchedTimes( 1 );
				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.getErrorForSelector( 'getLiveContainerVersion', [
							accountID,
							internalContainerID,
						] )
				).toEqual( errorResponse );
				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.getLiveContainerVersion(
							accountID,
							internalContainerID
						)
				).toEqual( undefined );
				expect( console ).toHaveErrored();
			} );

			it( 'dispatches an error if the request fails when access is denied', async () => {
				const { accountID, internalContainerID } = parseIDs(
					factories.buildLiveContainerVersionWeb()
				);
				const permissionDeniedResponse = {
					code: 404,
					message: 'Not found or permission denied.',
					data: {
						status: 404,
						reason: 'notFound',
					},
				};
				fetchMock.getOnce(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					),
					{ body: permissionDeniedResponse, status: 404 }
				);

				registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerVersion( accountID, internalContainerID );
				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				expect( fetchMock ).toHaveFetchedTimes( 1 );
				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.getErrorForSelector( 'getLiveContainerVersion', [
							accountID,
							internalContainerID,
						] )
				).toEqual( permissionDeniedResponse );
				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.getLiveContainerVersion(
							accountID,
							internalContainerID
						)
				).toEqual( undefined );
				expect( console ).toHaveErrored();
			} );

			it( 'receives null if the container has no published version', async () => {
				const { accountID, internalContainerID } = parseIDs(
					factories.buildLiveContainerVersionWeb()
				);
				const notFoundResponse = {
					code: 404,
					message: 'Published container version not found',
					data: {
						status: 404,
						reason: 'notFound',
					},
				};

				fetchMock.getOnce(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					),
					{ body: notFoundResponse, status: 404 }
				);

				registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerVersion( accountID, internalContainerID );
				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				expect( fetchMock ).toHaveFetchedTimes( 1 );
				expect( console ).toHaveErrored();

				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.getErrorForSelector( 'getLiveContainerVersion', [
							accountID,
							internalContainerID,
						] )
				).toBeUndefined();

				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.getLiveContainerVersion(
							accountID,
							internalContainerID
						)
				).toEqual( null );
			} );
		} );

		describe( 'isDoingGetLiveContainerVersion', () => {
			it( 'returns true while the live container version fetch is in progress', async () => {
				jest.useFakeTimers();

				const accountID = '100';
				const internalContainerID = '200';

				muteFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					)
				);
				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.isDoingGetLiveContainerVersion(
							accountID,
							internalContainerID
						)
				).toBe( false );

				registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerVersion( accountID, internalContainerID );

				jest.runAllTimers();

				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.isDoingGetLiveContainerVersion(
							accountID,
							internalContainerID
						)
				).toBe( true );

				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				expect(
					registry
						.select( MODULES_TAGMANAGER )
						.isDoingGetLiveContainerVersion(
							accountID,
							internalContainerID
						)
				).toBe( false );
			} );
		} );

		describe( 'getLiveContainerGoogleTag', () => {
			it( 'returns the Google tag object from the live container object', () => {
				const liveContainerVersion =
					factories.buildLiveContainerVersion( {
						googleTagID: 'GT-123456789',
					} );
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const tagObject = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTag(
						accountID,
						internalContainerID
					);

				expect( tagObject ).toMatchObject( { type: 'googtag' } );
				expect( tagObject ).toEqual(
					liveContainerVersion.tag.find(
						( { type } ) => type === 'googtag'
					)
				);
			} );

			it( 'returns null if the live container version does not contain a Google tag', () => {
				const liveContainerVersion =
					factories.buildLiveContainerVersionWeb();
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const tagObject = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTag(
						accountID,
						internalContainerID
					);

				expect( tagObject ).toStrictEqual( null );
			} );

			it( 'returns null if no live container version exists', () => {
				const accountID = '12345';
				const internalContainerID = '98765';
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( null, {
						accountID,
						internalContainerID,
					} );

				const tagObject = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTag(
						accountID,
						internalContainerID
					);

				expect( tagObject ).toStrictEqual( null );
			} );

			it( 'returns undefined if the live container version is not loaded yet', async () => {
				const accountID = '12345';
				const internalContainerID = '98765';

				muteFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					)
				);
				const tagObject = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTag(
						accountID,
						internalContainerID
					);

				expect( tagObject ).toStrictEqual( undefined );

				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( '12345', '98765' );
			} );
		} );

		describe( 'getLiveContainerGoogleTagID', () => {
			it( 'gets the googleTagID associated with the Google tag when provided directly', () => {
				const liveContainerVersion =
					fixtures.liveContainerVersions.web.googleTag;
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const googleTagID = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTagID(
						accountID,
						internalContainerID
					);

				expect( googleTagID ).toBe( 'G-ABC12DE34F' );
			} );

			it( 'returns null if no Google tag exists in the container', () => {
				const liveContainerVersion =
					factories.buildLiveContainerVersionWeb();
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const googleTagID = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTagID(
						accountID,
						internalContainerID
					);

				expect( googleTagID ).toStrictEqual( null );
			} );

			it( 'returns undefined if the live container version is not loaded yet', async () => {
				const liveContainerVersion =
					factories.buildLiveContainerVersionWeb();
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );

				muteFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					)
				);
				const googleTagID = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTagID(
						accountID,
						internalContainerID
					);

				expect( googleTagID ).toStrictEqual( undefined );

				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );
			} );

			it( 'gets the googleTagID associated with a constant variable', () => {
				const liveContainerVersion =
					fixtures.liveContainerVersions.web.googleTagWithVariable;
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const googleTagID = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTagID(
						accountID,
						internalContainerID
					);

				expect( googleTagID ).toBe( 'G-ABC12DE34F' );
			} );
		} );

		describe( 'getLiveContainerGoogleTagIDs', () => {
			it( 'returns the IDs of all valid Google tags in the live container', () => {
				const liveContainerVersion =
					fixtures.liveContainerVersions.web.googleTag;
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				const [ googleTag ] = liveContainerVersion.tag;
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion(
						{
							...liveContainerVersion,
							tag: [
								googleTag,
								{
									...googleTag,
									parameter: [
										{
											key: 'tagId',
											type: 'template',
											value: 'GT-ABC1234',
										},
									],
								},
								{
									...googleTag,
									parameter: [
										{
											key: 'tagId',
											type: 'template',
											value: 'not-a-tag-id',
										},
									],
								},
							],
						},
						{ accountID, internalContainerID }
					);

				const googleTagIDs = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTagIDs(
						accountID,
						internalContainerID
					);

				expect( googleTagIDs ).toEqual( [
					'G-ABC12DE34F',
					'GT-ABC1234',
				] );
			} );

			it( 'resolves Google tag IDs set through a constant variable', () => {
				const liveContainerVersion =
					fixtures.liveContainerVersions.web.googleTagWithVariable;
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const googleTagIDs = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTagIDs(
						accountID,
						internalContainerID
					);

				expect( googleTagIDs ).toEqual( [ 'G-ABC12DE34F' ] );
			} );

			it( 'ignores Google tags whose variable has no parameters', () => {
				const liveContainerVersion =
					fixtures.liveContainerVersions.web.googleTagWithVariable;
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion(
						{
							...liveContainerVersion,
							variable: liveContainerVersion.variable.map(
								( { parameter, ...variable } ) => variable
							),
						},
						{ accountID, internalContainerID }
					);

				const googleTagIDs = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTagIDs(
						accountID,
						internalContainerID
					);

				expect( googleTagIDs ).toEqual( [] );
			} );

			it.each( [
				[
					'the live container version has no Google tags',
					fixtures.liveContainerVersions.web.customEventTriggers,
				],
				[ 'no live container version exists', null ],
			] )(
				'returns an empty array if %s',
				( _, liveContainerVersion ) => {
					const accountID = '100';
					const internalContainerID = '301';
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion( liveContainerVersion, {
							accountID,
							internalContainerID,
						} );

					const googleTagIDs = registry
						.select( MODULES_TAGMANAGER )
						.getLiveContainerGoogleTagIDs(
							accountID,
							internalContainerID
						);

					expect( googleTagIDs ).toEqual( [] );
				}
			);

			it( 'returns undefined if the live container version is not loaded yet', async () => {
				muteFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					)
				);
				const accountID = '12345';
				const internalContainerID = '9876';

				const googleTagIDs = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerGoogleTagIDs(
						accountID,
						internalContainerID
					);

				expect( googleTagIDs ).toBeUndefined();

				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );
			} );
		} );

		describe( 'getLiveContainerCustomEventNames', () => {
			it( 'returns the event names of custom event triggers that match an exact event name', () => {
				const liveContainerVersion =
					fixtures.liveContainerVersions.web.customEventTriggers;
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const customEventNames = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerCustomEventNames(
						accountID,
						internalContainerID
					);

				expect( customEventNames ).toEqual( [
					'add_to_cart',
					'purchase',
					'newsletter_signup',
				] );
			} );

			it.each( [
				[
					'the live container version has no triggers',
					fixtures.liveContainerVersions.web.googleTag,
				],
				[ 'no live container version exists', null ],
			] )(
				'returns an empty array if %s',
				( _, liveContainerVersion ) => {
					const accountID = '100';
					const internalContainerID = '301';
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion( liveContainerVersion, {
							accountID,
							internalContainerID,
						} );

					const customEventNames = registry
						.select( MODULES_TAGMANAGER )
						.getLiveContainerCustomEventNames(
							accountID,
							internalContainerID
						);

					expect( customEventNames ).toEqual( [] );
				}
			);

			it( 'returns undefined if the live container version is not loaded yet', async () => {
				muteFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					)
				);
				const accountID = '12345';
				const internalContainerID = '9876';

				const customEventNames = registry
					.select( MODULES_TAGMANAGER )
					.getLiveContainerCustomEventNames(
						accountID,
						internalContainerID
					);

				expect( customEventNames ).toBeUndefined();

				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );
			} );
		} );

		describe( 'getCurrentGTMGoogleTagID', () => {
			it( 'gets the googleTagID associated with the currently selected GTM account and container', () => {
				const liveContainerVersion =
					fixtures.liveContainerVersions.web.googleTag;
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
					accountID,
					internalContainerID,
				} );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );

				const googleTagID = registry
					.select( MODULES_TAGMANAGER )
					.getCurrentGTMGoogleTagID( accountID, internalContainerID );

				expect( googleTagID ).toBe( 'G-ABC12DE34F' );
			} );
		} );

		describe( 'hasCurrentContainerTrackingOverlap', () => {
			const googleTagContainer =
				fixtures.liveContainerVersions.web.googleTag;
			const customEventTriggersContainer =
				fixtures.liveContainerVersions.web.customEventTriggers;

			function selectContainer( liveContainerVersion ) {
				const { accountID, internalContainerID } =
					parseIDs( liveContainerVersion );
				registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
					accountID,
					internalContainerID,
				} );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( liveContainerVersion, {
						accountID,
						internalContainerID,
					} );
			}

			function selectContainerWithTrigger( type, parameters ) {
				selectContainer( {
					...customEventTriggersContainer,
					trigger: [
						{
							type: 'customEvent',
							customEventFilter: [
								{
									type,
									parameter: [
										{
											type: 'template',
											key: 'arg0',
											value: '{{_event}}',
										},
										...parameters,
									],
								},
							],
						},
					],
				} );
			}

			function provideAnalytics( {
				connected = true,
				measurementID = 'G-ABC12DE34F',
				googleTagID = 'GT-ABC1234',
			} = {} ) {
				provideModules( registry, [
					{
						slug: MODULE_SLUG_ANALYTICS_4,
						active: connected,
						connected,
					},
				] );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetSettings( {} );
				// Set the IDs directly, as `receiveGetSettings()` keeps any settings already received.
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.setMeasurementID( measurementID );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.setGoogleTagID( googleTagID );
			}

			function provideConversionTracking( enabled ) {
				registry
					.dispatch( CORE_SITE )
					.receiveGetConversionTrackingSettings( { enabled } );
			}

			function hasOverlap() {
				return registry
					.select( MODULES_TAGMANAGER )
					.hasCurrentContainerTrackingOverlap();
			}

			beforeEach( () => {
				provideAnalytics();
				provideConversionTracking( true );
			} );

			it.each( [
				[
					'measurement ID',
					{
						measurementID: 'G-ABC12DE34F',
						googleTagID: 'GT-ABC1234',
					},
				],
				[
					'Google tag ID',
					{
						measurementID: 'G-1234567890',
						googleTagID: 'G-ABC12DE34F',
					},
				],
			] )(
				'returns true when the container has a Google tag for the connected %s',
				( _, analyticsIDs ) => {
					provideConversionTracking( false );
					provideAnalytics( analyticsIDs );
					selectContainer( googleTagContainer );

					expect( hasOverlap() ).toBe( true );
				}
			);

			it( 'returns false when the container has a Google tag for another property', () => {
				provideAnalytics( {
					measurementID: 'G-1234567890',
					googleTagID: 'GT-ABC1234',
				} );
				selectContainer( googleTagContainer );

				expect( hasOverlap() ).toBe( false );
			} );

			it( 'returns false when the container has a matching Google tag but Analytics is not connected', () => {
				provideAnalytics( { connected: false } );
				selectContainer( googleTagContainer );

				expect( hasOverlap() ).toBe( false );
			} );

			it.each( [
				'purchase',
				'add_to_cart',
				'submit_lead_form',
				'contact',
			] )(
				'returns true when the only custom event trigger is for `%s` and conversion tracking is on',
				( eventName ) => {
					selectContainerWithTrigger( 'equals', [
						{ type: 'template', key: 'arg1', value: eventName },
					] );

					expect( hasOverlap() ).toBe( true );
				}
			);

			it.each( [
				[ true, 'matches a conversion event', 'purchase|refund' ],
				[
					true,
					'matches a conversion event when ignoring case',
					'^Purchase$',
					'true',
				],
				[
					false,
					'only matches a conversion event in another case',
					'^Purchase$',
					'false',
				],
				[ false, 'matches no conversion event', '^newsletter_' ],
				[ false, 'is invalid', 'purchase|(' ],
			] )(
				'returns %s when the only custom event trigger uses a regular expression that %s',
				( expected, _, pattern, ignoreCase = 'false' ) => {
					selectContainerWithTrigger( 'matchRegex', [
						{ type: 'template', key: 'arg1', value: pattern },
						{
							type: 'boolean',
							key: 'ignore_case',
							value: ignoreCase,
						},
					] );

					expect( hasOverlap() ).toBe( expected );
				}
			);

			it( 'returns false when the container has a custom event trigger for a conversion event but conversion tracking is off', () => {
				provideConversionTracking( false );
				selectContainer( customEventTriggersContainer );

				expect( hasOverlap() ).toBe( false );
			} );

			it( 'returns false when the container has custom event triggers for other events only', () => {
				const { accountID, internalContainerID } = parseIDs(
					customEventTriggersContainer
				);
				registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
					accountID,
					internalContainerID,
				} );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion(
						{
							...customEventTriggersContainer,
							// Keep only the `newsletter_signup` and the non-matching triggers.
							trigger:
								customEventTriggersContainer.trigger.filter(
									( { name } ) =>
										! [
											'Add to cart',
											'Purchase',
											'Contact (regex)',
										].includes( name )
								),
						},
						{ accountID, internalContainerID }
					);

				expect( hasOverlap() ).toBe( false );
			} );

			it( 'returns false when the container has no published version', () => {
				const { accountID, internalContainerID } =
					parseIDs( googleTagContainer );
				registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
					accountID,
					internalContainerID,
				} );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.receiveGetLiveContainerVersion( null, {
						accountID,
						internalContainerID,
					} );

				expect( hasOverlap() ).toBe( false );
			} );

			it( 'returns false when "Set up a new container" is selected', () => {
				registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
					accountID: '100',
					containerID: CONTAINER_CREATE,
					internalContainerID: '',
				} );

				expect( hasOverlap() ).toBe( false );
			} );

			it( 'returns undefined while the live container version is loading', async () => {
				muteFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
					)
				);
				const { accountID, internalContainerID } =
					parseIDs( googleTagContainer );
				registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
					accountID,
					internalContainerID,
				} );

				expect( hasOverlap() ).toBeUndefined();

				await untilResolved(
					registry,
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );
			} );

			it( 'returns undefined while the conversion tracking settings are loading', async () => {
				registry = createTestRegistry();
				provideAnalytics( {
					measurementID: 'G-1234567890',
					googleTagID: 'GT-ABC1234',
				} );
				muteFetch(
					new RegExp(
						'^/google-site-kit/v1/core/site/data/conversion-tracking'
					)
				);
				selectContainer( googleTagContainer );

				expect( hasOverlap() ).toBeUndefined();

				await untilResolved(
					registry,
					CORE_SITE
				).getConversionTrackingSettings();
			} );

			it( 'returns true as soon as one condition holds while the other is still loading', async () => {
				registry = createTestRegistry();
				provideAnalytics();
				muteFetch(
					new RegExp(
						'^/google-site-kit/v1/core/site/data/conversion-tracking'
					)
				);
				selectContainer( googleTagContainer );

				expect( hasOverlap() ).toBe( true );

				await untilResolved(
					registry,
					CORE_SITE
				).getConversionTrackingSettings();
			} );
		} );
	} );
} );
