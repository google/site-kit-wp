/**
 * ConnectMoreServicesNotification component tests.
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
import fetchMock from 'fetch-mock';

/**
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_NOTIFICATIONS } from '@/js/googlesitekit/notifications/datastore/constants';
import { DEFAULT_NOTIFICATIONS } from '@/js/googlesitekit/notifications/register-defaults';
import { withNotificationComponentProps } from '@/js/googlesitekit/notifications/util/component-props';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { MODULE_SLUG_SEARCH_CONSOLE } from '@/js/modules/search-console/constants';
import { MODULES_SEARCH_CONSOLE } from '@/js/modules/search-console/datastore/constants';
import * as tracking from '@/js/util/tracking';
import { mockLocation } from '@tests/js/mock-browser-utils';
import { dismissItemEndpoint } from '@tests/js/mock-dismiss-item-endpoints';
import {
	createTestRegistry,
	fireEvent,
	freezeFetch,
	muteFetch,
	provideGatheringDataState,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	render,
} from '@tests/js/test-utils';
import ConnectMoreServicesNotification from './ConnectMoreServicesNotification';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

const CONNECT_MORE_SERVICES_NOTIFICATION_SLUG =
	'connect-more-services-notification';

describe( 'ConnectMoreServicesNotification', () => {
	let registry: Registry;

	mockLocation();

	const ConnectMoreServicesNotificationComponent =
		withNotificationComponentProps(
			CONNECT_MORE_SERVICES_NOTIFICATION_SLUG
		)( ConnectMoreServicesNotification );

	const notification =
		DEFAULT_NOTIFICATIONS[ CONNECT_MORE_SERVICES_NOTIFICATION_SLUG ];

	beforeEach( () => {
		registry = createTestRegistry();

		provideUserAuthentication( registry );
		provideSiteInfo( registry, {
			connectMoreServicesURL: 'https://example.com/connect',
		} );

		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

		registry
			.dispatch( CORE_NOTIFICATIONS )
			.registerNotification(
				CONNECT_MORE_SERVICES_NOTIFICATION_SLUG,
				notification
			);
	} );

	afterEach( () => {
		mockTrackEvent.mockClear();
	} );

	describe( 'component behaviour', () => {
		beforeEach( () => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveIsDataAvailableOnLoad( true );
			registry
				.dispatch( MODULES_SEARCH_CONSOLE )
				.receiveIsDataAvailableOnLoad( true );
		} );

		it( 'should render correctly', () => {
			provideGatheringDataState( registry, {
				[ MODULE_SLUG_ANALYTICS_4 ]: false,
				[ MODULE_SLUG_SEARCH_CONSOLE ]: false,
			} );

			const { container, getByRole, getByText } = render(
				<ConnectMoreServicesNotificationComponent />,
				{ registry }
			);

			expect( container ).toMatchSnapshot();

			expect(
				getByText(
					'Boost your site’s performance by enhancing your dashboard'
				)
			).toBeInTheDocument();

			expect(
				getByRole( 'button', { name: 'Connect more services' } )
			).toBeInTheDocument();

			expect(
				getByRole( 'button', { name: 'Maybe later' } )
			).toBeInTheDocument();
		} );

		it( 'should show a tooltip when the "Maybe later" button is clicked', () => {
			provideGatheringDataState( registry, {
				[ MODULE_SLUG_ANALYTICS_4 ]: false,
				[ MODULE_SLUG_SEARCH_CONSOLE ]: false,
			} );

			fetchMock.postOnce( dismissItemEndpoint, {
				body: {
					[ CONNECT_MORE_SERVICES_NOTIFICATION_SLUG ]: {
						expires: 0,
						count: 1,
					},
				},
			} );

			const { getByRole } = render(
				<ConnectMoreServicesNotificationComponent />,
				{ registry }
			);

			fireEvent.click( getByRole( 'button', { name: 'Maybe later' } ) );

			const tooltip = registry
				.select( CORE_UI )
				.getValue( 'admin-screen-tooltip' );

			expect( tooltip ).toEqual( {
				isTooltipVisible: true,
				tooltipSlug: CONNECT_MORE_SERVICES_NOTIFICATION_SLUG,
				title: 'You can always set up additional services from Settings later',
				dismissLabel: 'Got it',
			} );
		} );

		it( 'should redirect to the "connect more services" URL when the "Connect more services" button is clicked', () => {
			provideGatheringDataState( registry, {
				[ MODULE_SLUG_ANALYTICS_4 ]: false,
				[ MODULE_SLUG_SEARCH_CONSOLE ]: false,
			} );

			fetchMock.postOnce( dismissItemEndpoint, {
				body: {
					[ CONNECT_MORE_SERVICES_NOTIFICATION_SLUG ]: {
						expires: 0,
						count: 1,
					},
				},
			} );

			const { getByRole } = render(
				<ConnectMoreServicesNotificationComponent />,
				{ registry }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Connect more services' } )
			);

			expect( global.location.assign ).toHaveBeenCalledWith(
				'http://example.com/wp-admin/admin.php?page=googlesitekit-settings#connect-more-services'
			);
		} );
	} );

	describe( 'checkRequirements', () => {
		beforeEach( () => {
			// The notification is only for sites with Analytics connected.
			provideModules( registry, [
				{
					slug: MODULE_SLUG_ANALYTICS_4,
					active: true,
					connected: true,
				},
				{
					slug: MODULE_SLUG_SEARCH_CONSOLE,
					active: true,
					connected: true,
				},
			] );

			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/analytics-4/data/data-available'
				)
			);
			muteFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/search-console/data/data-available'
				)
			);
		} );

		it( 'is active when the Search Console and Analytics modules are not in the gathering data state and the user is authenticated', async () => {
			provideGatheringDataState( registry, {
				[ MODULE_SLUG_ANALYTICS_4 ]: false,
				[ MODULE_SLUG_SEARCH_CONSOLE ]: false,
			} );
			provideUserAuthentication( registry );

			const isActive = await notification.checkRequirements( registry );
			expect( isActive ).toBe( true );
		} );

		it( 'is not active when the Search Console module is not in the gathering data state and the Analytics module is in the gathering data state and the user is authenticated', async () => {
			await registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveIsGatheringData( true );

			provideGatheringDataState( registry, {
				[ MODULE_SLUG_SEARCH_CONSOLE ]: false,
			} );
			provideUserAuthentication( registry );

			const isActive = await notification.checkRequirements( registry );
			expect( isActive ).toBe( false );
		} );

		it( 'is not active when the Search Console module is not in the gathering data state and the Analytics module is in the gathering data state and the user is not authenticated', async () => {
			await registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveIsGatheringData( true );

			provideGatheringDataState( registry, {
				[ MODULE_SLUG_SEARCH_CONSOLE ]: false,
			} );
			provideUserAuthentication( registry, { authenticated: false } );

			const isActive = await notification.checkRequirements( registry );
			expect( isActive ).toBe( false );
		} );

		it( 'is not active when the Search Console module is in the gathering data state and the Analytics module is not in the gathering data state and the user is authenticated', async () => {
			provideGatheringDataState( registry, {
				[ MODULE_SLUG_SEARCH_CONSOLE ]: true,
				[ MODULE_SLUG_ANALYTICS_4 ]: false,
			} );
			provideUserAuthentication( registry );

			const isActive = await notification.checkRequirements( registry );
			expect( isActive ).toBe( false );
		} );

		it( 'is not active when the Search Console and Analytics modules are not in the gathering data state and the user is not authenticated', async () => {
			provideGatheringDataState( registry, {
				[ MODULE_SLUG_SEARCH_CONSOLE ]: false,
				[ MODULE_SLUG_ANALYTICS_4 ]: false,
			} );

			provideUserAuthentication( registry, { authenticated: false } );

			const isActive = await notification.checkRequirements( registry );
			expect( isActive ).toBe( false );
		} );

		it( 'is not active when the Search Console module is in the gathering data state and the Analytics module is not in the gathering data state and the user is not authenticated', async () => {
			provideGatheringDataState( registry, {
				[ MODULE_SLUG_ANALYTICS_4 ]: false,
				[ MODULE_SLUG_SEARCH_CONSOLE ]: true,
			} );

			provideUserAuthentication( registry, { authenticated: false } );

			const isActive = await notification.checkRequirements( registry );
			expect( isActive ).toBe( false );
		} );

		it.each( [
			[ 'active but not connected', { active: true, connected: false } ],
			[ 'not active', { active: false, connected: false } ],
		] )(
			'is not active when the Analytics module is %s, without requesting an Analytics report',
			async ( _, analyticsState ) => {
				provideModules( registry, [
					{ slug: MODULE_SLUG_ANALYTICS_4, ...analyticsState },
					{
						slug: MODULE_SLUG_SEARCH_CONSOLE,
						active: true,
						connected: true,
					},
				] );
				provideGatheringDataState( registry, {
					[ MODULE_SLUG_SEARCH_CONSOLE ]: false,
				} );
				provideUserAuthentication( registry );

				const isActive = await notification.checkRequirements(
					registry
				);

				expect( isActive ).toBe( false );
				expect( fetchMock ).not.toHaveFetched(
					new RegExp(
						'^/google-site-kit/v1/modules/analytics-4/data/report'
					)
				);
			}
		);
	} );

	describe( 'GA event tracking', () => {
		beforeEach( () => {
			registry
				.dispatch( CORE_UI )
				.setValue(
					'notification/connect-more-services-notification/viewed',
					true
				);
			freezeFetch( dismissItemEndpoint );
		} );

		it( 'should track the `view_notification` event when viewed', () => {
			render( <ConnectMoreServicesNotificationComponent />, {
				registry,
				viewContext: 'test-context',
			} );

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'test-context_connect-more-services-notification',
				'view_notification',
				undefined,
				undefined
			);
		} );

		it( 'should track the `dismiss_notification` event when `Maybe later` is clicked', async () => {
			const { waitForRegistry, getByRole } = render(
				<ConnectMoreServicesNotificationComponent />,
				{
					registry,
					viewContext: 'test-context',
				}
			);

			mockTrackEvent.mockClear();

			fireEvent.click( getByRole( 'button', { name: 'Maybe later' } ) );

			await waitForRegistry();

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'test-context_connect-more-services-notification',
				'dismiss_notification',
				undefined,
				undefined
			);
		} );

		it( 'should track the `confirm_notification` event when `Connect more services` is clicked', () => {
			const { getByRole } = render(
				<ConnectMoreServicesNotificationComponent />,
				{
					registry,
					viewContext: 'test-context',
				}
			);

			mockTrackEvent.mockClear();

			fireEvent.click(
				getByRole( 'button', { name: 'Connect more services' } )
			);

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'test-context_connect-more-services-notification',
				'confirm_notification',
				undefined,
				undefined
			);
		} );
	} );
} );
