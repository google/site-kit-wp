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
