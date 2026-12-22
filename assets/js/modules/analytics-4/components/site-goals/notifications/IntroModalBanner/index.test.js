/**
 * IntroModal component tests.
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
import {
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
} from '@/js/googlesitekit/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import {
	ACTIVE_CONTEXT_ID,
	CORE_UI,
	FORCED_IN_VIEW_WIDGET_AREAS,
} from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { CORE_NOTIFICATIONS } from '@/js/googlesitekit/notifications/datastore/constants';
import useNotificationEvents from '@/js/googlesitekit/notifications/hooks/useNotificationEvents';
import { withNotificationComponentProps } from '@/js/googlesitekit/notifications/util/component-props';
import {
	SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE,
	SITE_GOALS_BREAKDOWN_NOTICE,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import {
	SITE_GOALS_TOUR_PRELOAD_WIDGET_AREAS,
	getSiteGoalsTour,
} from '@/js/modules/analytics-4/components/site-goals/feature-tours/site-goals';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { seedSiteGoalsEventCountReport } from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import {
	ENUM_CONVERSION_EVENTS,
	MODULES_ANALYTICS_4,
} from '@/js/modules/analytics-4/datastore/constants';
import { ANALYTICS_4_NOTIFICATIONS } from '@/js/modules/analytics-4/notifications';
import * as scrollUtils from '@/js/util/scroll';
import { mockIntersectionObserver } from '@tests/js/mock-browser-utils';
import { dismissItemEndpoint } from '@tests/js/mock-dismiss-item-endpoints';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	render,
	waitFor,
} from '@tests/js/test-utils';
import IntroModal, {
	INTRO_MODAL_VARIANTS,
	SITE_GOALS_INTRO_MODAL_BANNER,
	SITE_GOALS_INTRO_MODAL_BANNER_CONFIRMED,
} from './index';

jest.mock( '@/js/googlesitekit/notifications/hooks/useNotificationEvents' );

const IntroModalComponent = withNotificationComponentProps(
	SITE_GOALS_INTRO_MODAL_BANNER
)( IntroModal );

const getNavigationalScrollTopSpy = jest.spyOn(
	scrollUtils,
	'getNavigationalScrollTop'
);
const scrollToSpy = jest.spyOn( global, 'scrollTo' );

/**
 * Adds the tour's first step target to the page, so `checkRequirements`
 * resolves right away. The `afterEach` below removes it.
 *
 * @since 1.182.0
 */
function appendTourTarget() {
	const target = document.createElement( 'div' );
	target.className = 'googlesitekit-site-goals-primary-action';
	document.body.appendChild( target );
}

/**
 * Adds the insight notice a Site Goals widget shows above its Key action
 * section. The `afterEach` below removes it.
 *
 * @since n.e.x.t
 */
function appendInsightNotice() {
	const notice = document.createElement( 'div' );
	notice.className = 'googlesitekit-site-goals-insight-notice';
	document.body.appendChild( notice );
}

/**
 * Adds the placeholder a Site Goals widget shows while its insight loads,
 * inside the Site Goals widget area, the way the dashboard renders it. The
 * `afterEach` below removes it.
 *
 * @since n.e.x.t
 *
 * @return {Element} The insight box, which holds the placeholder.
 */
function appendInsightPlaceholder() {
	const area = document.createElement( 'div' );
	area.className = 'googlesitekit-widget-area--mainDashboardSiteGoalsPrimary';

	const insight = document.createElement( 'div' );
	insight.className = 'googlesitekit-site-goals-insight';

	const placeholder = document.createElement( 'div' );
	placeholder.className =
		'googlesitekit-preview-block googlesitekit-ai-insight-preview';

	insight.appendChild( placeholder );
	area.appendChild( insight );
	document.body.appendChild( area );

	return insight;
}

/**
 * Waits until the intro modal renders its "Show me" button.
 *
 * @since 1.182.0
 *
 * @param {Function} getByRole The `getByRole` query from the render result.
 */
async function waitForIntroModalToShow( getByRole ) {
	await waitFor( () => {
		expect(
			getByRole( 'button', { name: /show me/i } )
		).toBeInTheDocument();
	} );
}

/**
 * Waits until "Show me" has saved the modal's own dismissal item, its last save.
 *
 * "Show me" saves its dismissal items only once the tour has started, so a test
 * that clicks it waits here. A save left running would land in the next test.
 *
 * @since 1.194.0
 */
async function waitForShowMeDismissalsToSave() {
	await waitFor( () => {
		expect( fetchMock ).toHaveFetched( dismissItemEndpoint, {
			body: {
				data: {
					slug: SITE_GOALS_INTRO_MODAL_BANNER,
					expiration: 0,
				},
			},
		} );
	} );
}

describe( 'IntroModal', () => {
	let registry;
	let trackEvents;

	beforeEach( () => {
		registry = createTestRegistry();

		fetchMock.post( dismissItemEndpoint, {
			body: { success: true },
			status: 200,
		} );

		trackEvents = {
			view: jest.fn(),
			confirm: jest.fn(),
			clickLearnMore: jest.fn(),
			dismiss: jest.fn(),
		};
		useNotificationEvents.mockReturnValue( trackEvents );

		provideSiteInfo( registry );
		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, active: true, connected: true },
		] );
		provideUserAuthentication( registry );
		registry
			.dispatch( CORE_MODULES )
			.receiveCheckModuleAccess(
				{ access: true },
				{ slug: MODULE_SLUG_ANALYTICS_4 }
			);
		// Breakdown notice gating: dimensions not yet created so the tour
		// includes the breakdown step.
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetSettings( { availableCustomDimensions: [] } );
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: true } );
		// Both widgets on the dashboard, so each one can show the notice.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSiteGoalsSettings( {
			activeWidgets: [ GOAL_TYPES.ECOMMERCE, GOAL_TYPES.LEAD ],
		} );

		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedPrompts( [] );
		registry.dispatch( CORE_USER ).receiveGetDismissedTours( [] );

		// Register the notification so the Notifications API's
		// `dismissNotification` action (dispatched when the modal closes) can
		// find it and persist its dismissal.
		registry
			.dispatch( CORE_NOTIFICATIONS )
			.registerNotification(
				SITE_GOALS_INTRO_MODAL_BANNER,
				ANALYTICS_4_NOTIFICATIONS[ SITE_GOALS_INTRO_MODAL_BANNER ]
			);
	} );

	afterEach( () => {
		document
			.querySelectorAll(
				'.googlesitekit-site-goals-primary-action, .googlesitekit-site-goals-insight-notice, .googlesitekit-widget-area--mainDashboardSiteGoalsPrimary'
			)
			.forEach( ( target ) => target.remove() );
		global.location.hash = '';
		getNavigationalScrollTopSpy.mockClear();
		scrollToSpy.mockClear();
	} );

	/**
	 * Renders the modal, confirms it, and returns the tour that starts.
	 *
	 * The Notifications API unmounts the modal once it leaves the notification
	 * queue, so this helper unmounts it too. The tour runs in the store and
	 * keeps going after the modal unmounts.
	 *
	 * @since 1.184.0
	 * @since n.e.x.t Added the `features` and `viewContext` params.
	 *
	 * @param {Array<string>} features      The feature flags to enable.
	 * @param {string}        [viewContext] Optional. The view context to render the modal in.
	 * @return {Promise<Object>} The tour the modal started.
	 */
	async function confirmModalAndGetTour( features = [], viewContext ) {
		appendTourTarget();

		const { getByRole, unmount } = render( <IntroModalComponent />, {
			registry,
			features,
			viewContext,
		} );

		await waitForIntroModalToShow( getByRole );

		// The async act call lets the dismissal requests finish inside the test.
		// eslint-disable-next-line require-await
		await act( async () => {
			fireEvent.click( getByRole( 'button', { name: /show me/i } ) );
		} );

		unmount();

		await waitFor( () => {
			expect(
				registry.select( CORE_USER ).getCurrentTour()
			).not.toBeUndefined();
		} );

		await waitForShowMeDismissalsToSave();

		return registry.select( CORE_USER ).getCurrentTour();
	}

	it( 'renders ecommerce-only variant when only ecommerce conversion events exist', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		appendTourTarget();

		const { container, getByRole } = render( <IntroModalComponent />, {
			registry,
		} );

		await waitForIntroModalToShow( getByRole );

		expect( container ).toMatchSnapshot();
	} );

	it( 'renders lead-only variant when only lead conversion events exist', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.CONTACT ] );
		appendTourTarget();

		const { container, getByRole } = render( <IntroModalComponent />, {
			registry,
		} );

		await waitForIntroModalToShow( getByRole );

		expect( container ).toMatchSnapshot();
	} );

	it( 'renders ecommerce-and-lead variant when both conversion event types exist', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.PURCHASE,
				ENUM_CONVERSION_EVENTS.CONTACT,
			] );
		appendTourTarget();

		const { container, getByRole } = render( <IntroModalComponent />, {
			registry,
		} );

		await waitForIntroModalToShow( getByRole );

		expect( container ).toMatchSnapshot();
	} );

	it( 'renders the ecommerce-only variant when both event types exist but only the Online store widget is active', async () => {
		// `activeWidgets` is what decides which widget renders. With only the
		// ecommerce widget on the page, the modal must not promise lead
		// generation, even though its events are detected.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSiteGoalsSettings( {
			activeWidgets: [ GOAL_TYPES.ECOMMERCE ],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.PURCHASE,
				ENUM_CONVERSION_EVENTS.CONTACT,
			] );
		appendTourTarget();

		const { getByRole, getByText, queryByText } = render(
			<IntroModalComponent />,
			{ registry }
		);

		await waitForIntroModalToShow( getByRole );

		expect( getByText( 'See what drives your sales' ) ).toBeInTheDocument();
		expect(
			queryByText( 'Track your most valuable goals' )
		).not.toBeInTheDocument();
	} );

	it( 'renders the "See what brings in new leads" modal when the Online store widget shows the removal notice', async () => {
		provideSiteInfo( registry, {
			hasActiveEcommerceEventProviders: false,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'purchase', 'contact' ] );
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '0' );
		appendTourTarget();

		const { getByRole, getByText, queryByText } = render(
			<IntroModalComponent />,
			{ registry }
		);

		await waitForIntroModalToShow( getByRole );

		expect(
			getByText( 'See what brings in new leads' )
		).toBeInTheDocument();
		expect(
			queryByText( 'Track your most valuable goals' )
		).not.toBeInTheDocument();
	} );

	it( 'renders nothing when both widgets show the removal notice', async () => {
		jest.useFakeTimers();

		provideSiteInfo( registry, {
			hasActiveEcommerceEventProviders: false,
			hasActiveLeadEventProviders: false,
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ 'purchase', 'contact' ] );
		seedSiteGoalsEventCountReport( registry, 'ecommerce', '0' );
		seedSiteGoalsEventCountReport( registry, 'lead', '0' );
		appendTourTarget();

		const { container } = render( <IntroModalComponent />, { registry } );

		// A modal that ignored the removal notice would show before the
		// 30-second wait in `waitForSiteGoalsSectionReady()` ends.
		await act( async () => {
			await jest.advanceTimersByTimeAsync( 30000 );
		} );

		expect( container ).toBeEmptyDOMElement();

		jest.useRealTimers();
	} );

	it( 'renders nothing when no Site Goals widget is active', () => {
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSiteGoalsSettings( {
			activeWidgets: [],
		} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [
				ENUM_CONVERSION_EVENTS.PURCHASE,
				ENUM_CONVERSION_EVENTS.CONTACT,
			] );
		appendTourTarget();

		const { container } = render( <IntroModalComponent />, { registry } );

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders nothing when a widget is active but its events are no longer detected', () => {
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSiteGoalsSettings( {
			activeWidgets: [ GOAL_TYPES.ECOMMERCE ],
		} );
		registry.dispatch( MODULES_ANALYTICS_4 ).setDetectedEvents( [] );
		appendTourTarget();

		const { container } = render( <IntroModalComponent />, { registry } );

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders nothing while the Site Goals section is missing', () => {
		jest.useFakeTimers();

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const { container } = render( <IntroModalComponent />, {
			registry,
		} );

		// Two checks go by with no target on the page. The modal must keep
		// waiting.
		act( () => {
			jest.advanceTimersByTime( 500 );
		} );

		expect( container ).toBeEmptyDOMElement();

		jest.useRealTimers();
	} );

	it( 'renders modal after the wait limit when the section never appears', async () => {
		jest.useFakeTimers();

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const { getByRole } = render( <IntroModalComponent />, {
			registry,
		} );

		// Run all 120 ticks of 250ms each. That is the full 30-second
		// wait. The async act lets each check finish before the next timer
		// runs.
		for ( let check = 0; check < 120; check++ ) {
			// eslint-disable-next-line require-await
			await act( async () => {
				jest.advanceTimersByTime( 250 );
			} );
		}

		expect(
			getByRole( 'button', { name: /show me/i } )
		).toBeInTheDocument();

		jest.useRealTimers();
	} );

	it( 'sets the widget areas to load while waiting, then clears them when the modal unmounts', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		appendTourTarget();

		const { getByRole, unmount } = render( <IntroModalComponent />, {
			registry,
		} );

		// While the modal waits, it sets the widget areas to load.
		expect(
			registry.select( CORE_UI ).getValue( FORCED_IN_VIEW_WIDGET_AREAS )
		).toEqual( SITE_GOALS_TOUR_PRELOAD_WIDGET_AREAS );

		await waitForIntroModalToShow( getByRole );

		// Dismissing removes the modal from the notification queue, which
		// saves the dismissed item. The async act call lets that request
		// finish inside the test.
		// eslint-disable-next-line require-await
		await act( async () => {
			fireEvent.click( getByRole( 'button', { name: /maybe later/i } ) );
		} );

		// The dismissal persists the shared slug via `dismissNotification`.
		expect( fetchMock ).toHaveFetched( dismissItemEndpoint, {
			body: {
				data: {
					slug: SITE_GOALS_INTRO_MODAL_BANNER,
					expiration: 0,
				},
			},
		} );

		// The Notifications API unmounts the dismissed notification. Unmounting
		// runs the section-ready hook's cleanup, which clears the widget areas.
		unmount();

		expect(
			registry.select( CORE_UI ).getValue( FORCED_IN_VIEW_WIDGET_AREAS )
		).toBeUndefined();
	} );

	it( 'should start the Site Goals tour when the user clicks "Show me"', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const tour = await confirmModalAndGetTour();

		expect( tour ).toEqual(
			getSiteGoalsTour( {
				hasEcommerceBreakdownNotice: true,
				hasLeadBreakdownNotice: true,
			} )
		);

		// The modal clears its list of widget areas to load when it closes. The
		// tour then sets the same list itself.
		expect(
			registry.select( CORE_UI ).getValue( FORCED_IN_VIEW_WIDGET_AREAS )
		).toEqual( SITE_GOALS_TOUR_PRELOAD_WIDGET_AREAS );
	} );

	describe( 'the breakdown step the tour shows', () => {
		beforeEach( () => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.setDetectedEvents( [
					ENUM_CONVERSION_EVENTS.PURCHASE,
					ENUM_CONVERSION_EVENTS.CONTACT,
				] );
		} );

		it( 'should ask about forms when the Online store widget is switched off', async () => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveGetSiteGoalsSettings( {
					activeWidgets: [ GOAL_TYPES.LEAD ],
				} );

			const tour = await confirmModalAndGetTour();

			expect( tour ).toEqual(
				getSiteGoalsTour( {
					hasEcommerceBreakdownNotice: false,
					hasLeadBreakdownNotice: true,
				} )
			);
		} );

		it( 'should ask about plugins when only the Lead generation widget has its breakdown enabled', async () => {
			registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
				availableCustomDimensions: [
					SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE[
						GOAL_TYPES.LEAD
					],
				],
			} );

			const tour = await confirmModalAndGetTour();

			expect( tour ).toEqual(
				getSiteGoalsTour( {
					hasEcommerceBreakdownNotice: true,
					hasLeadBreakdownNotice: false,
				} )
			);
		} );

		it( 'should drop the breakdown step once the user dismisses the notice', async () => {
			registry
				.dispatch( CORE_USER )
				.receiveGetDismissedItems( [ SITE_GOALS_BREAKDOWN_NOTICE ] );

			const tour = await confirmModalAndGetTour();

			expect( tour ).toEqual(
				getSiteGoalsTour( {
					hasEcommerceBreakdownNotice: false,
					hasLeadBreakdownNotice: false,
				} )
			);
			expect( tour.steps ).toHaveLength( 2 );
		} );

		it( 'should leave the breakdown step out for a view-only user', async () => {
			provideUserAuthentication( registry, { authenticated: false } );

			const tour = await confirmModalAndGetTour(
				[],
				VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY
			);

			expect( tour ).toEqual(
				getSiteGoalsTour( {
					hasEcommerceBreakdownNotice: false,
					hasLeadBreakdownNotice: false,
				} )
			);
		} );
	} );

	describe( 'the insight step the tour shows', () => {
		beforeEach( () => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		} );

		afterEach( () => {
			jest.useRealTimers();
		} );

		it( 'should start at the insight step when the flag is enabled and a notice is on the page', async () => {
			appendInsightNotice();

			const tour = await confirmModalAndGetTour( [
				'siteGoalsInsights',
			] );

			expect( tour ).toEqual(
				getSiteGoalsTour( {
					hasEcommerceBreakdownNotice: true,
					hasLeadBreakdownNotice: true,
					hasInsightNotice: true,
				} )
			);
			expect( tour.steps[ 0 ].target ).toBe(
				'.googlesitekit-site-goals-insight-notice'
			);
		} );

		it( 'should leave the insight step out when the flag is disabled', async () => {
			appendInsightNotice();

			const tour = await confirmModalAndGetTour();

			expect( tour ).toEqual(
				getSiteGoalsTour( {
					hasEcommerceBreakdownNotice: true,
					hasLeadBreakdownNotice: true,
					hasInsightNotice: false,
				} )
			);
			expect( tour.steps[ 0 ].target ).toBe(
				'.googlesitekit-site-goals-primary-action'
			);
		} );

		it( 'should leave the insight step out when no notice is on the page', async () => {
			const tour = await confirmModalAndGetTour( [
				'siteGoalsInsights',
			] );

			expect( tour ).toEqual(
				getSiteGoalsTour( {
					hasEcommerceBreakdownNotice: true,
					hasLeadBreakdownNotice: true,
					hasInsightNotice: false,
				} )
			);
		} );

		/**
		 * Renders the modal while an insight is loading, and clicks "Show me".
		 *
		 * The modal shows while the insight placeholder is on the page. After
		 * the click, the test runs on fake timers, so it can move the wait for
		 * the insight forward.
		 *
		 * @since n.e.x.t
		 *
		 * @return {Promise<Object>} The insight box and the render result.
		 */
		async function clickShowMeWhileInsightLoads() {
			appendTourTarget();
			const insight = appendInsightPlaceholder();

			const result = render( <IntroModalComponent />, {
				registry,
				features: [ 'siteGoalsInsights' ],
			} );

			// The modal doesn't wait for the insight placeholder.
			await waitForIntroModalToShow( result.getByRole );

			jest.useFakeTimers();

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click(
					result.getByRole( 'button', { name: /show me/i } )
				);
			} );

			return { insight, ...result };
		}

		/**
		 * Moves the fake timers forward until the tour has started. Once the
		 * modal is dismissed, the tour waits for the Site Goals section with
		 * its own timers before it starts.
		 *
		 * @since n.e.x.t
		 */
		async function advanceUntilTourStarts() {
			for ( let check = 0; check < 4; check++ ) {
				// eslint-disable-next-line require-await
				await act( async () => {
					jest.advanceTimersByTime( 250 );
				} );
			}
		}

		it( 'should show a spinner on "Show me" and keep the modal open while the insight loads', async () => {
			const { getByRole } = await clickShowMeWhileInsightLoads();

			const showMeButton = getByRole( 'button', { name: /show me/i } );
			expect( showMeButton ).toHaveClass(
				'googlesitekit-button-icon--spinner__running'
			);
			expect( showMeButton ).toBeDisabled();
			expect(
				getByRole( 'button', { name: /maybe later/i } )
			).toBeDisabled();
			expect( getByRole( 'button', { name: /close/i } ) ).toBeDisabled();

			// The modal stays open and the tour hasn't started yet.
			expect( fetchMock ).not.toHaveFetched( dismissItemEndpoint );
			expect( registry.select( CORE_USER ).getCurrentTour() ).toBeFalsy();
		} );

		it( 'should start at the insight step once the insight loads', async () => {
			const { insight, unmount } = await clickShowMeWhileInsightLoads();

			// The insight loads, so its notice takes the placeholder's place.
			insight.replaceChildren();
			appendInsightNotice();

			// eslint-disable-next-line require-await
			await act( async () => {
				jest.advanceTimersByTime( 250 );
			} );

			await advanceUntilTourStarts();
			unmount();

			await waitFor( () => {
				expect( registry.select( CORE_USER ).getCurrentTour() ).toEqual(
					getSiteGoalsTour( {
						hasEcommerceBreakdownNotice: true,
						hasLeadBreakdownNotice: true,
						hasInsightNotice: true,
					} )
				);
			} );
		} );

		it( 'should start without the insight step after 5 seconds when the insight is still loading', async () => {
			const { unmount } = await clickShowMeWhileInsightLoads();

			// Just before the limit, the tour hasn't started yet.
			for ( let check = 0; check < 19; check++ ) {
				// eslint-disable-next-line require-await
				await act( async () => {
					jest.advanceTimersByTime( 250 );
				} );
			}
			expect( fetchMock ).not.toHaveFetched( dismissItemEndpoint );

			// eslint-disable-next-line require-await
			await act( async () => {
				jest.advanceTimersByTime( 250 );
			} );

			await advanceUntilTourStarts();
			unmount();

			await waitFor( () => {
				expect( registry.select( CORE_USER ).getCurrentTour() ).toEqual(
					getSiteGoalsTour( {
						hasEcommerceBreakdownNotice: true,
						hasLeadBreakdownNotice: true,
						hasInsightNotice: false,
					} )
				);
			} );
		} );

		it( 'should not show a spinner when the flag is disabled, even while an insight loads', async () => {
			appendTourTarget();
			appendInsightPlaceholder();

			const { getByRole } = render( <IntroModalComponent />, {
				registry,
			} );

			await waitForIntroModalToShow( getByRole );

			// eslint-disable-next-line require-await
			await act( async () => {
				fireEvent.click( getByRole( 'button', { name: /show me/i } ) );
			} );

			// The click starts the tour right away, as before.
			await waitFor( () => {
				expect( registry.select( CORE_USER ).getCurrentTour() ).toEqual(
					getSiteGoalsTour( {
						hasEcommerceBreakdownNotice: true,
						hasLeadBreakdownNotice: true,
					} )
				);
			} );
			await waitForShowMeDismissalsToSave();
		} );
	} );

	it( 'should navigate to the Site Goals section when the user clicks "Show me"', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		appendTourTarget();

		// Return a known position only for the Site Goals anchor, so the
		// scroll assertion below also checks the selector.
		getNavigationalScrollTopSpy.mockImplementation( ( selector ) => {
			if ( selector === '#site-goals' ) {
				return 12345;
			}

			return 0;
		} );

		const { getByRole } = render( <IntroModalComponent />, {
			registry,
		} );

		await waitForIntroModalToShow( getByRole );

		// The click also dismisses the modal and starts the tour. The async
		// act call lets those updates finish inside the test. The callback
		// itself has nothing to await.
		// eslint-disable-next-line require-await
		await act( async () => {
			fireEvent.click( getByRole( 'button', { name: /show me/i } ) );
		} );

		// The click sets the URL hash, sets the active context, and scrolls
		// to the section anchor, the same actions the navigation chip
		// performs.
		expect( global.location.hash ).toBe( '#site-goals' );
		expect( registry.select( CORE_UI ).getValue( ACTIVE_CONTEXT_ID ) ).toBe(
			'site-goals'
		);
		expect( scrollToSpy ).toHaveBeenCalledWith( {
			top: 12345,
			behavior: 'smooth',
		} );

		await waitForShowMeDismissalsToSave();
	} );

	it( 'saves the confirmed dismissal item before the shared dismissal item when the user clicks "Show me"', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		appendTourTarget();

		const { getByRole } = render( <IntroModalComponent />, {
			registry,
		} );

		await waitForIntroModalToShow( getByRole );

		// The click also dismisses the modal and starts the tour. The async
		// act call lets the dismissal requests finish inside the test.
		// eslint-disable-next-line require-await
		await act( async () => {
			fireEvent.click( getByRole( 'button', { name: /show me/i } ) );
		} );

		await waitForShowMeDismissalsToSave();

		// The confirmed slug must save before the shared slug. Two parallel
		// saves can drop one, and a dropped confirmed slug makes the survey
		// triggers read the wrong segment. Removing the modal from the queue
		// re-persists the shared slug via the Notifications API, so it may
		// appear more than once. The ordering relative to the confirmed slug is
		// what matters.
		const dismissedSlugs = fetchMock
			.calls( dismissItemEndpoint )
			.map( ( [ , request ] ) => JSON.parse( request.body ).data.slug );
		expect( dismissedSlugs[ 0 ] ).toBe(
			SITE_GOALS_INTRO_MODAL_BANNER_CONFIRMED
		);
		expect( dismissedSlugs ).toContain( SITE_GOALS_INTRO_MODAL_BANNER );
		expect(
			dismissedSlugs.indexOf( SITE_GOALS_INTRO_MODAL_BANNER )
		).toBeGreaterThan(
			dismissedSlugs.indexOf( SITE_GOALS_INTRO_MODAL_BANNER_CONFIRMED )
		);
	} );

	it( 'starts the Site Goals tour before it saves either dismissal item when the user clicks "Show me"', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		// Record the running tour as each dismissal is saved. The dashboard
		// hides the setup modals while a tour runs, so the next setup modal in
		// the queue can't show while the modal leaves it.
		const toursWhenSaving = [];
		fetchMock.post(
			dismissItemEndpoint,
			() => {
				toursWhenSaving.push(
					registry.select( CORE_USER ).getCurrentTour()?.slug
				);
				return { body: { success: true }, status: 200 };
			},
			{ overwriteRoutes: true }
		);

		await confirmModalAndGetTour();

		expect( toursWhenSaving.length ).toBeGreaterThanOrEqual( 2 );

		const { slug } = getSiteGoalsTour( {
			hasEcommerceBreakdownNotice: true,
			hasLeadBreakdownNotice: true,
		} );
		toursWhenSaving.forEach( ( tourSlug ) => {
			expect( tourSlug ).toBe( slug );
		} );
	} );

	it( 'does not save the confirmed dismissal item when the user clicks "Maybe later"', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		appendTourTarget();

		const { getByRole } = render( <IntroModalComponent />, {
			registry,
		} );

		await waitForIntroModalToShow( getByRole );

		// The async act call lets the dismissal request finish inside the
		// test.
		// eslint-disable-next-line require-await
		await act( async () => {
			fireEvent.click( getByRole( 'button', { name: /maybe later/i } ) );
		} );

		expect( fetchMock ).toHaveFetched( dismissItemEndpoint, {
			body: {
				data: {
					slug: SITE_GOALS_INTRO_MODAL_BANNER,
					expiration: 0,
				},
			},
		} );
		expect( fetchMock ).not.toHaveFetched( dismissItemEndpoint, {
			body: {
				data: {
					slug: SITE_GOALS_INTRO_MODAL_BANNER_CONFIRMED,
					expiration: 0,
				},
			},
		} );
	} );

	it( 'does not render for an authenticated user without access to Analytics', () => {
		registry
			.dispatch( CORE_MODULES )
			.receiveCheckModuleAccess(
				{ access: false },
				{ slug: MODULE_SLUG_ANALYTICS_4 }
			);
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );

		const { container } = render( <IntroModalComponent />, {
			registry,
		} );

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'still renders for a view-only user with detected events', async () => {
		provideUserAuthentication( registry, { authenticated: false } );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
		appendTourTarget();

		const { getByRole } = render( <IntroModalComponent />, {
			registry,
		} );

		await waitForIntroModalToShow( getByRole );
	} );

	describe( 'checkRequirements', () => {
		const notification =
			ANALYTICS_4_NOTIFICATIONS[ SITE_GOALS_INTRO_MODAL_BANNER ];
		const reportEndpoint = new RegExp(
			'^/google-site-kit/v1/modules/analytics-4/data/report'
		);
		const storeEventReportEndpoint = new RegExp(
			'^/google-site-kit/v1/modules/analytics-4/data/report.*purchase'
		);

		/**
		 * Creates an event count report whose total is the given count.
		 *
		 * @since 1.190.0
		 *
		 * @param {string} eventCount The total, as the string Analytics sends, e.g. `'12'`, not `12`.
		 * @return {Object} The report.
		 */
		function buildEventCountReport( eventCount ) {
			return {
				rows: [ { metricValues: [ { value: eventCount } ] } ],
				totals: [ { metricValues: [ { value: eventCount } ] } ],
			};
		}

		beforeEach( () => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.setDetectedEvents( [ 'purchase', 'contact' ] );
		} );

		it( 'returns `false` when both widgets show the removal notice', async () => {
			provideSiteInfo( registry, {
				hasActiveEcommerceEventProviders: false,
				hasActiveLeadEventProviders: false,
			} );
			fetchMock.get( reportEndpoint, {
				body: buildEventCountReport( '0' ),
			} );

			const isActive = await notification.checkRequirements(
				registry,
				VIEW_CONTEXT_MAIN_DASHBOARD
			);

			expect( isActive ).toBe( false );
			expect( fetchMock ).toHaveFetchedTimes( 2, reportEndpoint );
		} );

		it( 'returns `true` without requesting the lead event report when a form plugin is active', async () => {
			provideSiteInfo( registry, {
				hasActiveEcommerceEventProviders: false,
				hasActiveLeadEventProviders: true,
			} );
			fetchMock.get( reportEndpoint, {
				body: buildEventCountReport( '0' ),
			} );

			const isActive = await notification.checkRequirements(
				registry,
				VIEW_CONTEXT_MAIN_DASHBOARD
			);

			expect( isActive ).toBe( true );
			expect( fetchMock ).toHaveFetchedTimes( 1, reportEndpoint );
			expect( fetchMock ).toHaveFetchedTimes(
				1,
				storeEventReportEndpoint
			);
		} );

		it( 'returns `true` when no plugin for either goal type is active but both event reports count at least one event', async () => {
			provideSiteInfo( registry, {
				hasActiveEcommerceEventProviders: false,
				hasActiveLeadEventProviders: false,
			} );
			fetchMock.get( reportEndpoint, {
				body: buildEventCountReport( '12' ),
			} );

			const isActive = await notification.checkRequirements(
				registry,
				VIEW_CONTEXT_MAIN_DASHBOARD
			);

			expect( isActive ).toBe( true );
		} );

		describe( 'before the site info loads', () => {
			let baseData;

			beforeEach( () => {
				baseData = global._googlesitekitBaseData;
				global._googlesitekitBaseData = {
					...baseData,
					hasActiveEcommerceEventProviders: false,
					hasActiveLeadEventProviders: false,
				};

				registry = createTestRegistry();
				provideModules( registry, [
					{
						slug: MODULE_SLUG_ANALYTICS_4,
						active: true,
						connected: true,
					},
				] );
				provideUserAuthentication( registry );
				registry
					.dispatch( CORE_MODULES )
					.receiveCheckModuleAccess(
						{ access: true },
						{ slug: MODULE_SLUG_ANALYTICS_4 }
					);
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
					detectedEvents: [ 'purchase', 'contact' ],
				} );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetSiteGoalsSettings( {
						activeWidgets: [ 'ecommerce', 'lead' ],
					} );
			} );

			afterEach( () => {
				global._googlesitekitBaseData = baseData;
			} );

			it( 'returns `false` when both widgets show the removal notice', async () => {
				fetchMock.get( reportEndpoint, {
					body: buildEventCountReport( '0' ),
				} );

				const isActive = await notification.checkRequirements(
					registry,
					VIEW_CONTEXT_MAIN_DASHBOARD
				);

				expect( isActive ).toBe( false );
			} );
		} );
	} );

	describe( 'view tracking', () => {
		// The modal's content renders inside a fixed-position Dialog, so the
		// `<Notification>` wrapper's own observer never sees it. `BannerModal`
		// observes its own graphic with `withIntersectionObserver`, so
		// simulating that observer's intersection fires the modal's `onView`
		// and makes `<Notification>` send the `view_notification` event.
		const { simulateAllIntersections } = mockIntersectionObserver();

		it( 'sends the view_notification event once the modal comes into view', async () => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.setDetectedEvents( [ ENUM_CONVERSION_EVENTS.PURCHASE ] );
			appendTourTarget();

			const { getByRole } = render( <IntroModalComponent />, {
				registry,
			} );

			await waitForIntroModalToShow( getByRole );

			// Simulate the modal's graphic coming into view.
			act( () => {
				simulateAllIntersections( true );
			} );

			await waitFor( () => {
				expect( trackEvents.view ).toHaveBeenCalledWith(
					INTRO_MODAL_VARIANTS.ECOMMERCE,
					undefined
				);
			} );
		} );
	} );
} );
