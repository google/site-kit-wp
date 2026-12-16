/**
 * RRMSetupSuccessSubtleNotification component tests.
 *
 * Site Kit by Google, Copyright 2024 Google LLC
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
import { mocked } from 'jest-mock';

/**
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import { VIEW_CONTEXT_MAIN_DASHBOARD } from '@/js/googlesitekit/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	NOTIFICATION_AREAS,
	NOTIFICATION_GROUPS,
} from '@/js/googlesitekit/notifications/constants';
import { CORE_NOTIFICATIONS } from '@/js/googlesitekit/notifications/datastore/constants';
import { withNotificationComponentProps } from '@/js/googlesitekit/notifications/util/component-props';
import useQueryArg from '@/js/hooks/useQueryArg';
import {
	MODULE_SLUG_READER_REVENUE_MANAGER,
	RRM_POLICY_VIOLATION_EXTREME_NOTIFICATION_ID,
	RRM_POLICY_VIOLATION_MODERATE_HIGH_NOTIFICATION_ID,
} from '@/js/modules/reader-revenue-manager/constants';
import * as fixtures from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	ACTIVE_POLICY_VIOLATION_STATES,
	CONTENT_POLICY_STATES,
	MODULES_READER_REVENUE_MANAGER,
	PENDING_POLICY_VIOLATION_STATES,
	PUBLICATION_ONBOARDING_STATES,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { DAY_IN_SECONDS } from '@/js/util';
import * as tracking from '@/js/util/tracking';
import { dismissItemEndpoint } from '@tests/js/mock-dismiss-item-endpoints';
import {
	act,
	createTestRegistry,
	fireEvent,
	muteFetch,
	provideModules,
	provideUserInfo,
	render,
	waitFor,
} from '@tests/js/test-utils';
import RRMSetupSuccessSubtleNotification from '.';

jest.mock( '../../../../../hooks/useQueryArg' );
const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

const {
	ONBOARDING_COMPLETE,
	PENDING_VERIFICATION,
	ONBOARDING_ACTION_REQUIRED,
	UNSPECIFIED,
} = PUBLICATION_ONBOARDING_STATES;

const id = 'setup-success-notification-rrm';

const NotificationWithComponentProps = withNotificationComponentProps( id )(
	RRMSetupSuccessSubtleNotification
);

describe( 'RRMSetupSuccessSubtleNotification', () => {
	let registry: Registry;

	const invalidPublicationOnboardingStates = [ UNSPECIFIED ];

	const publicationStatesData = [
		[
			ONBOARDING_COMPLETE,
			'Manage CTAs',
			'Got it',
			'Success! Your Reader Revenue Manager account is set up',
		],
		[
			PENDING_VERIFICATION,
			'Check publication status',
			'Got it',
			'Your Reader Revenue Manager account was successfully set up!',
		],
		[
			ONBOARDING_ACTION_REQUIRED,
			'Complete publication setup',
			'Got it',
			'Your Reader Revenue Manager account was successfully set up, but your publication still requires further setup in Reader Revenue Manager.',
		],
	];

	const publicationsEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/reader-revenue-manager/data/publications'
	);

	const syncOnboardingStateEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/reader-revenue-manager/data/sync-publication-onboarding-state'
	);

	const setValueMock = jest.fn();

	beforeEach( () => {
		registry = createTestRegistry();

		provideUserInfo( registry );
		provideModules( registry, [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active: true,
				connected: true,
			},
		] );

		// `useQueryArg` is generic over the query arg value, so its mock
		// implementation is cast to the hook's own signature.
		mocked( useQueryArg ).mockImplementation( ( ( arg: string ) => {
			switch ( arg ) {
				case 'notification':
					return [ 'authentication_success', setValueMock ];
				case 'slug':
					return [ MODULE_SLUG_READER_REVENUE_MANAGER, setValueMock ];
				default:
					return [ null, setValueMock ];
			}
		} ) as unknown as typeof useQueryArg );

		// Provide fallback for `window.open`.
		global.open = jest.fn();
	} );

	afterEach( () => {
		setValueMock.mockClear();
		mocked( useQueryArg ).mockClear();
		mocked( global.open ).mockClear();
	} );

	it.each( invalidPublicationOnboardingStates )(
		'should not render a notification when the publication onboarding state is %s',
		( onboardingState ) => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setPublicationOnboardingState( onboardingState );

			const { container } = render( <NotificationWithComponentProps />, {
				registry,
				viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
			} );

			expect( container ).toBeEmptyDOMElement();
		}
	);

	it.each( publicationStatesData )(
		'should render a notification when the publication onboarding state is %s',
		( onboardingState, ctaText, dismissText, message ) => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setPublicationOnboardingState( onboardingState );

			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setPublicationID( 'ABCDEFGH' );

			const { container, getByText } = render(
				<NotificationWithComponentProps />,
				{
					registry,
					viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
				}
			);

			expect( container ).not.toBeEmptyDOMElement();

			const messageElement = getByText( message );
			expect( messageElement ).toBeInTheDocument();

			const ctaElement = getByText( ctaText );
			expect( ctaElement ).toBeInTheDocument();

			const dismissElement = getByText( dismissText );
			expect( dismissElement ).toBeInTheDocument();
		}
	);

	it.each( publicationStatesData )(
		'should dismiss the notification when the onboarding state is %s with CTA text %s and the dismiss CTA %s is clicked',
		async ( onboardingState, ctaText, dismissText ) => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setPublicationOnboardingState( onboardingState );

			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setPublicationID( 'ABCDEFGH' );

			await registry
				.dispatch( CORE_NOTIFICATIONS )
				.registerNotification( id, {
					Component: NotificationWithComponentProps,
					areaSlug: NOTIFICATION_AREAS.DASHBOARD_TOP,
					viewContexts: [ 'mainDashboard' ],
					isDismissible: false,
				} );

			await registry
				.dispatch( CORE_NOTIFICATIONS )
				.receiveQueuedNotifications(
					[ { id } ],
					NOTIFICATION_GROUPS.DEFAULT
				);

			const { container, getByText } = render(
				<NotificationWithComponentProps />,
				{
					registry,
					viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
				}
			);

			expect( container ).not.toBeEmptyDOMElement();

			const dismissElement = getByText( dismissText );
			expect( dismissElement ).toBeInTheDocument();

			act( () => {
				fireEvent.click( dismissElement );
			} );

			expect( setValueMock ).toHaveBeenCalledTimes( 2 );
			expect( setValueMock ).toHaveBeenCalledWith( undefined );
		}
	);

	it( 'should sync onboarding state when the window is refocused 15 seconds after clicking the CTA', async () => {
		jest.useFakeTimers();

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( {
				publicationID: 'QRSTUVWX',
				publicationOnboardingState: ONBOARDING_ACTION_REQUIRED,
				publicationOnboardingStateChanged: false,
			} );

		fetchMock.getOnce( publicationsEndpoint, {
			body: fixtures.publications,
			status: 200,
		} );

		fetchMock.postOnce( syncOnboardingStateEndpoint, () => {
			return {
				body: {
					publicationID: 'QRSTUVWX',
					publicationOnboardingState: ONBOARDING_COMPLETE,
				},
				status: 200,
			};
		} );

		const { getByText, queryByText } = render(
			<NotificationWithComponentProps />,
			{
				registry,
				viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
			}
		);

		// Verify that the message relevant to the ONBOARDING_ACTION_REQUIRED
		// state is displayed.
		expect(
			getByText(
				'Your Reader Revenue Manager account was successfully set up, but your publication still requires further setup in Reader Revenue Manager.'
			)
		).toBeInTheDocument();

		// Verify that the message relevant to the ONBOARDING_COMPLETE
		// state is not displayed.
		expect(
			queryByText(
				'Success! Your Reader Revenue Manager account is set up'
			)
		).not.toBeInTheDocument();

		act( () => {
			fireEvent.click( getByText( 'Complete publication setup' ) );
		} );

		act( () => {
			global.window.dispatchEvent( new Event( 'blur' ) );
		} );

		act( () => {
			jest.advanceTimersByTime( 15000 );
		} );

		act( () => {
			global.window.dispatchEvent( new Event( 'focus' ) );
		} );

		// Allow microtasks to flush after triggering the focus event
		await act( async () => {
			await jest.runAllTimersAsync();
		} );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetched( syncOnboardingStateEndpoint );
		} );

		// Verify that the onboarding state has been synced.
		expect(
			registry
				.select( MODULES_READER_REVENUE_MANAGER )
				.getPublicationOnboardingState()
		).toBe( ONBOARDING_COMPLETE );

		// Verify that the message relevant to the ONBOARDING_COMPLETE
		// state is displayed.
		expect(
			getByText(
				'Success! Your Reader Revenue Manager account is set up'
			)
		).toBeInTheDocument();

		// Verify that the message relevant to the ONBOARDING_ACTION_REQUIRED
		// state is not displayed.
		expect(
			queryByText(
				'Your Reader Revenue Manager account was successfully set up, but your publication still requires further setup in Reader Revenue Manager.'
			)
		).not.toBeInTheDocument();
	} );

	type NotificationContentTestCase = [
		string,
		{
			paymentOption: string;
			productID?: string;
			productIDs?: string[];
		},
		{
			title: string;
			description: string;
			ctaText: string;
		}
	];

	const notificationContent: NotificationContentTestCase[] = [
		[
			'subscription model with product ID set',
			{
				paymentOption: 'subscriptions',
				productID: 'product-1',
			},
			{
				title: 'Success! Your Reader Revenue Manager account is set up',
				description:
					'You can edit your settings and select which of your site’s pages will include a subscription CTA.',
				ctaText: 'Manage CTAs',
			},
		],
		[
			'subscription model with product ID not set',
			{
				paymentOption: 'subscriptions',
				productID: 'openaccess',
			},
			{
				title: 'Success! Your Reader Revenue Manager account is set up',
				description:
					'You can edit your settings to manage product IDs and select which of your site’s pages will include a subscription CTA.',
				ctaText: 'Manage CTAs',
			},
		],
		[
			'contribution model with no available product IDs',
			{
				paymentOption: 'contributions',
				productIDs: [],
				productID: 'openaccess',
			},
			{
				title: 'Success! Your Reader Revenue Manager account is set up',
				description:
					'You can edit your settings and select which of your site’s pages will include a contribution CTA.',
				ctaText: 'Manage CTAs',
			},
		],
		[
			'contribution model with available product IDs but no product ID set',
			{
				paymentOption: 'contributions',
				productIDs: [ 'product-1', 'product-2' ],
				productID: 'openaccess',
			},
			{
				title: 'Success! Your Reader Revenue Manager account is set up',
				description:
					'You can edit your settings to manage product IDs and select which of your site’s pages will include a contribution CTA.',
				ctaText: 'Manage CTAs',
			},
		],
		[
			'contribution model with available product IDs and a product ID set',
			{
				paymentOption: 'contributions',
				productIDs: [ 'product-1', 'product-2' ],
				productID: 'product-1',
			},
			{
				title: 'Success! Your Reader Revenue Manager account is set up',
				description:
					'You can edit your settings and select which of your site’s pages will include a contribution CTA.',
				ctaText: 'Manage CTAs',
			},
		],
		[
			'non-monetization model',
			{
				paymentOption: 'noPayment',
				productIDs: [],
				productID: 'openaccess',
			},
			{
				title: 'Success! Your Reader Revenue Manager account is set up',
				description:
					'Explore Reader Revenue Manager’s additional features, such as paywalls, subscriptions, and contributions.',
				ctaText: 'Get started',
			},
		],
	];

	it.each( notificationContent )(
		'should render appropriate content for %s',
		( _model, settings, { title, description, ctaText } ) => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					...settings,
					publicationOnboardingState: ONBOARDING_COMPLETE,
				} );

			const { getByText } = render( <NotificationWithComponentProps />, {
				registry,
				viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
			} );

			expect( getByText( title ) ).toBeInTheDocument();
			expect( getByText( description ) ).toBeInTheDocument();
			expect( getByText( ctaText ) ).toBeInTheDocument();
		}
	);

	it( 'should link "Learn more" to the locale-aware support page for the non-monetization model', () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( {
				paymentOption: 'noPayment',
				productIDs: [],
				productID: 'openaccess',
				publicationOnboardingState: ONBOARDING_COMPLETE,
			} );

		const { getByRole } = render( <NotificationWithComponentProps />, {
			registry,
			viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
		} );

		expect( getByRole( 'link', { name: /Learn more/ } ) ).toHaveAttribute(
			'href',
			'https://support.google.com/news/publisher-center/answer/12813936?hl=en-US'
		);
	} );

	const policyViolationStatesData = [
		[
			CONTENT_POLICY_STATES.CONTENT_POLICY_VIOLATION_GRACE_PERIOD,
			'View violations',
			'Your account is linked, but your site has content that doesn’t follow the rules for Reader Revenue Manager. To keep your Reader Revenue Manager account active and CTAs public, you must resolve all policy violations.',
		],
		[
			CONTENT_POLICY_STATES.CONTENT_POLICY_ORGANIZATION_VIOLATION_GRACE_PERIOD,
			'View violations',
			'Your account is linked, but your site has content that doesn’t follow the rules for Reader Revenue Manager. To keep your Reader Revenue Manager account active and CTAs public, you must resolve all policy violations.',
		],
		[
			CONTENT_POLICY_STATES.CONTENT_POLICY_VIOLATION_ACTIVE,
			'View violations',
			'Your account is connected but currently restricted because your site has content that doesn’t follow the rules for Reader Revenue Manager. To keep your Reader Revenue Manager account active and CTAs public, you must resolve all policy violations.',
		],
		[
			CONTENT_POLICY_STATES.CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE,
			'View violations',
			'Your account is connected but currently restricted because your site has content that doesn’t follow the rules for Reader Revenue Manager. To keep your Reader Revenue Manager account active and CTAs public, you must resolve all policy violations.',
		],
		[
			CONTENT_POLICY_STATES.CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE_IMMEDIATE,
			'Learn more',
			'Your account is connected but currently restricted because your site has content that doesn’t follow the rules for Reader Revenue Manager. To keep your Reader Revenue Manager account active and CTAs public, you must resolve all policy violations.',
		],
	];

	describe.each( policyViolationStatesData )(
		'for a publication with content policy state %s',
		( contentPolicyState, expectedCTALabel, expectedMessage ) => {
			beforeEach( () => {
				muteFetch( dismissItemEndpoint );
			} );

			it( 'should render the correct notification', () => {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( {
						publicationOnboardingState: ONBOARDING_COMPLETE,
						paymentOption: 'subscriptions',
						productID: 'basic',
						contentPolicyState,
						policyInfoLink: 'https://example.com/policy',
					} );

				const { getByRole, getByText } = render(
					<NotificationWithComponentProps />,
					{
						registry,
						viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
					}
				);

				expect(
					getByText(
						'Reader Revenue Manager is connected, but action is required'
					)
				).toBeInTheDocument();

				expect( getByText( expectedMessage ) ).toBeInTheDocument();

				expect(
					getByRole( 'button', {
						name: new RegExp( expectedCTALabel ),
					} )
				).toBeInTheDocument();
			} );

			it( 'should dismiss the notification when dismiss button is clicked', async () => {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( {
						publicationOnboardingState: ONBOARDING_COMPLETE,
						paymentOption: 'subscriptions',
						productID: 'basic',
						contentPolicyState,
						policyInfoLink: 'https://example.com/policy',
					} );

				await registry
					.dispatch( CORE_NOTIFICATIONS )
					.registerNotification( id, {
						Component: NotificationWithComponentProps,
						areaSlug: NOTIFICATION_AREAS.DASHBOARD_TOP,
						viewContexts: [ 'mainDashboard' ],
						isDismissible: false,
					} );

				await registry
					.dispatch( CORE_NOTIFICATIONS )
					.receiveQueuedNotifications(
						[ { id } ],
						NOTIFICATION_GROUPS.DEFAULT
					);

				const { getByRole } = render(
					<NotificationWithComponentProps />,
					{
						registry,
						viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
					}
				);

				fireEvent.click(
					getByRole( 'button', {
						name: 'Got it',
					} )
				);

				expect( setValueMock ).toHaveBeenCalledTimes( 2 );
				expect( setValueMock ).toHaveBeenCalledWith( undefined );
			} );

			it( 'should proactively dismiss the respective policy violation notification when the notification is viewed', async () => {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( {
						publicationOnboardingState: ONBOARDING_COMPLETE,
						paymentOption: 'subscriptions',
						productID: 'basic',
						contentPolicyState,
						policyInfoLink: 'https://example.com/policy',
					} );

				await registry
					.dispatch( CORE_NOTIFICATIONS )
					.registerNotification( id, {
						Component: NotificationWithComponentProps,
						areaSlug: NOTIFICATION_AREAS.DASHBOARD_TOP,
						viewContexts: [ 'mainDashboard' ],
						isDismissible: false,
					} );

				await registry
					.dispatch( CORE_NOTIFICATIONS )
					.receiveQueuedNotifications(
						[ { id } ],
						NOTIFICATION_GROUPS.DEFAULT
					);

				const dismissItemSpy = jest.spyOn(
					registry.dispatch( CORE_USER ),
					'dismissItem'
				);

				// Mark the notification as viewed so the Notification component invokes onView on mount.
				registry
					.dispatch( CORE_UI )
					.setValue( `notification/${ id }/viewed`, true );

				render( <NotificationWithComponentProps />, {
					registry,
					viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
				} );

				await waitFor( () => {
					const expectedNotificationID =
						contentPolicyState ===
						CONTENT_POLICY_STATES.CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE_IMMEDIATE
							? RRM_POLICY_VIOLATION_EXTREME_NOTIFICATION_ID
							: RRM_POLICY_VIOLATION_MODERATE_HIGH_NOTIFICATION_ID;

					expect( dismissItemSpy ).toHaveBeenCalledTimes( 1 );
					expect( dismissItemSpy ).toHaveBeenCalledWith(
						expectedNotificationID,
						{ expiresInSeconds: DAY_IN_SECONDS }
					);
				} );
			} );

			it( `should open the policy info URL when the "${ expectedCTALabel }" CTA is clicked`, () => {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( {
						publicationOnboardingState: ONBOARDING_COMPLETE,
						paymentOption: 'subscriptions',
						productID: 'basic',
						contentPolicyState,
						policyInfoLink: 'https://example.com/policy',
					} );

				const { getByRole } = render(
					<NotificationWithComponentProps />,
					{
						registry,
						viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
					}
				);

				fireEvent.click(
					getByRole( 'button', {
						name: new RegExp( expectedCTALabel ),
					} )
				);

				// Verify window.open was called
				expect( global.open ).toHaveBeenCalledTimes( 1 );
				expect( global.open ).toHaveBeenCalledWith(
					registry
						.select( CORE_USER )
						.getAccountChooserURL( 'https://example.com/policy' ),
					'_blank'
				);
			} );
		}
	);

	it.each( [
		CONTENT_POLICY_STATES.CONTENT_POLICY_STATE_OK,
		CONTENT_POLICY_STATES.CONTENT_POLICY_STATE_UNSPECIFIED,
	] )(
		'should not render a policy violation notification variant when the content policy state is %s',
		( contentPolicyState ) => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					publicationOnboardingState: ONBOARDING_COMPLETE,
					paymentOption: 'subscriptions',
					productID: 'basic',
					contentPolicyState,
					policyInfoLink: '',
				} );

			const { getByText, queryByRole, queryByText } = render(
				<NotificationWithComponentProps />,
				{
					registry,
					viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
				}
			);

			expect(
				getByText(
					'Success! Your Reader Revenue Manager account is set up'
				)
			).toBeInTheDocument();

			expect(
				queryByText(
					'Reader Revenue Manager is connected, but action is required'
				)
			).not.toBeInTheDocument();

			expect(
				queryByRole( 'button', { name: /View violations/ } )
			).not.toBeInTheDocument();
		}
	);

	describe( 'GA event tracking', () => {
		beforeEach( async () => {
			mockTrackEvent.mockClear();

			await registry
				.dispatch( CORE_NOTIFICATIONS )
				.registerNotification( id, {
					Component: NotificationWithComponentProps,
					areaSlug: NOTIFICATION_AREAS.DASHBOARD_TOP,
					viewContexts: [ 'mainDashboard' ],
					isDismissible: false,
				} );

			registry
				.dispatch( CORE_UI )
				.setValue( `notification/${ id }/viewed`, true );

			muteFetch( dismissItemEndpoint );
		} );

		describe.each( [
			undefined,
			...Object.values( CONTENT_POLICY_STATES ),
		] )( 'with contentPolicyState %s', ( contentPolicyState ) => {
			const contentPolicySettings = contentPolicyState
				? {
						contentPolicyState,
						policyInfoLink: 'https://example.com/policy',
				  }
				: {};

			const expectedLabelSuffix = contentPolicyState
				? `:${ contentPolicyState }`
				: '';

			const hasPolicyViolation =
				contentPolicyState &&
				( PENDING_POLICY_VIOLATION_STATES.includes(
					contentPolicyState
				) ||
					ACTIVE_POLICY_VIOLATION_STATES.includes(
						contentPolicyState
					) );

			const isExtremePolicyViolation =
				contentPolicyState ===
				CONTENT_POLICY_STATES.CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE_IMMEDIATE;

			it( 'should track the events when the notification is dismissed', async () => {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( {
						publicationOnboardingState: ONBOARDING_COMPLETE,
						paymentOption: 'subscriptions',
						productID: 'basic',
						...contentPolicySettings,
					} );

				const { getByRole, waitForRegistry } = render(
					<NotificationWithComponentProps />,
					{
						registry,
						viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
					}
				);

				await waitForRegistry();

				expect( mockTrackEvent ).toHaveBeenNthCalledWith(
					1,
					'mainDashboard_setup-success-notification-rrm',
					'view_notification',
					'ONBOARDING_COMPLETE:subscriptions:yes' +
						expectedLabelSuffix,
					undefined
				);

				// eslint-disable-next-line require-await
				await act( async () => {
					fireEvent.click(
						getByRole( 'button', { name: /Got it/i } )
					);
				} );

				expect( mockTrackEvent ).toHaveBeenNthCalledWith(
					2,
					'mainDashboard_setup-success-notification-rrm',
					'dismiss_notification',
					'ONBOARDING_COMPLETE:subscriptions:yes' +
						expectedLabelSuffix,
					undefined
				);
			} );

			it( 'should track the event when the CTA button is clicked', async () => {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( {
						publicationOnboardingState: ONBOARDING_COMPLETE,
						paymentOption: 'noPayment',
						productID: 'basic',
						...contentPolicySettings,
					} );

				const { getByText, waitForRegistry } = render(
					<NotificationWithComponentProps />,
					{
						registry,
						viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
					}
				);

				await waitForRegistry();

				expect( mockTrackEvent ).toHaveBeenNthCalledWith(
					1,
					'mainDashboard_setup-success-notification-rrm',
					'view_notification',
					'ONBOARDING_COMPLETE:noPayment:yes' + expectedLabelSuffix,
					undefined
				);

				// CTA button should be present.
				let ctaButton;
				if ( isExtremePolicyViolation ) {
					ctaButton = getByText( 'Learn more' );
				} else if ( hasPolicyViolation ) {
					ctaButton = getByText( 'View violations' );
				} else {
					ctaButton = getByText( 'Get started' );
				}

				expect( ctaButton ).toBeInTheDocument();

				// eslint-disable-next-line require-await
				await act( async () => {
					fireEvent.click( ctaButton );
				} );

				expect( mockTrackEvent ).toHaveBeenNthCalledWith(
					2,
					'mainDashboard_setup-success-notification-rrm',
					'confirm_notification',
					'ONBOARDING_COMPLETE:noPayment:yes' + expectedLabelSuffix,
					undefined
				);
			} );

			if ( ! hasPolicyViolation ) {
				it( 'should track the event when the "Learn more" link is clicked', async () => {
					registry
						.dispatch( MODULES_READER_REVENUE_MANAGER )
						.receiveGetSettings( {
							publicationOnboardingState: ONBOARDING_COMPLETE,
							paymentOption: 'noPayment',
							productID: 'advanced',
							...contentPolicySettings,
						} );

					const { getByText, waitForRegistry } = render(
						<NotificationWithComponentProps />,
						{
							registry,
							viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
						}
					);

					await waitForRegistry();

					expect( mockTrackEvent ).toHaveBeenNthCalledWith(
						1,
						'mainDashboard_setup-success-notification-rrm',
						'view_notification',
						'ONBOARDING_COMPLETE:noPayment:yes' +
							expectedLabelSuffix,
						undefined
					);

					// "Learn more" link should be present.
					const learnMoreLink = getByText( 'Learn more' );
					expect( learnMoreLink ).toBeInTheDocument();

					// eslint-disable-next-line require-await
					await act( async () => {
						fireEvent.click( learnMoreLink );
					} );

					expect( mockTrackEvent ).toHaveBeenNthCalledWith(
						2,
						'mainDashboard_setup-success-notification-rrm',
						'click_learn_more_link',
						'ONBOARDING_COMPLETE:noPayment:yes' +
							expectedLabelSuffix,
						undefined
					);
				} );
			}
		} );
	} );
} );
