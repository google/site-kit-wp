/**
 * Tag Manager TrackingOverlapNotice component tests.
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
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { parseLiveContainerVersionIDs } from '@/js/modules/tagmanager/datastore/__factories__/utils';
import * as fixtures from '@/js/modules/tagmanager/datastore/__fixtures__';
import { MODULES_TAGMANAGER } from '@/js/modules/tagmanager/datastore/constants';
import {
	act,
	createTestRegistry,
	muteFetch,
	provideModules,
	provideSiteInfo,
	render,
} from '@tests/js/test-utils';
import TrackingOverlapNotice from './TrackingOverlapNotice';

const NOTICE_TITLE = 'Avoid tracking the same events twice';

describe( 'TrackingOverlapNotice', () => {
	let registry: Registry;

	function receiveLiveContainerVersion(
		liveContainerVersion: Record< string, unknown > | null,
		{
			accountID,
			internalContainerID,
		}: { accountID: string; internalContainerID: string }
	) {
		registry
			.dispatch( MODULES_TAGMANAGER )
			.receiveGetLiveContainerVersion( liveContainerVersion, {
				accountID,
				internalContainerID,
			} );
	}

	function selectContainer(
		liveContainerVersion: Parameters<
			typeof parseLiveContainerVersionIDs
		>[ 0 ] &
			Record< string, unknown >
	) {
		const ids = parseLiveContainerVersionIDs( liveContainerVersion );

		registry.dispatch( MODULES_TAGMANAGER ).setAccountID( ids.accountID );
		registry
			.dispatch( MODULES_TAGMANAGER )
			.setInternalContainerID( ids.internalContainerID );
		receiveLiveContainerVersion( liveContainerVersion, ids );
	}

	beforeEach( () => {
		registry = createTestRegistry();

		provideSiteInfo( registry );
		provideModules( registry, [
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: true,
				connected: true,
			},
		] );
		registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {} );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			measurementID: 'G-ABC12DE34F',
			googleTagID: 'GT-ABC1234',
		} );
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: true } );
	} );

	it( 'renders the notice when the container has a Google tag for the connected Analytics property', () => {
		selectContainer( fixtures.liveContainerVersions.web.googleTag );

		const { getByText, queryByRole } = render( <TrackingOverlapNotice />, {
			registry,
		} );

		expect( getByText( NOTICE_TITLE ) ).toBeInTheDocument();
		expect(
			getByText(
				/Your Tag Manager container sends data that Site Kit may already send/
			)
		).toBeInTheDocument();
		// The notice cannot be dismissed.
		expect( queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );

	it( 'renders the notice when the container has a custom event trigger for a conversion event', () => {
		selectContainer(
			fixtures.liveContainerVersions.web.customEventTriggers
		);

		const { getByText } = render( <TrackingOverlapNotice />, {
			registry,
		} );

		expect( getByText( NOTICE_TITLE ) ).toBeInTheDocument();
	} );

	it( 'renders a "Learn more" link to the documentation that opens in a new tab', () => {
		selectContainer( fixtures.liveContainerVersions.web.googleTag );

		const { getByRole } = render( <TrackingOverlapNotice />, {
			registry,
		} );

		const link = getByRole( 'link', { name: /Learn more/ } );

		expect( link ).toHaveAttribute(
			'href',
			expect.stringContaining( '?doc=tag-manager-tracking-overlap' )
		);
		expect( link ).toHaveAttribute( 'target', '_blank' );
	} );

	it( 'does not render when the container does not overlap with Site Kit’s tracking', () => {
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: false } );
		selectContainer(
			fixtures.liveContainerVersions.web.customEventTriggers
		);

		const { container } = render( <TrackingOverlapNotice />, {
			registry,
		} );

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'does not render when the container has no published version', () => {
		const ids = parseLiveContainerVersionIDs(
			fixtures.liveContainerVersions.web.googleTag
		);
		registry.dispatch( MODULES_TAGMANAGER ).setAccountID( ids.accountID );
		registry
			.dispatch( MODULES_TAGMANAGER )
			.setInternalContainerID( ids.internalContainerID );
		receiveLiveContainerVersion( null, ids );

		const { container } = render( <TrackingOverlapNotice />, {
			registry,
		} );

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'does not render while the live container version is loading', async () => {
		muteFetch(
			new RegExp(
				'^/google-site-kit/v1/modules/tagmanager/data/live-container-version'
			)
		);
		const ids = parseLiveContainerVersionIDs(
			fixtures.liveContainerVersions.web.googleTag
		);
		registry.dispatch( MODULES_TAGMANAGER ).setAccountID( ids.accountID );
		registry
			.dispatch( MODULES_TAGMANAGER )
			.setInternalContainerID( ids.internalContainerID );

		const { container, waitForRegistry } = render(
			<TrackingOverlapNotice />,
			{
				registry,
			}
		);

		expect( container ).toBeEmptyDOMElement();

		await waitForRegistry();
	} );

	it( 'updates when the selected container changes', async () => {
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: false } );
		const noOverlapContainer =
			fixtures.liveContainerVersions.web.customEventTriggers;
		const noOverlapIDs = parseLiveContainerVersionIDs( noOverlapContainer );
		receiveLiveContainerVersion( noOverlapContainer, noOverlapIDs );
		selectContainer( fixtures.liveContainerVersions.web.googleTag );

		const { queryByText } = render( <TrackingOverlapNotice />, {
			registry,
		} );

		expect( queryByText( NOTICE_TITLE ) ).toBeInTheDocument();

		await act( async () => {
			registry
				.dispatch( MODULES_TAGMANAGER )
				.setInternalContainerID( noOverlapIDs.internalContainerID );
			await Promise.resolve();
		} );

		expect( queryByText( NOTICE_TITLE ) ).not.toBeInTheDocument();
	} );
} );
