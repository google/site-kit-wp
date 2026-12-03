/**
 * WhatsNewTab component tests.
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
import { HashRouter } from 'react-router-dom';

/**
 * Internal dependencies
 */
import { WHATS_NEW_TAB_PATH } from '@/js/components/feature-discovery/constants';
import EnableAutoUpdateBannerNotification, {
	FEATURE_DISCOVERY_AUTO_UPDATES_BANNER_SLUG,
} from '@/js/components/notifications/EnableAutoUpdateBannerNotification';
import { Registry, Select } from '@/js/googlesitekit-data';
import { VIEW_CONTEXT_FEATURE_DISCOVERY } from '@/js/googlesitekit/constants';
import {
	CORE_FEATURE_DISCOVERY,
	FEATURE_CATEGORIES,
	FEATURE_SETUP_TYPES,
	SUCCEEDED_FEATURES_UI_KEY,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { provideFeatures } from '@/js/googlesitekit/datastore/feature-discovery/test-utils';
import { Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { getFeatureNewnessKey } from '@/js/googlesitekit/datastore/feature-discovery/utils';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	FEATURE_DISCOVERY_SETUP_SUCCESS_WHATS_NEW_NOTIFICATION,
	NOTIFICATION_AREAS,
	NOTIFICATION_GROUPS,
	PRIORITY,
} from '@/js/googlesitekit/notifications/constants';
import { CORE_NOTIFICATIONS } from '@/js/googlesitekit/notifications/datastore/constants';
import { DEFAULT_NOTIFICATIONS } from '@/js/googlesitekit/notifications/register-defaults';
import { WEEK_IN_SECONDS } from '@/js/util';
import * as tracking from '@/js/util/tracking';
import { mockIntersectionObserver } from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	fireEvent,
	freezeFetch,
	provideModules,
	provideSiteInfo,
	render,
	waitFor,
} from '@tests/js/test-utils';
import WhatsNewTab from './WhatsNewTab';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

const TEST_INITIAL_VERSION = '1.186.0';
const TEST_OLDER_VERSION = '1.186.0';
const TEST_NEWER_VERSION = '1.188.0';

const EMPTY_STATE_SELECTOR = '.googlesitekit-whats-new__empty-state';

// UI store key a test feature reads its connected state from, so the state
// stays `undefined` until the test sets it.
const LATE_STATE_KEY = 'test-late-connected-state';

const AUTO_UPDATES_TITLE = 'Unlock the latest Site Kit features!';
const SUCCESS_TITLE = 'Success! Set up feature is set up';

const TIMERS_ENDPOINT = new RegExp(
	'^/google-site-kit/v1/core/user/data/set-expirable-item-timers'
);

// Registration order deliberately differs from the order the features are
// expected to list in, so the assertions exercise the sorting.
const TEST_FEATURES: Partial< Feature >[] = [
	{
		slug: 'seen-older',
		title: 'Seen older feature',
		addedInVersion: TEST_OLDER_VERSION,
	},
	{
		slug: 'seen-newer',
		title: 'Seen newer feature',
		addedInVersion: TEST_NEWER_VERSION,
	},
	{
		slug: 'unread-older',
		title: 'Unread older feature',
		addedInVersion: TEST_OLDER_VERSION,
	},
	{
		slug: 'unread-newer',
		title: 'Unread newer feature',
		addedInVersion: TEST_NEWER_VERSION,
	},
];

const INITIAL_ORDER = [
	'Unread newer feature',
	'Unread older feature',
	'Seen newer feature',
	'Seen older feature',
];

describe( 'WhatsNewTab', () => {
	let registry: Registry;

	// A timer that has been started but has not yet expired, so the feature is
	// seen but still listed.
	function activeTimer() {
		return (
			// eslint-disable-next-line sitekit/no-direct-date -- Timers are evaluated against the current time.
			Math.floor( Date.now() / 1000 ) + WEEK_IN_SECONDS * 4
		);
	}

	function getListedTitles( container: Element ) {
		return Array.from(
			container.querySelectorAll( '.googlesitekit-feature-card__heading' )
		).map( ( heading ) => heading.textContent );
	}

	function provideAutoUpdatesNoticeRequirements() {
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.registerNotification( FEATURE_DISCOVERY_AUTO_UPDATES_BANNER_SLUG, {
				Component: EnableAutoUpdateBannerNotification,
				priority: PRIORITY.SETUP_CTA_LOW,
				areaSlug: NOTIFICATION_AREAS.FEATURE_DISCOVERY_WHATS_NEW_TOP,
				groupID: NOTIFICATION_GROUPS.SETUP_CTAS,
				viewContexts: [ VIEW_CONTEXT_FEATURE_DISCOVERY ],
				checkRequirements: () => true,
				isDismissible: true,
			} );
	}

	function provideSetupSuccessNotice() {
		provideSiteInfo( registry );
		provideFeatures( registry, [
			{
				slug: 'set-up-feature',
				title: 'Set up feature',
				addedInVersion: TEST_NEWER_VERSION,
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					ctaLabel: 'Set up now',
					isEnabled: () => true,
				},
				successNotice: { title: SUCCESS_TITLE },
			} as Partial< Feature >,
		] );

		registry
			.dispatch( CORE_NOTIFICATIONS )
			.registerNotification(
				FEATURE_DISCOVERY_SETUP_SUCCESS_WHATS_NEW_NOTIFICATION,
				DEFAULT_NOTIFICATIONS[
					FEATURE_DISCOVERY_SETUP_SUCCESS_WHATS_NEW_NOTIFICATION
				]
			);

		registry.dispatch( CORE_FEATURE_DISCOVERY ).receivePendingSetup( {
			featureSlug: 'set-up-feature',
			returnTab: WHATS_NEW_TAB_PATH,
		} );
	}

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		// Dismissing a card with a reason sends a hub survey trigger, which
		// `FeatureCard` tests cover.
		jest.spyOn(
			registry.dispatch( CORE_USER ),
			'triggerSurvey'
		).mockResolvedValue( {} );

		fetchMock.get(
			new RegExp(
				'^/google-site-kit/v1/core/user/data/dismissed-prompts'
			),
			{ body: {}, status: 200 }
		);

		provideModules( registry, [] );

		registry
			.dispatch( CORE_USER )
			.receiveInitialSiteKitVersion( TEST_INITIAL_VERSION );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetExpirableItems( {
			[ getFeatureNewnessKey( 'seen-older' ) ]: activeTimer(),
			[ getFeatureNewnessKey( 'seen-newer' ) ]: activeTimer(),
		} );
	} );

	it( 'should list the features that are new to the user, unseen first and newest first within each group', async () => {
		fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, TEST_FEATURES );

		const { container, waitForRegistry } = render( <WhatsNewTab />, {
			registry,
			viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
		} );

		await waitForRegistry();

		expect( getListedTitles( container ) ).toEqual( INITIAL_ORDER );
	} );

	it( 'should mark the listed features that have not been seen yet', async () => {
		fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, TEST_FEATURES );

		const { waitForRegistry } = render( <WhatsNewTab />, {
			registry,
			viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
		} );

		await waitForRegistry();

		expect( fetchMock ).toHaveFetched( TIMERS_ENDPOINT, {
			body: {
				data: [
					{
						slug: getFeatureNewnessKey( 'unread-newer' ),
						expiration: WEEK_IN_SECONDS * 4,
					},
					{
						slug: getFeatureNewnessKey( 'unread-older' ),
						expiration: WEEK_IN_SECONDS * 4,
					},
				],
			},
		} );
	} );

	it( 'should keep its initial order once the listed features are marked seen', async () => {
		// Responding with a timer for every feature makes them all seen, which
		// would re-sort the list if it were read from the selector again.
		fetchMock.postOnce( TIMERS_ENDPOINT, {
			body: {
				[ getFeatureNewnessKey( 'seen-older' ) ]: activeTimer(),
				[ getFeatureNewnessKey( 'seen-newer' ) ]: activeTimer(),
				[ getFeatureNewnessKey( 'unread-older' ) ]: activeTimer(),
				[ getFeatureNewnessKey( 'unread-newer' ) ]: activeTimer(),
			},
			status: 200,
		} );

		provideFeatures( registry, TEST_FEATURES );

		const { container, waitForRegistry } = render( <WhatsNewTab />, {
			registry,
			viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
		} );

		await waitForRegistry();

		expect(
			registry
				.select( CORE_FEATURE_DISCOVERY )
				.getWhatsNewFeatures()
				.map( ( feature: Feature ) => feature.title )
		).not.toEqual( INITIAL_ORDER );

		expect( getListedTitles( container ) ).toEqual( INITIAL_ORDER );
	} );

	it( 'should list a feature whose connected state loads after the user state', async () => {
		fetchMock.post( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, [
			...TEST_FEATURES,
			{
				slug: 'late-feature',
				title: 'Late feature',
				addedInVersion: TEST_OLDER_VERSION,
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					// Stays `undefined` until the state is received.
					isEnabled: ( select: Select ) =>
						select( CORE_UI ).getValue( LATE_STATE_KEY ),
				},
			} as Partial< Feature >,
		] );

		const { container, waitForRegistry } = render( <WhatsNewTab />, {
			registry,
			viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
		} );

		await waitForRegistry();

		expect( getListedTitles( container ) ).toEqual( [] );

		act( () => {
			registry.dispatch( CORE_UI ).setValue( LATE_STATE_KEY, false );
		} );

		await waitForRegistry();

		// Not in progress, so it is not moved to the first position. The late feature is unread so it's sorted before the seen features.
		expect( getListedTitles( container ) ).toEqual( [
			'Unread newer feature',
			'Unread older feature',
			'Late feature',
			'Seen newer feature',
			'Seen older feature',
		] );
	} );

	it( 'should list a feature whose connected state loads after the user state in the first position when it is in progress', async () => {
		fetchMock.post( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, [
			...TEST_FEATURES,
			{
				slug: 'late-in-progress',
				title: 'Late in-progress feature',
				addedInVersion: TEST_OLDER_VERSION,
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					// Stays `undefined` until the state is received.
					isEnabled: ( select: Select ) =>
						select( CORE_UI ).getValue( LATE_STATE_KEY ),
					isInProgress: () => true,
				},
			} as Partial< Feature >,
		] );

		const { container, waitForRegistry } = render( <WhatsNewTab />, {
			registry,
			viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
		} );

		await waitForRegistry();

		expect( getListedTitles( container ) ).toEqual( [] );

		act( () => {
			registry.dispatch( CORE_UI ).setValue( LATE_STATE_KEY, false );
		} );

		await waitForRegistry();

		expect( getListedTitles( container ) ).toEqual( [
			'Late in-progress feature',
			...INITIAL_ORDER,
		] );
	} );

	it( 'should render each listed feature with its dismiss control and without the New badge', async () => {
		fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, [ TEST_FEATURES[ 2 ] ] );

		const { getByRole, queryByText, waitForRegistry } = render(
			<WhatsNewTab />,
			{ registry, viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY }
		);

		await waitForRegistry();

		expect(
			getByRole( 'button', { name: 'Dismiss Unread older feature' } )
		).toBeInTheDocument();

		expect( queryByText( 'New' ) ).not.toBeInTheDocument();
	} );

	it( 'should render the empty state and mark nothing seen when no features are new', async () => {
		const { container, getByRole, waitForRegistry } = render(
			<HashRouter>
				<WhatsNewTab />
			</HashRouter>,
			{ registry, viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY }
		);

		await waitForRegistry();

		expect( getListedTitles( container ) ).toEqual( [] );

		expect(
			getByRole( 'heading', { name: 'You’re up to date!' } )
		).toBeInTheDocument();

		expect(
			getByRole( 'button', { name: 'Explore features' } )
		).toBeInTheDocument();

		fireEvent.click( getByRole( 'button', { name: 'Explore features' } ) );

		expect( global.location.hash ).toBe( '#/all-services' );

		expect(
			container.querySelector( EMPTY_STATE_SELECTOR )
		).toBeInTheDocument();

		expect( fetchMock ).not.toHaveFetched( TIMERS_ENDPOINT );
	} );

	it( 'should not render the empty state when there are features to list', async () => {
		fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, TEST_FEATURES );

		const { container, waitForRegistry } = render( <WhatsNewTab />, {
			registry,
			viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
		} );

		await waitForRegistry();

		expect(
			container.querySelector( EMPTY_STATE_SELECTOR )
		).not.toBeInTheDocument();
	} );

	it( 'should list nothing while the newness state is loading', () => {
		registry = createTestRegistry() as Registry;

		provideModules( registry, [] );

		registry
			.dispatch( CORE_USER )
			.receiveInitialSiteKitVersion( TEST_INITIAL_VERSION );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

		freezeFetch(
			new RegExp( '^/google-site-kit/v1/core/user/data/expirable-items' )
		);

		provideFeatures( registry, TEST_FEATURES );

		const { container } = render( <WhatsNewTab />, {
			registry,
			viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
		} );

		expect( getListedTitles( container ) ).toEqual( [] );

		// The empty state must wait for the list, rather than flashing up in
		// place of features that are still loading.
		expect(
			container.querySelector( EMPTY_STATE_SELECTOR )
		).not.toBeInTheDocument();

		expect( fetchMock ).not.toHaveFetched( TIMERS_ENDPOINT );
	} );

	it( 'should render the auto-updates notice above the feature list', async () => {
		provideAutoUpdatesNoticeRequirements();
		fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, TEST_FEATURES );

		const { container, getByText, waitForRegistry } = render(
			<WhatsNewTab />,
			{
				registry,
				viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
			}
		);

		await waitForRegistry();

		expect(
			getByText( 'Unlock the latest Site Kit features!' )
		).toBeInTheDocument();

		const noticeContainer = container.querySelector(
			'.googlesitekit-whats-new__notifications'
		) as Element;
		const featureListItem = container.querySelector(
			'.googlesitekit-feature-card'
		) as Element;

		expect( noticeContainer ).toBeInTheDocument();
		expect( featureListItem ).toBeInTheDocument();

		expect(
			noticeContainer.compareDocumentPosition( featureListItem )
		).toBe( Node.DOCUMENT_POSITION_FOLLOWING );
	} );

	it( 'should render the auto-updates notice above the empty state', async () => {
		provideAutoUpdatesNoticeRequirements();

		const { container, getByText, waitForRegistry } = render(
			<WhatsNewTab />,
			{
				registry,
				viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
			}
		);

		await waitForRegistry();

		expect(
			getByText( 'Unlock the latest Site Kit features!' )
		).toBeInTheDocument();

		const noticeContainer = container.querySelector(
			'.googlesitekit-whats-new__notifications'
		) as Element;
		const emptyState = container.querySelector(
			EMPTY_STATE_SELECTOR
		) as Element;

		expect( noticeContainer ).toBeInTheDocument();
		expect( emptyState ).toBeInTheDocument();

		expect( noticeContainer.compareDocumentPosition( emptyState ) ).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	} );

	it( 'should render the setup success notice in place of the auto-updates notice on return from a setup', async () => {
		provideAutoUpdatesNoticeRequirements();
		provideSetupSuccessNotice();
		fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, TEST_FEATURES );

		const { container, getByText, queryByText, waitForRegistry } = render(
			<WhatsNewTab />,
			{
				registry,
				viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
			}
		);

		await waitForRegistry();

		expect( getByText( SUCCESS_TITLE ) ).toBeInTheDocument();
		expect( queryByText( AUTO_UPDATES_TITLE ) ).not.toBeInTheDocument();

		const noticeContainer = container.querySelector(
			'.googlesitekit-whats-new__notifications'
		) as Element;
		const featureListItem = container.querySelector(
			'.googlesitekit-feature-card'
		) as Element;

		expect( noticeContainer ).toContainElement(
			getByText( SUCCESS_TITLE )
		);
		expect(
			noticeContainer.compareDocumentPosition( featureListItem )
		).toBe( Node.DOCUMENT_POSITION_FOLLOWING );
	} );

	it( 'should render the auto-updates notice once the setup success notice is dismissed', async () => {
		provideAutoUpdatesNoticeRequirements();
		provideSetupSuccessNotice();
		fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, TEST_FEATURES );

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<WhatsNewTab />,
			{
				registry,
				viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
			}
		);

		await waitForRegistry();

		fireEvent.click( getByRole( 'button', { name: 'Got it' } ) );

		expect( queryByText( SUCCESS_TITLE ) ).not.toBeInTheDocument();
		expect( getByText( AUTO_UPDATES_TITLE ) ).toBeInTheDocument();
	} );

	it( 'should immediately hide a dismissed card while feedback is pending and preserve the remaining order', async () => {
		fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		provideFeatures( registry, TEST_FEATURES );

		const sendFeedback = jest
			.spyOn( registry.dispatch( CORE_USER ), 'sendFeedback' )
			.mockImplementation( () => new Promise( () => {} ) );

		freezeFetch(
			new RegExp( '^/google-site-kit/v1/core/user/data/dismiss-item' )
		);

		const { container, getByRole, waitForRegistry } = render(
			<WhatsNewTab />,
			{ registry, viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY }
		);

		await waitForRegistry();

		fireEvent.click(
			getByRole( 'button', { name: 'Dismiss Unread newer feature' } )
		);

		fireEvent.click(
			getByRole( 'menuitem', { name: 'I’m already using another tool' } )
		);

		await waitFor( () =>
			expect( getListedTitles( container ) ).toEqual(
				INITIAL_ORDER.slice( 1 )
			)
		);

		expect( sendFeedback ).toHaveBeenCalledWith( {
			namespace: 'feature_hub',
			group: 'feature_relevancy_unread-newer',
			key: 'dismiss_reason',
			value: 'already_using',
		} );
	} );

	it( 'should show the empty state even when feedback fails after the final card is dismissed', async () => {
		fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

		fetchMock.postOnce(
			new RegExp( '^/google-site-kit/v1/core/user/data/dismiss-item' ),
			[ 'feature-discovery-dismissed-unread-older' ]
		);

		jest.spyOn(
			registry.dispatch( CORE_USER ),
			'sendFeedback'
		).mockResolvedValue( { error: { message: 'Feedback unavailable' } } );

		provideFeatures( registry, [ TEST_FEATURES[ 2 ] ] );

		const { container, getByRole, queryByText, waitForRegistry } = render(
			<WhatsNewTab />,
			{ registry, viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY }
		);

		await waitForRegistry();

		fireEvent.click(
			getByRole( 'button', { name: 'Dismiss Unread older feature' } )
		);

		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'It’s not relevant to my site goals',
			} )
		);

		await waitForRegistry();

		expect( getListedTitles( container ) ).toEqual( [] );
		expect(
			container.querySelector( EMPTY_STATE_SELECTOR )
		).toBeInTheDocument();
		expect( queryByText( 'Feedback unavailable' ) ).not.toBeInTheDocument();
	} );

	describe( 'with an in-progress feature', () => {
		// The oldest, already seen feature, so being in progress is the only
		// thing that can move it to the top.
		const FEATURES_WITH_ONE_IN_PROGRESS: Partial< Feature >[] =
			TEST_FEATURES.map( ( feature ) =>
				feature.slug === 'seen-older'
					? ( {
							...feature,
							setup: {
								type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
								ctaLabel: 'Set up now',
								isInProgress: () => true,
							},
					  } as Partial< Feature > )
					: feature
			);

		it( 'should list the in-progress feature first, without an unread dot', async () => {
			fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

			provideFeatures( registry, FEATURES_WITH_ONE_IN_PROGRESS );

			const { container, waitForRegistry } = render( <WhatsNewTab />, {
				registry,
				viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
			} );

			await waitForRegistry();

			expect( getListedTitles( container ) ).toEqual( [
				'Seen older feature',
				'Unread newer feature',
				'Unread older feature',
				'Seen newer feature',
			] );

			const [ firstCard ] = Array.from(
				container.querySelectorAll( '.googlesitekit-feature-card' )
			);

			expect( firstCard ).toHaveClass(
				'googlesitekit-feature-card--in-progress'
			);
			expect(
				firstCard.querySelector(
					'.googlesitekit-feature-card__dot--visible'
				)
			).not.toBeInTheDocument();
		} );

		it( 'should remove the dismissed in-progress feature from the "What’s new?" tab only', async () => {
			fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );
			fetchMock.postOnce(
				new RegExp(
					'^/google-site-kit/v1/core/user/data/dismiss-item'
				),
				{
					body: [ 'feature-discovery-dismissed-seen-older' ],
					status: 200,
				}
			);

			jest.spyOn(
				registry.dispatch( CORE_USER ),
				'sendFeedback'
			).mockResolvedValue( {} );

			provideFeatures( registry, FEATURES_WITH_ONE_IN_PROGRESS );

			const { container, getByRole, waitForRegistry } = render(
				<WhatsNewTab />,
				{ registry, viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY }
			);

			await waitForRegistry();

			fireEvent.click(
				getByRole( 'button', { name: 'Dismiss Seen older feature' } )
			);

			fireEvent.click(
				getByRole( 'menuitem', { name: 'Just hide this suggestion' } )
			);

			await waitFor( () =>
				expect( getListedTitles( container ) ).toEqual( [
					'Unread newer feature',
					'Unread older feature',
					'Seen newer feature',
				] )
			);

			// It is still the first feature of its goal group, as listed in
			// the "All services and features" tab.
			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.getFeaturesFilteredByGoal( FEATURE_CATEGORIES.AUDIENCE )
					.map( ( { slug }: Feature ) => slug )
			).toEqual( [
				'seen-older',
				'seen-newer',
				'unread-older',
				'unread-newer',
			] );
		} );
	} );

	describe( 'with a feature set up from the tab', () => {
		const CONNECTED_KEY = 'unread-newer-connected';
		const SET_UP_TITLE = 'Success! Unread newer feature is set up';

		beforeEach( () => {
			fetchMock.postOnce( TIMERS_ENDPOINT, { body: {}, status: 200 } );

			provideFeatures( registry, [
				{
					...TEST_FEATURES[ 3 ],
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						ctaLabel: 'Set up now',
						isEnabled: ( select ) =>
							select( CORE_UI ).getValue( CONNECTED_KEY ) ===
							true,
					},
					successNotice: { title: SET_UP_TITLE },
				},
				TEST_FEATURES[ 2 ],
			] );
		} );

		it( 'should keep the feature listed while it is connected and its success notice shows', async () => {
			const { container, getByText, waitForRegistry } = render(
				<WhatsNewTab />,
				{ registry, viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY }
			);

			await waitForRegistry();

			act( () => {
				registry.dispatch( CORE_UI ).setValues( {
					[ CONNECTED_KEY ]: true,
					[ SUCCEEDED_FEATURES_UI_KEY ]: [ 'unread-newer' ],
				} );
			} );

			expect( getByText( SET_UP_TITLE ) ).toBeInTheDocument();
			expect( getListedTitles( container ) ).toEqual( [
				'Unread older feature',
			] );
		} );

		it( 'should drop the feature once it is connected and its success notice is dismissed', async () => {
			const { container, getByRole, queryByText, waitForRegistry } =
				render( <WhatsNewTab />, {
					registry,
					viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY,
				} );

			await waitForRegistry();

			act( () => {
				registry.dispatch( CORE_UI ).setValues( {
					[ CONNECTED_KEY ]: true,
					[ SUCCEEDED_FEATURES_UI_KEY ]: [ 'unread-newer' ],
				} );
			} );

			fireEvent.click( getByRole( 'button', { name: 'Got it' } ) );

			expect( queryByText( SET_UP_TITLE ) ).not.toBeInTheDocument();
			expect(
				container.querySelectorAll(
					'.googlesitekit-feature-success-notice'
				)
			).toHaveLength( 0 );
			expect( getListedTitles( container ) ).toEqual( [
				'Unread older feature',
			] );
		} );
	} );

	describe( 'GA event tracking', () => {
		const { simulateAllIntersections } = mockIntersectionObserver();

		const expectedCategory = `${ VIEW_CONTEXT_FEATURE_DISCOVERY }_whats-new`;

		beforeEach( () => {
			global.history.replaceState( {}, '', '/' );
		} );

		afterEach( () => {
			mockTrackEvent.mockClear();
		} );

		it( 'should track the view_empty_state event once the empty state is in view', async () => {
			const { waitForRegistry } = render(
				<HashRouter>
					<WhatsNewTab />
				</HashRouter>,
				{ registry, viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY }
			);

			await waitForRegistry();

			expect( mockTrackEvent ).not.toHaveBeenCalledWith(
				expectedCategory,
				'view_empty_state'
			);

			act( () => {
				simulateAllIntersections( true );
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				expectedCategory,
				'view_empty_state'
			);
		} );

		it( 'should track the click_explore_features event when Explore features is clicked', async () => {
			const { getByRole, waitForRegistry } = render(
				<HashRouter>
					<WhatsNewTab />
				</HashRouter>,
				{ registry, viewContext: VIEW_CONTEXT_FEATURE_DISCOVERY }
			);

			await waitForRegistry();

			fireEvent.click(
				getByRole( 'button', { name: 'Explore features' } )
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				expectedCategory,
				'click_explore_features'
			);
			expect( global.location.hash ).toBe( '#/all-services' );
		} );
	} );
} );
