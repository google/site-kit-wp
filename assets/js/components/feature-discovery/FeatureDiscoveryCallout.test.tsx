/**
 * FeatureDiscoveryCallout component tests.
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
 * External dependencies
 */
import { waitFor } from '@testing-library/react';

/**
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import { FEATURE_DISCOVERY_VISITED_ITEM_SLUG } from '@/js/components/feature-discovery/constants';
import { FEATURES_MENU_BUTTON_CLASS } from '@/js/components/FeaturesMenu/constants';
import Notifications from '@/js/components/notifications/Notifications';
import { VIEW_CONTEXT_MAIN_DASHBOARD } from '@/js/googlesitekit/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import {
	CORE_USER,
	PERMISSION_MANAGE_OPTIONS,
} from '@/js/googlesitekit/datastore/user/constants';
import {
	NOTIFICATION_AREAS,
	NOTIFICATION_GROUPS,
} from '@/js/googlesitekit/notifications/constants';
import { CORE_NOTIFICATIONS } from '@/js/googlesitekit/notifications/datastore/constants';
import { DEFAULT_NOTIFICATIONS } from '@/js/googlesitekit/notifications/register-defaults';
import * as tracking from '@/js/util/tracking';
import { mockSurveyEndpoints } from '@tests/js/mock-survey-endpoints';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideSiteInfo,
	provideUserAuthentication,
	render,
} from '@tests/js/test-utils';
import { FEATURE_DISCOVERY_CALLOUT_NOTIFICATION } from './FeatureDiscoveryCallout';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

const fetchDismissItem = new RegExp(
	'^/google-site-kit/v1/core/user/data/dismiss-item'
);
const fetchGetDismissedItems = new RegExp(
	'^/google-site-kit/v1/core/user/data/dismissed-items'
);

describe( 'FeatureDiscoveryCallout', () => {
	const notification =
		DEFAULT_NOTIFICATIONS[ FEATURE_DISCOVERY_CALLOUT_NOTIFICATION ];

	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideSiteInfo( registry );
		provideUserAuthentication( registry );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( {} );
		registry.dispatch( CORE_USER ).receiveGetCapabilities( {
			[ PERMISSION_MANAGE_OPTIONS ]: true,
		} );
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.registerNotification(
				FEATURE_DISCOVERY_CALLOUT_NOTIFICATION,
				notification
			);
	} );

	afterEach( () => {
		fetchMock.reset();
		mockTrackEvent.mockClear();
		document
			.querySelectorAll(
				`.googlesitekit-add-features-button, .${ FEATURES_MENU_BUTTON_CLASS }`
			)
			.forEach( ( element ) => element.remove() );
	} );

	function renderNotifications() {
		return render(
			<Notifications
				areaSlug={ NOTIFICATION_AREAS.OVERLAYS }
				groupID={ NOTIFICATION_GROUPS.SETUP_MODALS }
			/>,
			{
				features: [ 'featureDiscoveryHub' ],
				registry,
				viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
			}
		);
	}

	it( 'renders the callout content', async () => {
		mockSurveyEndpoints();

		const { container, getByText, waitForRegistry } = renderNotifications();

		await waitForRegistry();

		expect(
			getByText( 'Unlock more Site Kit features' )
		).toBeInTheDocument();
		expect(
			getByText(
				'Discover new ways to earn revenue, understand your visitors, and improve your visibility in Search, all in one place.'
			)
		).toBeInTheDocument();
		expect( getByText( 'Got it' ) ).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-feature-discovery-callout svg'
			)
		).toBeInTheDocument();
	} );

	it( 'anchors the callout to the Add features button when present', async () => {
		mockSurveyEndpoints();

		const addFeaturesButton = document.createElement( 'button' );
		addFeaturesButton.className = 'googlesitekit-add-features-button';
		document.body.appendChild( addFeaturesButton );

		const { container, waitForRegistry } = renderNotifications();

		await waitForRegistry();

		expect(
			container.querySelector( '.googlesitekit-popper-root' )
		).toBeInTheDocument();
		expect(
			container.querySelector( '.googlesitekit-overlay-card--anchored' )
		).toBeInTheDocument();

		addFeaturesButton.remove();
	} );

	it( 'anchors the callout to the features menu button when only the collapsed header trigger is present', async () => {
		mockSurveyEndpoints();

		const featuresMenuButton = document.createElement( 'button' );
		featuresMenuButton.className = FEATURES_MENU_BUTTON_CLASS;
		document.body.appendChild( featuresMenuButton );

		const { container, waitForRegistry } = renderNotifications();

		await waitForRegistry();

		expect(
			container.querySelector( '.googlesitekit-popper-root' )
		).toBeInTheDocument();
		expect(
			container.querySelector( '.googlesitekit-overlay-card--anchored' )
		).toBeInTheDocument();

		featuresMenuButton.remove();
	} );

	it( 'dismisses the notification when the Got it button is clicked', async () => {
		fetchMock.getOnce( fetchGetDismissedItems, { body: [] } );
		fetchMock.postOnce( fetchDismissItem, {
			body: [ FEATURE_DISCOVERY_CALLOUT_NOTIFICATION ],
		} );
		mockSurveyEndpoints();

		const { getByRole, waitForRegistry } = renderNotifications();

		await waitForRegistry();

		act( () => {
			fireEvent.click( getByRole( 'button', { name: /got it/i } ) );
		} );

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched(
				fetchDismissItem,
				expect.objectContaining( {
					body: {
						data: {
							slug: FEATURE_DISCOVERY_CALLOUT_NOTIFICATION,
							expiration: 0,
						},
					},
				} )
			)
		);
	} );

	it( 'does not render once dismissed', async () => {
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [
				FEATURE_DISCOVERY_CALLOUT_NOTIFICATION,
			] );

		const { queryByText, waitForRegistry } = renderNotifications();

		await waitForRegistry();

		expect(
			queryByText( 'Unlock more Site Kit features' )
		).not.toBeInTheDocument();
	} );

	describe( 'checkRequirements', () => {
		it( 'is active when the user has not visited the hub', async () => {
			const isActive = await notification.checkRequirements(
				registry,
				VIEW_CONTEXT_MAIN_DASHBOARD
			);

			expect( isActive ).toBe( true );
		} );

		it( 'is not active once the user has visited the hub', async () => {
			registry
				.dispatch( CORE_USER )
				.receiveGetDismissedItems( [
					FEATURE_DISCOVERY_VISITED_ITEM_SLUG,
				] );

			const isActive = await notification.checkRequirements(
				registry,
				VIEW_CONTEXT_MAIN_DASHBOARD
			);

			expect( isActive ).toBe( false );
		} );
	} );

	describe( 'GA event tracking', () => {
		const expectedCategory = `${ VIEW_CONTEXT_MAIN_DASHBOARD }_feature-discovery-callout-notification`;

		it( 'should track the view_notification event once the callout is in view', async () => {
			mockSurveyEndpoints();

			const { waitForRegistry } = renderNotifications();

			await waitForRegistry();

			expect( mockTrackEvent ).not.toHaveBeenCalledWith(
				expectedCategory,
				'view_notification',
				undefined,
				undefined
			);

			// Mark the callout as viewed, as its observer does once it has been
			// in view.
			act( () => {
				registry
					.dispatch( CORE_UI )
					.setValue(
						`notification/${ FEATURE_DISCOVERY_CALLOUT_NOTIFICATION }/viewed`,
						true
					);
			} );

			await waitFor( () =>
				expect( mockTrackEvent ).toHaveBeenCalledWith(
					expectedCategory,
					'view_notification',
					undefined,
					undefined
				)
			);
		} );

		it( 'should track the dismiss_notification event when the Got it button is clicked', async () => {
			fetchMock.getOnce( fetchGetDismissedItems, { body: [] } );

			fetchMock.postOnce( fetchDismissItem, {
				body: [ FEATURE_DISCOVERY_CALLOUT_NOTIFICATION ],
			} );

			mockSurveyEndpoints();

			const { getByRole, waitForRegistry } = renderNotifications();

			await waitForRegistry();

			act( () => {
				fireEvent.click( getByRole( 'button', { name: /got it/i } ) );
			} );

			await waitFor( () =>
				expect( mockTrackEvent ).toHaveBeenCalledWith(
					expectedCategory,
					'dismiss_notification',
					undefined,
					undefined
				)
			);
		} );
	} );
} );
