/**
 * Site Goals insight notice tests.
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
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import {
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
} from '@/js/googlesitekit/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE,
	SITE_GOALS_BREAKDOWN_OTHER_SOURCES_TAB_ID,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import {
	conversionInsightsEndpoint,
	conversionInsightsFeedbackEndpoint,
} from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { conversionInsight } from '@/js/modules/analytics-4/datastore/__fixtures__';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { ERROR_CODE_CONVERSION_INSIGHT_TIMEOUT } from '@/js/modules/analytics-4/datastore/conversion-insights';
import { ErrorObject } from '@/js/util/errors';
import * as tracking from '@/js/util/tracking';
import { mockIntersectionObserver } from '@tests/js/mock-browser-utils';
import { dismissItemEndpoint } from '@tests/js/mock-dismiss-item-endpoints';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import {
	act,
	createTestRegistry,
	fireEvent,
	freezeFetch,
	provideUserCapabilities,
	render,
	waitFor,
} from '@tests/js/test-utils';
import InsightNotice from './InsightNotice';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'InsightNotice', () => {
	let registry: WPDataRegistry;

	const { simulateIntersection } = mockIntersectionObserver();

	beforeEach( () => {
		registry = createTestRegistry();
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-11-25' );
		provideUserCapabilities( registry );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
	} );

	afterEach( () => {
		mockTrackEvent.mockClear();
	} );

	it( 'should render a placeholder inside the live region while the insight loads', () => {
		freezeFetch( conversionInsightsEndpoint );

		const { getByRole } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry }
		);

		expect(
			getByRole( 'status' ).querySelector(
				'.googlesitekit-preview-block.googlesitekit-ai-insight-preview'
			)
		).toBeInTheDocument();
	} );

	it( 'should render the AI icon, the insight’s text, and its explanation with bold parts in a polite live region', () => {
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				interactionID: '01M4ZDVWTA3J4SBF8QX8NVXT93',
				scenario: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
				code: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
				text: 'Leads are up **60%** over the past 28 days.',
				actionableRecommendation:
					'Both more site traffic and a higher conversion rate contributed.',
			},
			{ goalType: GOAL_TYPES.LEAD, tabID: '', endDate: '2026-11-24' }
		);

		const { container, getByRole } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry }
		);

		const notice = getByRole( 'status' );

		expect( notice ).toHaveAttribute( 'aria-live', 'polite' );
		expect( notice ).toHaveTextContent(
			/^AI-generatedLeads are up 60% over the past 28 days\. Both more site traffic and a higher conversion rate contributed\.$/
		);
		expect( container.querySelector( 'strong' ) ).toHaveTextContent(
			/^60%$/
		);
	} );

	it( 'should render only the insight’s text when it has no explanation', () => {
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				interactionID: '01M4ZDVWTA3J4SBF8QX8NVXT93',
				scenario: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
				code: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
				text: 'Leads are up 60% over the past 28 days.',
				actionableRecommendation: null,
			},
			{ goalType: GOAL_TYPES.LEAD, tabID: '', endDate: '2026-11-24' }
		);

		const { getByRole } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry }
		);

		expect( getByRole( 'status' ) ).toHaveTextContent(
			/^AI-generatedLeads are up 60% over the past 28 days\.$/
		);
	} );

	it( 'should render an empty live region when the insight has nothing to show', () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( null, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2026-11-24',
			} );

		const { getByRole } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry }
		);

		expect( getByRole( 'status' ) ).toBeEmptyDOMElement();
	} );

	it( 'should render an empty live region when the widget can’t show an insight', () => {
		registry.dispatch( CORE_USER ).setDateRangeSelection( {
			type: 'preset',
			slug: 'last-7-days',
		} );

		const { getByRole } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry }
		);

		expect( getByRole( 'status' ) ).toBeEmptyDOMElement();
	} );

	it( 'should keep the live region on the page while the insight is hidden, so it is announced when it shows again', () => {
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				interactionID: '01M4ZDVWTA3J4SBF8QX8NVXT93',
				scenario: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
				code: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
				text: 'Leads are up 60% over the past 28 days.',
				actionableRecommendation: null,
			},
			{ goalType: GOAL_TYPES.LEAD, tabID: '', endDate: '2026-11-24' }
		);

		const { getByRole } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry }
		);

		const liveRegion = getByRole( 'status' );

		act( () => {
			registry.dispatch( CORE_USER ).setDateRangeSelection( {
				type: 'preset',
				slug: 'last-7-days',
			} );
		} );

		expect( getByRole( 'status' ) ).toBe( liveRegion );
		expect( liveRegion ).toBeEmptyDOMElement();

		act( () => {
			registry.dispatch( CORE_USER ).setDateRangeSelection( {
				type: 'preset',
				slug: 'last-28-days',
			} );
		} );

		expect( getByRole( 'status' ) ).toBe( liveRegion );
		expect( liveRegion ).toHaveTextContent(
			'Leads are up 60% over the past 28 days.'
		);
	} );

	it( 'should set aria-atomic="false" on the live region, so a screen reader reads only what changed inside it', () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( null, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2026-11-24',
			} );

		const { getByRole } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry }
		);

		expect( getByRole( 'status' ) ).toHaveAttribute(
			'aria-atomic',
			'false'
		);
	} );

	it( 'should render the thumbs in a group named “Is this accurate?” inside the notice with an insight', () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2026-11-24',
			} );

		const { getByRole } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect(
			getByRole( 'group', { name: 'Is this accurate?' } ).closest(
				'.googlesitekit-site-goals-insight-notice'
			)
		).toBeInTheDocument();
	} );

	it.each< [ GoalType, string ] >( [
		[ GOAL_TYPES.LEAD, 'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL' ],
		[ GOAL_TYPES.ECOMMERCE, 'ecommerce:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL' ],
	] )(
		'should label the GA event of the thumbs with the %s goal type, as %s',
		async ( goalType, label ) => {
			freezeFetch( conversionInsightsFeedbackEndpoint );
			fetchMock.post( feedbackEndpoint, { body: { success: true } } );
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveConversionInsight( conversionInsight, {
					goalType,
					tabID: '',
					endDate: '2026-11-24',
				} );

			const { getByRole, waitForRegistry } = render(
				<InsightNotice goalType={ goalType } tabID="" />,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'No, this was not helpful' } )
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'mainDashboard_site-goals-insight-survey',
				'vote_down',
				label
			);

			await waitForRegistry();
		}
	);

	/**
	 * Takes the breakdown dimension of a goal type out of the partial data
	 * state, so each tab of its widget can show an insight.
	 *
	 * @since n.e.x.t
	 *
	 * @param {string} goalType The goal type of the widget.
	 * @return {void}
	 */
	function provideBreakdownOutOfPartialData( goalType: GoalType ) {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveIsGatheringData( false );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
			resourceAvailabilityDates: {
				customDimension: {
					[ SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE[
						goalType
					] ]: 20260101,
				},
			},
		} );
	}

	/**
	 * Makes the form tabs `contact-form` and `newsletter` ready, each with an
	 * insight in the store.
	 *
	 * @since n.e.x.t
	 *
	 * @return {void}
	 */
	function receiveTabInsights() {
		provideBreakdownOutOfPartialData( GOAL_TYPES.LEAD );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: 'contact-form',
				endDate: '2026-11-24',
			} );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				interactionID: '01M7Q3WVB3D4G1X62C99R321FA',
			},
			{
				goalType: GOAL_TYPES.LEAD,
				tabID: 'newsletter',
				endDate: '2026-11-24',
			}
		);
	}

	it( 'should keep a vote for each tab’s insight, and send no second one when a tab shows again before the service answers', async () => {
		freezeFetch( conversionInsightsFeedbackEndpoint, { repeat: 3 } );
		fetchMock.post( feedbackEndpoint, { body: { success: true } } );
		receiveTabInsights();

		const { getByRole, rerender, waitForRegistry } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="contact-form" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched(
				conversionInsightsFeedbackEndpoint,
				{
					body: {
						data: { interactionID: '01M7Q3WVB3D4G1X62C99R321F9' },
					},
					matchPartialBody: true,
				}
			)
		);

		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="newsletter" />
		);

		expect(
			getByRole( 'button', {
				name: 'Yes, this was helpful',
				pressed: false,
			} )
		).toBeInTheDocument();

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched(
				conversionInsightsFeedbackEndpoint,
				{
					body: {
						data: {
							interactionID: '01M7Q3WVB3D4G1X62C99R321FA',
							sentiment: 'NEGATIVE',
						},
					},
					matchPartialBody: true,
				}
			)
		);

		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="contact-form" />
		);

		expect(
			getByRole( 'button', {
				name: 'Yes, this was helpful',
				pressed: true,
			} )
		).toBeInTheDocument();

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);
		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			1,
			conversionInsightsFeedbackEndpoint,
			{
				body: {
					data: { interactionID: '01M7Q3WVB3D4G1X62C99R321F9' },
				},
				matchPartialBody: true,
			}
		);
	} );

	it( 'should show no “Thanks for the feedback!” beside the next tab’s insight, after a reason on the first tab', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: { success: true },
		} );
		fetchMock.post( feedbackEndpoint, { body: { success: true } } );
		fetchMock.post( dismissItemEndpoint, ( _url, { body } ) => [
			JSON.parse( body as string ).data.slug,
		] );
		receiveTabInsights();

		const { getByRole, getByText, queryByText, rerender, waitForRegistry } =
			render(
				<InsightNotice
					goalType={ GOAL_TYPES.LEAD }
					tabID="contact-form"
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);
		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'Told me something I hadn’t noticed',
			} )
		);

		await waitFor( () =>
			expect(
				getByText( 'Thanks for the feedback!' )
			).toBeInTheDocument()
		);

		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="newsletter" />
		);

		expect(
			queryByText( 'Thanks for the feedback!' )
		).not.toBeInTheDocument();

		await waitForRegistry();
	} );

	it( 'should show no “Thanks for the feedback!” beside a new insight of the same widget, after a reason on the first one', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: { success: true },
		} );
		fetchMock.post( feedbackEndpoint, { body: { success: true } } );
		fetchMock.post( dismissItemEndpoint, ( _url, { body } ) => [
			JSON.parse( body as string ).data.slug,
		] );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2026-11-24',
			} );

		const { getByRole, getByText, queryByText, waitForRegistry } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);
		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'Told me something I hadn’t noticed',
			} )
		);

		await waitFor( () =>
			expect(
				getByText( 'Thanks for the feedback!' )
			).toBeInTheDocument()
		);

		act( () => {
			registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
				{
					...conversionInsight,
					interactionID: '01M7Q3WVB3D4G1X62C99R321FA',
				},
				{ goalType: GOAL_TYPES.LEAD, tabID: '', endDate: '2026-11-24' }
			);
		} );

		expect(
			queryByText( 'Thanks for the feedback!' )
		).not.toBeInTheDocument();

		await waitForRegistry();
	} );

	/**
	 * Puts the insight of a widget or a tab in the store as one with nothing
	 * to show. A given error goes in first, as the error of its request.
	 *
	 * @since n.e.x.t
	 *
	 * @param {string} goalType The goal type of the widget.
	 * @param {string} tabID    The tab, or an empty string for the whole widget.
	 * @param {Object} [error]  The error of the request, for one that failed.
	 * @return {void}
	 */
	function receiveNoInsight(
		goalType: GoalType,
		tabID: string,
		error?: ErrorObject
	) {
		if ( error ) {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.setErrorForSelector( error, 'getConversionInsight', [
					goalType,
					tabID,
					'2026-11-24',
				] );
		}

		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( null, {
				goalType,
				tabID,
				endDate: '2026-11-24',
			} );
	}

	/**
	 * Renders the notice of a widget or a tab, and brings its live region
	 * into view.
	 *
	 * @since n.e.x.t
	 *
	 * @param {string} goalType      The goal type of the widget.
	 * @param {string} tabID         The open tab, or an empty string for the whole widget.
	 * @param {string} [viewContext] The view context of the dashboard, `mainDashboard` by default.
	 * @return {Object} What `render()` returns.
	 */
	function renderInView(
		goalType: GoalType,
		tabID: string,
		viewContext = VIEW_CONTEXT_MAIN_DASHBOARD
	) {
		const result = render(
			<InsightNotice goalType={ goalType } tabID={ tabID } />,
			{ registry, viewContext }
		);

		act( () => {
			simulateIntersection( result.getByRole( 'status' ) );
		} );

		return result;
	}

	/**
	 * Brings the notice of the insight that shows into view.
	 *
	 * @since n.e.x.t
	 *
	 * @param {Element} container The element the notice renders in.
	 * @return {void}
	 */
	function bringNoticeIntoView( container: Element ) {
		act( () => {
			simulateIntersection(
				container.querySelector(
					'.googlesitekit-site-goals-insight-notice'
				) as Element
			);
		} );
	}

	it( 'should send insight_unavailable with lead:no_insight once the live region comes into view', () => {
		receiveNoInsight( GOAL_TYPES.LEAD, '' );

		const { getByRole } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect( mockTrackEvent ).not.toHaveBeenCalled();

		act( () => {
			simulateIntersection( getByRole( 'status' ) );
		} );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'lead:no_insight'
		);
	} );

	it( 'should send insight_unavailable with lead:no_insight once the insight finishes loading with none to show, after the live region came into view while it loaded', () => {
		freezeFetch( conversionInsightsEndpoint );

		renderInView( GOAL_TYPES.LEAD, '' );

		expect( mockTrackEvent ).not.toHaveBeenCalled();

		act( () => {
			receiveNoInsight( GOAL_TYPES.LEAD, '' );
		} );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'lead:no_insight'
		);
	} );

	it.each< [ string, string, ErrorObject ] >( [
		[
			'lead:error_429',
			'for a request that failed with a 429',
			{
				code: 'request_failed',
				message: 'The service refused the request.',
				data: { status: 429 },
			},
		],
		[
			'lead:error_timeout',
			'once the wait for the insight runs out',
			{
				code: ERROR_CODE_CONVERSION_INSIGHT_TIMEOUT,
				message: 'The generated insight took too long.',
			},
		],
		[
			'lead:error_unknown',
			'for a failed request with no HTTP status',
			{
				code: 'fetch_error',
				message: 'Could not get a valid response from the server.',
			},
		],
	] )(
		'should send insight_unavailable with %s %s',
		( label, _description, error ) => {
			receiveNoInsight( GOAL_TYPES.LEAD, '', error );

			renderInView( GOAL_TYPES.LEAD, '' );

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'mainDashboard_site-goals-insight',
				'insight_unavailable',
				label
			);
		}
	);

	it.each< [ string, string, () => void ] >( [
		[
			'another date range',
			'',
			() => {
				registry.dispatch( CORE_USER ).setDateRangeSelection( {
					type: 'preset',
					slug: 'last-7-days',
				} );
			},
		],
		[
			'a tab whose breakdown is in the partial data state',
			'contact-form',
			() => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				// The form ID dimension has data only since a day inside the
				// selected range.
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						customDimension: { googlesitekit_form_id: 20261101 },
					},
				} );
			},
		],
		[
			'the “Other sources” tab',
			SITE_GOALS_BREAKDOWN_OTHER_SOURCES_TAB_ID,
			() => provideBreakdownOutOfPartialData( GOAL_TYPES.LEAD ),
		],
	] )(
		'should send no event when the widget can’t show an insight, on %s',
		( _description, tabID, setUp ) => {
			setUp();
			receiveNoInsight( GOAL_TYPES.LEAD, tabID );

			renderInView( GOAL_TYPES.LEAD, tabID );

			expect( mockTrackEvent ).not.toHaveBeenCalled();
		}
	);

	it( 'should send insight_unavailable for a second tab with the same reason', () => {
		provideBreakdownOutOfPartialData( GOAL_TYPES.LEAD );
		receiveNoInsight( GOAL_TYPES.LEAD, 'contact-form' );
		receiveNoInsight( GOAL_TYPES.LEAD, 'newsletter' );

		const { rerender } = renderInView( GOAL_TYPES.LEAD, 'contact-form' );

		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="newsletter" />
		);

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 2 );
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			2,
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'lead:no_insight'
		);
	} );

	it( 'should send insight_unavailable with the reason of each tab’s own request', () => {
		provideBreakdownOutOfPartialData( GOAL_TYPES.LEAD );
		receiveNoInsight( GOAL_TYPES.LEAD, 'contact-form' );
		receiveNoInsight( GOAL_TYPES.LEAD, 'newsletter', {
			code: 'request_failed',
			message: 'The service refused the request.',
			data: { status: 429 },
		} );

		const { rerender } = renderInView( GOAL_TYPES.LEAD, 'contact-form' );

		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="newsletter" />
		);

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 2 );
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			1,
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'lead:no_insight'
		);
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			2,
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'lead:error_429'
		);
	} );

	it( 'should send insight_unavailable with each widget’s own reason, when neither widget has tabs', () => {
		receiveNoInsight( GOAL_TYPES.LEAD, '' );
		receiveNoInsight( GOAL_TYPES.ECOMMERCE, '', {
			code: 'request_failed',
			message: 'The service refused the request.',
			data: { status: 429 },
		} );

		const { getAllByRole } = render(
			<div>
				<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />
				<InsightNotice goalType={ GOAL_TYPES.ECOMMERCE } tabID="" />
			</div>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		const [ leadRegion, ecommerceRegion ] = getAllByRole( 'status' );

		act( () => {
			simulateIntersection( leadRegion );
			simulateIntersection( ecommerceRegion );
		} );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 2 );
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			1,
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'lead:no_insight'
		);
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			2,
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'ecommerce:error_429'
		);
	} );

	it( 'should send no second insight_unavailable when a tab shows again', () => {
		provideBreakdownOutOfPartialData( GOAL_TYPES.LEAD );
		receiveNoInsight( GOAL_TYPES.LEAD, 'contact-form' );
		// The second tab sends nothing while its insight loads, so the count
		// checks the first tab alone.
		freezeFetch( conversionInsightsEndpoint );

		const { rerender } = renderInView( GOAL_TYPES.LEAD, 'contact-form' );

		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="newsletter" />
		);
		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="contact-form" />
		);

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'lead:no_insight'
		);
	} );

	it( 'should send no second insight_unavailable when the notice renders again in the same page load', () => {
		receiveNoInsight( GOAL_TYPES.LEAD, '' );

		const { unmount } = renderInView( GOAL_TYPES.LEAD, '' );

		unmount();
		renderInView( GOAL_TYPES.LEAD, '' );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'lead:no_insight'
		);
	} );

	it( 'should label both events of the Online store widget with ecommerce', () => {
		provideBreakdownOutOfPartialData( GOAL_TYPES.ECOMMERCE );
		receiveNoInsight( GOAL_TYPES.ECOMMERCE, 'woocommerce' );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.ECOMMERCE,
				tabID: 'easy-digital-downloads',
				endDate: '2026-11-24',
			} );

		const { container, rerender } = renderInView(
			GOAL_TYPES.ECOMMERCE,
			'woocommerce'
		);

		rerender(
			<InsightNotice
				goalType={ GOAL_TYPES.ECOMMERCE }
				tabID="easy-digital-downloads"
			/>
		);
		bringNoticeIntoView( container );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 2 );
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			1,
			'mainDashboard_site-goals-insight',
			'insight_unavailable',
			'ecommerce:no_insight'
		);
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			2,
			'mainDashboard_site-goals-insight',
			'view_notification',
			'ecommerce:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);
	} );

	it( 'should start the category of both events with mainDashboardViewOnly on the view-only dashboard', () => {
		provideBreakdownOutOfPartialData( GOAL_TYPES.LEAD );
		receiveNoInsight( GOAL_TYPES.LEAD, 'contact-form' );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: 'newsletter',
				endDate: '2026-11-24',
			} );

		const { container, rerender } = renderInView(
			GOAL_TYPES.LEAD,
			'contact-form',
			VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY
		);

		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="newsletter" />
		);
		bringNoticeIntoView( container );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 2 );
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			1,
			'mainDashboardViewOnly_site-goals-insight',
			'insight_unavailable',
			'lead:no_insight'
		);
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			2,
			'mainDashboardViewOnly_site-goals-insight',
			'view_notification',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);
	} );

	it( 'should send view_notification with lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL once the notice comes into view, and not before', () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2026-11-24',
			} );

		const { container } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect( mockTrackEvent ).not.toHaveBeenCalled();

		bringNoticeIntoView( container );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight',
			'view_notification',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);
	} );

	it( 'should send view_notification only once the notice comes into view, when the live region came into view while the insight loaded', () => {
		freezeFetch( conversionInsightsEndpoint );

		const { container } = renderInView( GOAL_TYPES.LEAD, '' );

		act( () => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveConversionInsight( conversionInsight, {
					goalType: GOAL_TYPES.LEAD,
					tabID: '',
					endDate: '2026-11-24',
				} );
		} );

		expect( mockTrackEvent ).not.toHaveBeenCalled();

		bringNoticeIntoView( container );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight',
			'view_notification',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);
	} );

	it( 'should send view_notification for a second tab with the same scenario', () => {
		receiveTabInsights();

		const { container, rerender } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="contact-form" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		bringNoticeIntoView( container );

		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="newsletter" />
		);

		bringNoticeIntoView( container );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 2 );
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			2,
			'mainDashboard_site-goals-insight',
			'view_notification',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);
	} );

	it( 'should send view_notification with the scenario of each tab’s own insight', () => {
		provideBreakdownOutOfPartialData( GOAL_TYPES.LEAD );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: 'contact-form',
				endDate: '2026-11-24',
			} );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				interactionID: '01M7Q3WVB3D4G1X62C99R321FA',
				scenario: 'DECLINE_VOL_DOWN_CR_FLAT',
			},
			{
				goalType: GOAL_TYPES.LEAD,
				tabID: 'newsletter',
				endDate: '2026-11-24',
			}
		);

		const { container, rerender } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="contact-form" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		bringNoticeIntoView( container );

		rerender(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="newsletter" />
		);

		bringNoticeIntoView( container );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 2 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight',
			'view_notification',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight',
			'view_notification',
			'lead:DECLINE_VOL_DOWN_CR_FLAT'
		);
	} );

	it( 'should send no second view_notification when the notice renders again in the same page load', () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( conversionInsight, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2026-11-24',
			} );

		const { container, unmount } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		bringNoticeIntoView( container );
		unmount();

		const { container: containerAgain } = render(
			<InsightNotice goalType={ GOAL_TYPES.LEAD } tabID="" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		bringNoticeIntoView( containerAgain );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight',
			'view_notification',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);
	} );
} );
