/**
 * Site Goals insight feedback tests.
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
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { conversionInsight } from '@/js/modules/analytics-4/datastore/__fixtures__';
import * as tracking from '@/js/util/tracking';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import {
	createTestRegistry,
	fireEvent,
	freezeFetch,
	provideUserCapabilities,
	render,
	waitFor,
} from '@tests/js/test-utils';
import InsightFeedback from './InsightFeedback';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'InsightFeedback', () => {
	let registry: WPDataRegistry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideUserCapabilities( registry );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

		fetchMock.post( feedbackEndpoint, { body: { success: true } } );
		fetchMock.post(
			new RegExp( '^/google-site-kit/v1/core/user/data/dismiss-item' ),
			{ body: [] }
		);
	} );

	afterEach( () => {
		mockTrackEvent.mockClear();
	} );

	it( 'should send a thumbs up as one `POSITIVE` vote, track it, send it as general feedback, and trigger no survey', async () => {
		fetchMock.post(
			new RegExp( '^/google-site-kit/v1/core/user/data/survey-trigger' ),
			{ body: {} }
		);
		fetchMock.post(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			),
			{ body: { success: true } }
		);

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight-survey',
			'vote_up',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_insight_lead_generation',
						key: 'vote',
						value: 'up',
					},
				},
			} )
		);
		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			1,
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			),
			{
				body: {
					data: {
						interactionID: '01M7Q3WVB3D4G1X62C99R321F9',
						scenario: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
						sentiment: 'POSITIVE',
						reasons: [],
					},
				},
			}
		);
		expect( fetchMock ).not.toHaveFetched(
			new RegExp( '^/google-site-kit/v1/core/user/data/survey-trigger' )
		);
	} );

	it( 'should track a vote on the Online store widget’s insight with the `ecommerce` label, and send it in the `site_goals_insight_online_store` group', async () => {
		fetchMock.post(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			),
			{ body: { success: true } }
		);

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.ECOMMERCE }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight-survey',
			'vote_up',
			'ecommerce:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_insight_online_store',
						key: 'vote',
						value: 'up',
					},
				},
			} )
		);
		await waitForRegistry();
	} );

	it.each( [
		[
			'Yes, this was helpful',
			[
				'Saved me time — I didn’t have to dig through the numbers',
				'Told me something I hadn’t noticed',
				'Helped me understand why the numbers changed',
			],
		],
		[
			'No, this was not helpful',
			[
				'Doesn’t match the numbers shown below',
				'Too obvious / Just restates the numbers',
				'I didn’t understand why the numbers changed',
			],
		],
	] )(
		'should open "Is this accurate?" with the reasons for "%s" and the notice below them',
		async ( buttonName, reasons ) => {
			freezeFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
				)
			);

			const { getByRole, getAllByRole, waitForRegistry } = render(
				<InsightFeedback
					goalType={ GOAL_TYPES.LEAD }
					insight={ conversionInsight }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click( getByRole( 'button', { name: buttonName } ) );

			expect(
				getAllByRole( 'menuitem' ).map( ( item ) => item.textContent )
			).toEqual( reasons );
			expect(
				getByRole( 'menu', { name: 'Is this accurate?' } )
			).toHaveAccessibleDescription(
				'Your feedback, the generated insight, and associated site metrics will be sent to Google and retained for up to 60 days to help improve Site Kit features'
			);

			await waitForRegistry();
		}
	);

	it.each( [
		[
			'No, this was not helpful',
			'vote_down',
			'Doesn’t match the numbers shown below',
			'NEGATIVE',
			'INACCURATE_DATA',
		],
		[
			'Yes, this was helpful',
			'vote_up',
			'Saved me time — I didn’t have to dig through the numbers',
			'POSITIVE',
			'SAVED_TIME',
		],
	] )(
		'should track "%s" as `%s`, and send "%s" as a second vote with `%s` and `%s`',
		async ( buttonName, action, reason, sentiment, code ) => {
			fetchMock.post(
				new RegExp(
					'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
				),
				{ body: { success: true } }
			);

			const { getByRole, findByText, waitForRegistry } = render(
				<InsightFeedback
					goalType={ GOAL_TYPES.LEAD }
					insight={ conversionInsight }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click( getByRole( 'button', { name: buttonName } ) );

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'mainDashboard_site-goals-insight-survey',
				action,
				'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
			);

			fireEvent.click( getByRole( 'menuitem', { name: reason } ) );

			expect(
				await findByText( 'Thanks for the feedback!' )
			).toBeInTheDocument();
			await waitForRegistry();

			expect( fetchMock ).toHaveFetchedTimes(
				2,
				new RegExp(
					'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
				)
			);
			expect( fetchMock ).toHaveFetched(
				new RegExp(
					'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
				),
				{
					body: {
						data: {
							interactionID: '01M7Q3WVB3D4G1X62C99R321F9',
							scenario: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
							sentiment,
							reasons: [ code ],
						},
					},
				}
			);
		}
	);

	it( 'should send nothing more when the menu closes without a reason', async () => {
		fetchMock.post(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			),
			{ body: { success: true } }
		);

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);
		fireEvent.keyDown( getByRole( 'menu' ), { key: 'Escape' } );
		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			1,
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			)
		);
	} );

	it( 'should press the thumb of a vote kept from an earlier page load, and send no vote on a click, but track it', async () => {
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [
				'conversion-insight-vote-01M7Q3WVB3D4G1X62C99R321F9-down',
			] );
		fetchMock.post(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			),
			{ body: { success: true } }
		);

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);
		await waitForRegistry();

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight-survey',
			'vote_up',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);
		expect( fetchMock ).not.toHaveFetched(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			)
		);
	} );

	it( 'should send no second vote from a new mount while the first vote waits for its answer', async () => {
		freezeFetch(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			),
			{ repeat: 2 }
		);

		const { getByRole, unmount } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);
		unmount();

		const remounted = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect(
			remounted.getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );

		fireEvent.click(
			remounted.getByRole( 'button', {
				name: 'No, this was not helpful',
			} )
		);
		await remounted.waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			1,
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			)
		);
	} );

	it( 'should keep the vote of each insight apart', async () => {
		freezeFetch(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			),
			{ repeat: 2 }
		);

		const { getAllByRole, waitForRegistry } = render(
			<div>
				<InsightFeedback
					goalType={ GOAL_TYPES.LEAD }
					insight={ conversionInsight }
				/>
				<InsightFeedback
					goalType={ GOAL_TYPES.LEAD }
					insight={ {
						...conversionInsight,
						interactionID: '01JDQ0000000000000000000AB',
					} }
				/>
			</div>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getAllByRole( 'button', { name: 'Yes, this was helpful' } )[ 0 ]
		);
		fireEvent.keyDown( getAllByRole( 'menu' )[ 0 ], { key: 'Escape' } );

		expect(
			getAllByRole( 'button', { name: 'Yes, this was helpful' } )[ 1 ]
		).toHaveAttribute( 'aria-pressed', 'false' );

		fireEvent.click(
			getAllByRole( 'button', { name: 'No, this was not helpful' } )[ 1 ]
		);
		await waitForRegistry();

		expect( fetchMock ).toHaveFetched(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
			),
			{
				body: {
					data: {
						interactionID: '01JDQ0000000000000000000AB',
						scenario: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
						sentiment: 'NEGATIVE',
						reasons: [],
					},
				},
			}
		);
	} );

	it.each( [
		[ 'without an `interactionID`', { interactionID: null } ],
		[ 'without a `scenario`', { scenario: null } ],
	] )( 'should render no thumbs for an insight %s', ( _, field ) => {
		const { container } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ { ...conversionInsight, ...field } }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'should render no thumbs while the dismissed items load', () => {
		registry = createTestRegistry();
		freezeFetch(
			new RegExp( '^/google-site-kit/v1/core/user/data/dismissed-items' )
		);

		const { container } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'should render no thumbs on the view-only dashboard', () => {
		const { container } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY }
		);

		expect( container ).toBeEmptyDOMElement();
	} );
} );
