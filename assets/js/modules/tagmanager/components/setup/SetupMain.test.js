/**
 * Tag Manager Setup Main component tests.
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
import { getItem } from '@/js/googlesitekit/api/cache';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import {
	AMP_MODE_PRIMARY,
	AMP_MODE_SECONDARY,
	CORE_SITE,
} from '@/js/googlesitekit/datastore/site/constants';
import {
	FEATURE_DISCOVERY_SETUP_CACHE_KEY,
	consumePendingSetup,
	setPendingSetup,
} from '@/js/googlesitekit/feature-discovery/pending-setup';
import { withActive } from '@/js/googlesitekit/modules/datastore/__fixtures__';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { MODULE_SLUG_TAGMANAGER } from '@/js/modules/tagmanager/constants';
import { buildAccountWithContainers } from '@/js/modules/tagmanager/datastore/__factories__';
import * as fixtures from '@/js/modules/tagmanager/datastore/__fixtures__';
import {
	CONTAINER_CREATE,
	CONTEXT_AMP,
	CONTEXT_WEB,
	FORM_SETUP,
	MODULES_TAGMANAGER,
} from '@/js/modules/tagmanager/datastore/constants';
import {
	createTestRegistry,
	fireEvent,
	render,
	waitFor,
} from '@tests/js/test-utils';
import {
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
} from '@tests/js/utils';
import SetupMain from './SetupMain';

describe( 'SetupMain', () => {
	const siteName = 'Test Site';

	let registry;
	let allContainers;

	beforeEach( () => {
		const args = {
			container: { usageContext: [ CONTEXT_WEB, CONTEXT_AMP ] },
			count: 5,
		};

		const { account, containers } = buildAccountWithContainers( args );
		const accountID = account.accountId; // eslint-disable-line sitekit/acronym-case

		registry = createTestRegistry();

		fetchMock.getOnce( new RegExp( 'tagmanager/data/accounts' ), {
			body: [ account ],
			status: 200,
		} );
		fetchMock.getOnce( new RegExp( 'analytics-4/data/settings' ), {
			body: {},
			status: 200,
		} );

		provideSiteInfo( registry, { siteName } );
		provideUserAuthentication( registry );

		registry
			.dispatch( CORE_MODULES )
			.receiveGetModules( withActive( MODULE_SLUG_TAGMANAGER ) );

		registry.dispatch( MODULES_TAGMANAGER ).setSettings( {} );
		registry.dispatch( MODULES_TAGMANAGER ).receiveGetExistingTag( null );
		registry.dispatch( MODULES_TAGMANAGER ).setAccountID( accountID );
		registry
			.dispatch( MODULES_TAGMANAGER )
			.receiveGetContainers( containers, { accountID } );

		allContainers = containers;
	} );

	describe( 'new containers', () => {
		describe( 'with no AMP', () => {
			beforeEach( () => {
				registry
					.dispatch( MODULES_TAGMANAGER )
					.setContainerID( CONTAINER_CREATE );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.setInternalContainerID( '' );
			} );

			it( 'should display a default container name when nothing is entered yet', async () => {
				const { container, waitForRegistry } = render( <SetupMain />, {
					registry,
				} );
				await waitForRegistry();
				expect(
					container.querySelector( '#containerName' )
				).toHaveValue( siteName );
			} );

			it( 'should use a domain name as a default value when siteName is empty', async () => {
				provideSiteInfo( registry, { siteName: '' } );
				const { container, waitForRegistry } = render( <SetupMain />, {
					registry,
				} );
				await waitForRegistry();
				expect(
					container.querySelector( '#containerName' )
				).toHaveValue( 'example.com' );
			} );

			it( 'should display an error when a non-unique container name is used', async () => {
				registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
					containerName: allContainers[ 0 ].name,
				} );
				const { container, waitForRegistry } = render( <SetupMain />, {
					registry,
				} );
				await waitForRegistry();
				expect(
					container.querySelector( '#containerName' )
				).toHaveValue( allContainers[ 0 ].name );
				expect(
					container.querySelector(
						'.googlesitekit-tagmanager-containername > .mdc-text-field'
					)
				).toHaveClass( 'mdc-text-field--error' );
			} );
		} );

		describe( 'with primary AMP', () => {
			beforeEach( () => {
				provideSiteInfo( registry, {
					siteName,
					ampMode: AMP_MODE_PRIMARY,
				} );

				registry
					.dispatch( MODULES_TAGMANAGER )
					.setAMPContainerID( CONTAINER_CREATE );
				registry
					.dispatch( MODULES_TAGMANAGER )
					.setInternalAMPContainerID( '' );
			} );

			it( 'should display a default container name when nothing is entered yet', async () => {
				const { container, waitForRegistry } = render( <SetupMain />, {
					registry,
				} );
				await waitForRegistry();
				expect(
					container.querySelector( '#ampContainerName' )
				).toHaveValue( `${ siteName } AMP` );
			} );

			it( 'should use a domain name as a default value when siteName is empty', async () => {
				provideSiteInfo( registry, { siteName: '' } );
				const { container, waitForRegistry } = render( <SetupMain />, {
					registry,
				} );
				await waitForRegistry();
				expect(
					container.querySelector( '#ampContainerName' )
				).toHaveValue( 'example.com AMP' );
			} );

			it( 'should display an error when a non-unique container name is used', async () => {
				registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
					ampContainerName: allContainers[ 0 ].name,
				} );
				const { container, waitForRegistry } = render( <SetupMain />, {
					registry,
				} );
				await waitForRegistry();
				expect(
					container.querySelector( '#ampContainerName' )
				).toHaveValue( allContainers[ 0 ].name );
				expect(
					container.querySelector(
						'.googlesitekit-tagmanager-containername > .mdc-text-field'
					)
				).toHaveClass( 'mdc-text-field--error' );
			} );
		} );

		describe( 'with secondary AMP', () => {
			beforeEach( () => {
				provideSiteInfo( registry, {
					siteName,
					ampMode: AMP_MODE_SECONDARY,
				} );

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
			} );

			it( 'should display default container names when nothing is entered yet', async () => {
				const { container, waitForRegistry } = render( <SetupMain />, {
					registry,
				} );
				await waitForRegistry();
				expect(
					container.querySelector( '#containerName' )
				).toHaveValue( siteName );
				expect(
					container.querySelector( '#ampContainerName' )
				).toHaveValue( `${ siteName } AMP` );
			} );

			it( 'should use domain name as default values when siteName is empty', async () => {
				provideSiteInfo( registry, { siteName: '' } );
				const { container, waitForRegistry } = render( <SetupMain />, {
					registry,
				} );
				await waitForRegistry();
				expect(
					container.querySelector( '#containerName' )
				).toHaveValue( 'example.com' );
				expect(
					container.querySelector( '#ampContainerName' )
				).toHaveValue( 'example.com AMP' );
			} );

			it( 'should display errors when non-unique container names are used', async () => {
				registry.dispatch( CORE_FORMS ).setValues( FORM_SETUP, {
					containerName: allContainers[ 0 ].name,
					ampContainerName: allContainers[ 1 ].name,
				} );
				const { container, waitForRegistry } = render( <SetupMain />, {
					registry,
				} );
				await waitForRegistry();
				expect(
					container.querySelector( '#containerName' )
				).toHaveValue( allContainers[ 0 ].name );
				expect(
					container.querySelector(
						'.googlesitekit-tagmanager-containerName > .mdc-text-field'
					)
				).toHaveClass( 'mdc-text-field--error' );

				expect(
					container.querySelector( '#ampContainerName' )
				).toHaveValue( allContainers[ 1 ].name );
				expect(
					container.querySelector(
						'.googlesitekit-tagmanager-ampContainerName > .mdc-text-field'
					)
				).toHaveClass( 'mdc-text-field--error' );
			} );
		} );
	} );

	describe( 'continue to Analytics setup', () => {
		beforeEach( () => {
			const webContainerVersion =
				fixtures.liveContainerVersions.web.googleTag;
			const accountID = webContainerVersion.accountId; // eslint-disable-line sitekit/acronym-case
			const internalContainerID = webContainerVersion.containerId; // eslint-disable-line sitekit/acronym-case

			provideModules( registry, [
				{
					slug: MODULE_SLUG_TAGMANAGER,
					active: true,
					connected: false,
				},
				{
					slug: MODULE_SLUG_ANALYTICS_4,
					active: false,
					connected: false,
				},
			] );

			registry
				.dispatch( MODULES_TAGMANAGER )
				.receiveGetAccounts( fixtures.accounts );
			registry
				.dispatch( MODULES_TAGMANAGER )
				.receiveGetContainers( [ webContainerVersion.container ], {
					accountID,
				} );
			registry
				.dispatch( MODULES_TAGMANAGER )
				.receiveGetLiveContainerVersion( webContainerVersion, {
					accountID,
					internalContainerID,
				} );
			registry.dispatch( MODULES_TAGMANAGER ).setAccountID( accountID );
			registry
				.dispatch( MODULES_TAGMANAGER )
				// eslint-disable-next-line sitekit/acronym-case
				.setContainerID( webContainerVersion.container.publicId );
			registry
				.dispatch( MODULES_TAGMANAGER )
				.setInternalContainerID( internalContainerID );
			registry
				.dispatch( CORE_SITE )
				.receiveGetConversionTrackingSettings( { enabled: false } );

			fetchMock.postOnce( new RegExp( 'tagmanager/data/settings' ), {
				body: registry.select( MODULES_TAGMANAGER ).getSettings(),
				status: 200,
			} );
			fetchMock.postOnce( new RegExp( 'core/modules/data/activation' ), {
				body: { success: true },
				status: 200,
			} );
			fetchMock.getOnce( new RegExp( 'core/user/data/authentication' ), {
				body: {},
				status: 200,
			} );
		} );

		afterEach( async () => {
			await consumePendingSetup();
		} );

		it( 'should move a pending Tag Manager setup record to Analytics before navigating to the Analytics setup', async () => {
			await setPendingSetup( 'tagmanager', '/whats-new' );

			let recordWhenFinishing;
			const finishSetup = jest.fn( async () => {
				const { value } = await getItem(
					FEATURE_DISCOVERY_SETUP_CACHE_KEY
				);
				recordWhenFinishing = value;
			} );

			const { getByRole, waitForRegistry } = render(
				<SetupMain finishSetup={ finishSetup } />,
				{ registry }
			);
			await waitForRegistry();

			fireEvent.click(
				getByRole( 'button', { name: /continue to analytics setup/i } )
			);

			await waitFor( () => expect( finishSetup ).toHaveBeenCalled() );
			await waitFor( () =>
				expect( recordWhenFinishing ).toEqual( {
					featureSlug: 'analytics',
					returnTab: '/whats-new',
				} )
			);
			expect( finishSetup ).toHaveBeenCalledTimes( 1 );
		} );
	} );

	describe( 'tracking overlap notice', () => {
		const noticeTitle = 'Avoid tracking the same events twice';

		function selectContainer( liveContainerVersion ) {
			const accountID = liveContainerVersion.accountId; // eslint-disable-line sitekit/acronym-case
			const internalContainerID = liveContainerVersion.containerId; // eslint-disable-line sitekit/acronym-case

			registry
				.dispatch( MODULES_TAGMANAGER )
				.receiveGetAccounts( fixtures.accounts );
			registry
				.dispatch( MODULES_TAGMANAGER )
				.receiveGetContainers( [ liveContainerVersion.container ], {
					accountID,
				} );
			registry
				.dispatch( MODULES_TAGMANAGER )
				.receiveGetLiveContainerVersion( liveContainerVersion, {
					accountID,
					internalContainerID,
				} );
			registry.dispatch( MODULES_TAGMANAGER ).setAccountID( accountID );
			registry
				.dispatch( MODULES_TAGMANAGER )
				// eslint-disable-next-line sitekit/acronym-case
				.setContainerID( liveContainerVersion.container.publicId );
			registry
				.dispatch( MODULES_TAGMANAGER )
				.setInternalContainerID( internalContainerID );
		}

		beforeEach( () => {
			provideModules( registry, [
				{
					slug: MODULE_SLUG_TAGMANAGER,
					active: true,
					connected: false,
				},
				{
					slug: MODULE_SLUG_ANALYTICS_4,
					active: true,
					connected: true,
				},
			] );
			registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
				measurementID: 'G-ABC12DE34F',
				googleTagID: 'GT-ABC1234',
			} );
			registry
				.dispatch( CORE_SITE )
				.receiveGetConversionTrackingSettings( { enabled: true } );
		} );

		it( 'should display the notice when the container has a Google tag for the connected Analytics property', async () => {
			selectContainer( fixtures.liveContainerVersions.web.googleTag );

			const { getByText, waitForRegistry } = render( <SetupMain />, {
				registry,
			} );
			await waitForRegistry();

			expect( getByText( noticeTitle ) ).toBeInTheDocument();
		} );

		it( 'should display the notice when the container has a custom event trigger for a conversion event', async () => {
			selectContainer(
				fixtures.liveContainerVersions.web.customEventTriggers
			);

			const { getByText, waitForRegistry } = render( <SetupMain />, {
				registry,
			} );
			await waitForRegistry();

			expect( getByText( noticeTitle ) ).toBeInTheDocument();
		} );

		it( 'should not display the notice when the container does not overlap with Site Kit’s tracking', async () => {
			registry
				.dispatch( CORE_SITE )
				.receiveGetConversionTrackingSettings( { enabled: false } );
			selectContainer(
				fixtures.liveContainerVersions.web.customEventTriggers
			);

			const { queryByText, waitForRegistry } = render( <SetupMain />, {
				registry,
			} );
			await waitForRegistry();

			expect( queryByText( noticeTitle ) ).not.toBeInTheDocument();
		} );

		it( 'should not display the notice when "Set up a new container" is selected', async () => {
			registry
				.dispatch( MODULES_TAGMANAGER )
				.setContainerID( CONTAINER_CREATE );
			registry
				.dispatch( MODULES_TAGMANAGER )
				.setInternalContainerID( '' );

			const { queryByText, waitForRegistry } = render( <SetupMain />, {
				registry,
			} );
			await waitForRegistry();

			expect( queryByText( noticeTitle ) ).not.toBeInTheDocument();
		} );
	} );
} );
