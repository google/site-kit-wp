/**
 * Setup CTA visibility helper tests.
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
import { Select } from 'googlesitekit-data';
import { VIEW_CONTEXT_MAIN_DASHBOARD } from '@/js/googlesitekit/constants';
import { getFeatureIncompleteSetupReminderKey } from '@/js/googlesitekit/datastore/feature-discovery/utils';
import {
	CORE_USER,
	INITIAL_SETUP_NOTIFICATION_TIMEOUT_SLUG,
} from '@/js/googlesitekit/datastore/user/constants';
import { NOTIFICATION_GROUPS } from '@/js/googlesitekit/notifications/constants';
import { CORE_NOTIFICATIONS } from '@/js/googlesitekit/notifications/datastore/constants';
import { createTestRegistry } from '@tests/js/utils';
import {
	isSetupHeaderNotificationFirst,
	requireNoSetupHeaderNotification,
	requireSetupCTAsNotHidden,
	shouldHideSetupCTAs,
} from './setup-cta-visibility';

describe( 'shouldHideSetupCTAs', () => {
	let registry: ReturnType< typeof createTestRegistry >;

	function callHelper() {
		return shouldHideSetupCTAs(
			registry.select as Select,
			VIEW_CONTEXT_MAIN_DASHBOARD
		);
	}

	function receiveFirstHeaderNotification( id: string ) {
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.receiveQueuedNotifications(
				[ { id } ],
				NOTIFICATION_GROUPS.DEFAULT
			);
	}

	function receiveSetupModalsQueue( ids: string[] ) {
		registry.dispatch( CORE_NOTIFICATIONS ).receiveQueuedNotifications(
			ids.map( ( id ) => ( { id } ) ),
			NOTIFICATION_GROUPS.SETUP_MODALS
		);
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.finishResolution( 'getQueuedNotifications', [
				VIEW_CONTEXT_MAIN_DASHBOARD,
				NOTIFICATION_GROUPS.SETUP_MODALS,
			] );
	}

	beforeEach( () => {
		registry = createTestRegistry();
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( {} );
		receiveSetupModalsQueue( [] );
	} );

	it( 'returns false when nothing suppresses the setup CTAs', () => {
		expect( callHelper() ).toBe( false );
	} );

	it( 'returns true when the initial setup notification timeout is dismissed', () => {
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [
				INITIAL_SETUP_NOTIFICATION_TIMEOUT_SLUG,
			] );

		expect( callHelper() ).toBe( true );
	} );

	it( 'returns true when activate-analytics-notification is first in the header queue', () => {
		receiveFirstHeaderNotification( 'activate-analytics-notification' );

		expect( callHelper() ).toBe( true );
	} );

	it( 'returns true when an incomplete setup reminder is first in the header queue', () => {
		receiveFirstHeaderNotification(
			getFeatureIncompleteSetupReminderKey( 'newsletter-signup' )
		);

		expect( callHelper() ).toBe( true );
	} );

	it( 'returns false when another notification is first in the header queue', () => {
		receiveFirstHeaderNotification( 'some-other-notification' );

		expect( callHelper() ).toBe( false );
	} );

	it( 'returns true while a setup modal is queued', () => {
		receiveSetupModalsQueue( [ 'feature_discovery_callout_notification' ] );

		expect( callHelper() ).toBe( true );
	} );

	it( 'returns true while the setup modals queue is still resolving', () => {
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.invalidateResolution( 'getQueuedNotifications', [
				VIEW_CONTEXT_MAIN_DASHBOARD,
				NOTIFICATION_GROUPS.SETUP_MODALS,
			] );
		// While the queue fills it reads as empty.
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.startResolution( 'getQueuedNotifications', [
				VIEW_CONTEXT_MAIN_DASHBOARD,
				NOTIFICATION_GROUPS.SETUP_MODALS,
			] );

		expect( callHelper() ).toBe( true );
	} );
} );

describe( 'isSetupHeaderNotificationFirst', () => {
	let registry: ReturnType< typeof createTestRegistry >;

	function callHelper() {
		return isSetupHeaderNotificationFirst(
			registry.select as Select,
			VIEW_CONTEXT_MAIN_DASHBOARD
		);
	}

	function receiveFirstHeaderNotification( id: string ) {
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.receiveQueuedNotifications(
				[ { id } ],
				NOTIFICATION_GROUPS.DEFAULT
			);
	}

	beforeEach( () => {
		registry = createTestRegistry();
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( {} );
	} );

	it( 'returns false when the header queue is empty', () => {
		expect( callHelper() ).toBe( false );
	} );

	it( 'returns true when activate-analytics-notification is first in the header queue', () => {
		receiveFirstHeaderNotification( 'activate-analytics-notification' );

		expect( callHelper() ).toBe( true );
	} );

	it( 'returns true when an incomplete setup reminder is first in the header queue', () => {
		receiveFirstHeaderNotification(
			getFeatureIncompleteSetupReminderKey( 'newsletter-signup' )
		);

		expect( callHelper() ).toBe( true );
	} );

	it( 'returns false when another notification is first in the header queue', () => {
		receiveFirstHeaderNotification( 'some-other-notification' );

		expect( callHelper() ).toBe( false );
	} );

	it( 'ignores the initial setup notification timeout', () => {
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [
				INITIAL_SETUP_NOTIFICATION_TIMEOUT_SLUG,
			] );

		expect( callHelper() ).toBe( false );
	} );
} );

describe( 'requireSetupCTAsNotHidden', () => {
	let registry: ReturnType< typeof createTestRegistry >;

	function callRequirement() {
		return requireSetupCTAsNotHidden()(
			registry as never,
			VIEW_CONTEXT_MAIN_DASHBOARD
		);
	}

	beforeEach( () => {
		registry = createTestRegistry();
	} );

	it( 'returns a callback rather than a verdict', () => {
		expect( typeof requireSetupCTAsNotHidden() ).toBe( 'function' );
	} );

	it( 'resolves true when nothing suppresses the setup CTAs', async () => {
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( {} );
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.receiveQueuedNotifications( [], NOTIFICATION_GROUPS.DEFAULT );

		await expect( callRequirement() ).resolves.toBe( true );
	} );

	it( 'resolves false when the initial setup notification timeout is dismissed', async () => {
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [
				INITIAL_SETUP_NOTIFICATION_TIMEOUT_SLUG,
			] );
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( {} );
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.receiveQueuedNotifications( [], NOTIFICATION_GROUPS.DEFAULT );

		await expect( callRequirement() ).resolves.toBe( false );
	} );

	// The `await` is the only thing this adds over `shouldHideSetupCTAs`: both
	// selectors it reads report `undefined` until they resolve, which reads as
	// "nothing to hide" and would let the overlay through on the very load it is
	// meant to stay off.
	it( 'waits for the dismissed items to arrive before deciding', async () => {
		// A delayed response is the whole point: read synchronously, the store
		// still says nothing is dismissed, so an unawaited check would resolve
		// `true` and let the overlay through.
		// `get`, not `getOnce`: the synchronous read below starts the resolver,
		// so the endpoint is asked for twice.
		fetchMock.get(
			new RegExp( '^/google-site-kit/v1/core/user/data/dismissed-items' ),
			() =>
				new Promise( ( resolve ) =>
					setTimeout(
						() =>
							resolve( {
								body: [
									INITIAL_SETUP_NOTIFICATION_TIMEOUT_SLUG,
								],
								status: 200,
							} ),
						50
					)
				)
		);
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( {} );
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.receiveQueuedNotifications( [], NOTIFICATION_GROUPS.DEFAULT );
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.receiveQueuedNotifications( [], NOTIFICATION_GROUPS.SETUP_MODALS );
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.finishResolution( 'getQueuedNotifications', [
				VIEW_CONTEXT_MAIN_DASHBOARD,
				NOTIFICATION_GROUPS.SETUP_MODALS,
			] );

		expect(
			shouldHideSetupCTAs(
				registry.select as Select,
				VIEW_CONTEXT_MAIN_DASHBOARD
			)
		).toBe( false );

		await expect( callRequirement() ).resolves.toBe( false );
	} );

	it( 'resolves false while a setup modal is queued', async () => {
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( {} );
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.receiveQueuedNotifications( [], NOTIFICATION_GROUPS.DEFAULT );
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.receiveQueuedNotifications(
				[ { id: 'feature_discovery_callout_notification' } ],
				NOTIFICATION_GROUPS.SETUP_MODALS
			);
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.finishResolution( 'getQueuedNotifications', [
				VIEW_CONTEXT_MAIN_DASHBOARD,
				NOTIFICATION_GROUPS.SETUP_MODALS,
			] );

		await expect( callRequirement() ).resolves.toBe( false );
	} );
} );

describe( 'requireNoSetupHeaderNotification', () => {
	let registry: ReturnType< typeof createTestRegistry >;

	function callRequirement() {
		return requireNoSetupHeaderNotification()(
			registry as never,
			VIEW_CONTEXT_MAIN_DASHBOARD
		);
	}

	function receiveHeaderQueue( ids: string[] ) {
		registry.dispatch( CORE_NOTIFICATIONS ).receiveQueuedNotifications(
			ids.map( ( id ) => ( { id } ) ),
			NOTIFICATION_GROUPS.DEFAULT
		);
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.finishResolution( 'getQueuedNotifications', [
				VIEW_CONTEXT_MAIN_DASHBOARD,
				NOTIFICATION_GROUPS.DEFAULT,
			] );
	}

	beforeEach( () => {
		registry = createTestRegistry();
	} );

	it( 'resolves true when the header queue is empty', async () => {
		receiveHeaderQueue( [] );

		await expect( callRequirement() ).resolves.toBe( true );
	} );

	it( 'resolves false when activate-analytics-notification is first in the header queue', async () => {
		receiveHeaderQueue( [ 'activate-analytics-notification' ] );

		await expect( callRequirement() ).resolves.toBe( false );
	} );

	it( 'resolves false when an incomplete setup reminder is first in the header queue', async () => {
		receiveHeaderQueue( [
			getFeatureIncompleteSetupReminderKey( 'newsletter-signup' ),
		] );

		await expect( callRequirement() ).resolves.toBe( false );
	} );

	it( 'resolves true when another notification is first in the header queue', async () => {
		receiveHeaderQueue( [ 'some-other-notification' ] );

		await expect( callRequirement() ).resolves.toBe( true );
	} );
} );
