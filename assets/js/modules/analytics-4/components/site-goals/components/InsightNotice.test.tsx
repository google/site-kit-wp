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
import { VIEW_CONTEXT_MAIN_DASHBOARD } from '@/js/googlesitekit/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { conversionInsightsFeedbackEndpoint } from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { conversionInsight } from '@/js/modules/analytics-4/datastore/__fixtures__';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import * as tracking from '@/js/util/tracking';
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
		freezeFetch(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights'
			)
		);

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
	 * Makes the form tabs `contact-form` and `newsletter` ready, each with an
	 * insight in the store.
	 *
	 * @since 1.194.0
	 *
	 * @return {void}
	 */
	function receiveTabInsights() {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveIsGatheringData( false );
		// The form tabs show insights only once the form ID dimension has
		// left the partial data state.
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
			resourceAvailabilityDates: {
				customDimension: { googlesitekit_form_id: 20260101 },
			},
		} );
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
} );
