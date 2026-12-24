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
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import {
	VIEW_CONTEXT_ENTITY_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
} from '@/js/googlesitekit/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { conversionInsightsFeedbackEndpoint } from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { conversionInsight } from '@/js/modules/analytics-4/datastore/__fixtures__';
import * as tracking from '@/js/util/tracking';
import {
	dismissItemEndpoint,
	dismissedItemsEndpoint,
} from '@tests/js/mock-dismiss-item-endpoints';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import {
	act,
	createTestRegistry,
	fireEvent,
	freezeFetch,
	provideUserCapabilities,
	render,
	waitFor,
	waitForDefaultTimeouts,
	waitForTimeouts,
	within,
} from '@tests/js/test-utils';
import InsightFeedback from './InsightFeedback';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'InsightFeedback', () => {
	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideUserCapabilities( registry );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

		fetchMock.post( feedbackEndpoint, { body: { success: true } } );
		fetchMock.post( dismissItemEndpoint, ( _url, { body } ) => [
			JSON.parse( body as string ).data.slug,
		] );
	} );

	afterEach( () => {
		mockTrackEvent.mockClear();
	} );

	it( 'should name the thumbs with the answers to “Is this accurate?”', () => {
		const { getByRole } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		const [ thumbUp, thumbDown ] = within(
			getByRole( 'group', { name: 'Is this accurate?' } )
		).getAllByRole( 'button' );

		expect( thumbUp ).toHaveAccessibleName( 'Yes, this is accurate' );
		expect( thumbDown ).toHaveAccessibleName( 'No, this is not accurate' );
	} );

	it( 'should send one vote with POSITIVE and no reasons on a thumbs up', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: { success: true },
		} );

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint )
		);
		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			1,
			conversionInsightsFeedbackEndpoint
		);
		expect( fetchMock ).toHaveFetched( conversionInsightsFeedbackEndpoint, {
			body: {
				data: {
					interactionID: '01M7Q3WVB3D4G1X62C99R321F9',
					scenario: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
					sentiment: 'POSITIVE',
				},
			},
		} );
	} );

	it.each( [
		[
			'Yes, this is accurate',
			[
				'Saved me time — I didn’t have to dig through the numbers',
				'Told me something I hadn’t noticed',
				'Helped me understand why the numbers changed',
			],
		],
		[
			'No, this is not accurate',
			[
				'Doesn’t match the numbers shown below',
				'Too obvious / Just restates the numbers',
				'I didn’t understand why the numbers changed',
			],
		],
	] )(
		'should open “Is this accurate?” on "%s" with that direction’s three reasons in order and the notice below them',
		async ( buttonName, reasons ) => {
			freezeFetch( conversionInsightsFeedbackEndpoint );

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

	it( 'should open the reasons, and then the thanks, below the thumbs at their right end', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: { success: true },
		} );

		const { getByRole, getByText, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		);

		expect(
			getByRole( 'menu' ).closest( '.googlesitekit-feedback-menu' )
		).toHaveClass( 'googlesitekit-feedback-menu--bottom-end' );

		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'Told me something I hadn’t noticed',
			} )
		);

		await waitFor( () =>
			expect(
				getByText( 'Thanks for the feedback!' ).closest(
					'.googlesitekit-popper-root'
				)
			).toHaveAttribute( 'x-placement', 'bottom-end' )
		);
		await waitForRegistry();
	} );

	it( 'should press the clicked thumb at the click, before the service answers', async () => {
		freezeFetch( conversionInsightsFeedbackEndpoint );

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this is not accurate' } )
		);

		expect(
			getByRole( 'button', {
				name: 'No, this is not accurate',
				pressed: true,
			} )
		).toBeInTheDocument();

		await waitForRegistry();
	} );

	it( 'should send no second vote on a second click before the service answers', async () => {
		freezeFetch( conversionInsightsFeedbackEndpoint, { repeat: 2 } );

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this is not accurate' } )
		);
		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		);

		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			1,
			conversionInsightsFeedbackEndpoint
		);
		expect( fetchMock ).toHaveFetched( conversionInsightsFeedbackEndpoint, {
			body: { data: { sentiment: 'NEGATIVE' } },
			matchPartialBody: true,
		} );
	} );

	it.each( [
		[
			'Doesn’t match the numbers shown below',
			'No, this is not accurate',
			'NEGATIVE',
			'INACCURATE_DATA',
		],
		[
			'Saved me time — I didn’t have to dig through the numbers',
			'Yes, this is accurate',
			'POSITIVE',
			'SAVED_TIME',
		],
	] )(
		'should send a second vote on "%s", with the sentiment of "%s" and the reason’s code',
		async ( reason, buttonName, sentiment, code ) => {
			fetchMock.post( conversionInsightsFeedbackEndpoint, {
				body: { success: true },
			} );

			const { getByRole, waitForRegistry } = render(
				<InsightFeedback
					goalType={ GOAL_TYPES.LEAD }
					insight={ conversionInsight }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click( getByRole( 'button', { name: buttonName } ) );
			fireEvent.click( getByRole( 'menuitem', { name: reason } ) );

			await waitFor( () =>
				expect( fetchMock ).toHaveFetchedTimes(
					2,
					conversionInsightsFeedbackEndpoint
				)
			);
			await waitForRegistry();

			expect( fetchMock ).toHaveFetched(
				conversionInsightsFeedbackEndpoint,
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

	it.each( [
		[
			'Escape',
			( menu: Element ) => fireEvent.keyDown( menu, { key: 'Escape' } ),
		],
		[ 'a click outside', () => fireEvent.mouseDown( document.body ) ],
	] )(
		'should send nothing more when the menu closes with %s',
		async ( _closing, closeMenu ) => {
			fetchMock.post( conversionInsightsFeedbackEndpoint, {
				body: { success: true },
			} );

			const { getByRole, queryByRole, waitForRegistry } = render(
				<InsightFeedback
					goalType={ GOAL_TYPES.LEAD }
					insight={ conversionInsight }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Yes, this is accurate' } )
			);
			closeMenu( getByRole( 'menu' ) );

			expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();

			await waitForRegistry();

			expect( fetchMock ).toHaveFetchedTimes(
				1,
				conversionInsightsFeedbackEndpoint
			);
		}
	);

	it( 'should keep the focus on a reason when the thumbs render again', async () => {
		freezeFetch( conversionInsightsFeedbackEndpoint );

		const { getByRole, rerender, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		);

		// The menu moves the focus to its list once it opened.
		await waitFor( () => expect( getByRole( 'menu' ) ).toHaveFocus() );

		const reason = getByRole( 'menuitem', {
			name: 'Told me something I hadn’t noticed',
		} );
		reason.focus();

		rerender(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>
		);

		// A menu that opens again moves the focus to its list in the next
		// animation frame, so this waits longer than one frame.
		await act( async () => {
			await waitForTimeouts( 50 );
		} );

		expect( reason ).toHaveFocus();

		await waitForRegistry();
	} );

	it( 'should send no reason of the other thumb to the service', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: { success: true },
		} );

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		);

		// The second click comes once the service accepted the first vote.
		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint )
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this is not accurate' } )
		);
		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'Too obvious / Just restates the numbers',
			} )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: { data: { key: 'vote_reason', value: 'too_obvious' } },
				matchPartialBody: true,
			} )
		);
		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			1,
			conversionInsightsFeedbackEndpoint
		);
	} );

	it( 'should send one reason to the service at most, as the thumbs take no click once it is picked', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: { success: true },
		} );

		const { getByRole, queryByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		);
		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'Told me something I hadn’t noticed',
			} )
		);

		// The second click comes once the service accepted the first vote.
		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint )
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		);

		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();

		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			2,
			conversionInsightsFeedbackEndpoint
		);
		expect( fetchMock ).toHaveFetched( conversionInsightsFeedbackEndpoint, {
			body: { data: { reasons: [ 'FOUND_NEW_TREND' ] } },
			matchPartialBody: true,
		} );
	} );

	it( 'should press the stored vote’s thumb, and send the GA event but no vote or reason to the service', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: { success: true },
		} );
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [
				'conversion-insight-vote-01M7Q3WVB3D4G1X62C99R321F9-down',
			] );

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect(
			getByRole( 'button', {
				name: 'No, this is not accurate',
				pressed: true,
			} )
		).toBeInTheDocument();

		fireEvent.click(
			getByRole( 'button', { name: 'No, this is not accurate' } )
		);
		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'Too obvious / Just restates the numbers',
			} )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: { data: { key: 'vote_reason', value: 'too_obvious' } },
				matchPartialBody: true,
			} )
		);
		await waitForRegistry();

		expect( fetchMock ).not.toHaveFetched(
			conversionInsightsFeedbackEndpoint
		);
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_site-goals-insight-survey',
			'vote_down',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL'
		);
	} );

	it( 'should send no second vote after a failed vote, and send it again on the next load', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: {
				code: 'internal_server_error',
				message: 'Internal server error',
				data: { status: 500 },
			},
			status: 500,
		} );

		const { getByRole, unmount, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes(
				1,
				conversionInsightsFeedbackEndpoint
			)
		);
		await waitForRegistry();
		expect( console ).toHaveErrored();

		fireEvent.click(
			getByRole( 'button', { name: 'No, this is not accurate' } )
		);
		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			1,
			conversionInsightsFeedbackEndpoint
		);

		unmount();

		const nextLoadRegistry = createTestRegistry();
		provideUserCapabilities( nextLoadRegistry );
		nextLoadRegistry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems(
				registry.select( CORE_USER ).getDismissedItems()
			);

		const nextLoad = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{
				registry: nextLoadRegistry,
				viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
			}
		);

		fireEvent.click(
			nextLoad.getByRole( 'button', {
				name: 'Yes, this is accurate',
				pressed: false,
			} )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes(
				2,
				conversionInsightsFeedbackEndpoint
			)
		);
		await nextLoad.waitForRegistry();
	} );

	it( 'should keep separate votes for two insights with different interactionIDs', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: { success: true },
		} );
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [
				'conversion-insight-vote-01M7Q3WVB3D4G1X62C99R321F9-up',
			] );

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ {
					...conversionInsight,
					interactionID: '01M7Q3WVB3D4G1X62C99R321FA',
				} }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect(
			getByRole( 'button', {
				name: 'Yes, this is accurate',
				pressed: false,
			} )
		).toBeInTheDocument();

		fireEvent.click(
			getByRole( 'button', { name: 'No, this is not accurate' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched(
				conversionInsightsFeedbackEndpoint,
				{
					body: {
						data: { interactionID: '01M7Q3WVB3D4G1X62C99R321FA' },
					},
					matchPartialBody: true,
				}
			)
		);
		await waitForRegistry();
	} );

	it.each< [ string, GoalType, string, string, string ] >( [
		[
			VIEW_CONTEXT_MAIN_DASHBOARD,
			GOAL_TYPES.LEAD,
			'Yes, this is accurate',
			'vote_up',
			'lead:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
		],
		[
			VIEW_CONTEXT_ENTITY_DASHBOARD,
			GOAL_TYPES.ECOMMERCE,
			'No, this is not accurate',
			'vote_down',
			'ecommerce:GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
		],
	] )(
		'should track a click in %s_site-goals-insight-survey, for the %s goal and "%s", as %s with the label %s',
		async ( viewContext, goalType, buttonName, action, label ) => {
			freezeFetch( conversionInsightsFeedbackEndpoint );

			const { getByRole, waitForRegistry } = render(
				<InsightFeedback
					goalType={ goalType }
					insight={ conversionInsight }
				/>,
				{ registry, viewContext }
			);

			fireEvent.click( getByRole( 'button', { name: buttonName } ) );

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				`${ viewContext }_site-goals-insight-survey`,
				action,
				label
			);

			await waitForRegistry();
		}
	);

	it( 'should track no event for a reason', async () => {
		fetchMock.post( conversionInsightsFeedbackEndpoint, {
			body: { success: true },
		} );

		const { getByRole, waitForRegistry } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		);

		mockTrackEvent.mockClear();

		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'Helped me understand why the numbers changed',
			} )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes(
				2,
				conversionInsightsFeedbackEndpoint
			)
		);
		await waitForRegistry();

		expect( mockTrackEvent ).not.toHaveBeenCalled();
	} );

	it.each< [ GoalType, string ] >( [
		[ GOAL_TYPES.LEAD, 'site_goals_insight_lead_generation' ],
		[ GOAL_TYPES.ECOMMERCE, 'site_goals_insight_online_store' ],
	] )(
		'should post the vote and the reason’s option ID to core/user/data/feedback for the %s goal in the group %s',
		async ( goalType, group ) => {
			fetchMock.post( conversionInsightsFeedbackEndpoint, {
				body: { success: true },
			} );

			const { getByRole, waitForRegistry } = render(
				<InsightFeedback
					goalType={ goalType }
					insight={ conversionInsight }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Yes, this is accurate' } )
			);
			fireEvent.click(
				getByRole( 'menuitem', {
					name: 'Saved me time — I didn’t have to dig through the numbers',
				} )
			);

			await waitFor( () =>
				expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
			);
			await waitForRegistry();

			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group,
						key: 'vote',
						value: 'up',
					},
				},
			} );
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group,
						key: 'vote_reason',
						value: 'saved_time',
					},
				},
			} );
		}
	);

	it( 'should render no thumbs on the view-only dashboard', () => {
		const { queryByRole } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY }
		);

		expect( queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );

	it.each( [ 'interactionID', 'scenario' ] )(
		'should render no thumbs for an insight without its %s',
		( field ) => {
			const { queryByRole } = render(
				<InsightFeedback
					goalType={ GOAL_TYPES.LEAD }
					insight={ { ...conversionInsight, [ field ]: null } }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			expect( queryByRole( 'button' ) ).not.toBeInTheDocument();
		}
	);

	it( 'should render no thumbs while the stored votes load', () => {
		registry = createTestRegistry();
		freezeFetch( dismissedItemsEndpoint );

		const { queryByRole } = render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ conversionInsight }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect( queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );

	it( 'should request no stored votes for an insight without its interactionID', async () => {
		registry = createTestRegistry();
		fetchMock.get( dismissedItemsEndpoint, { body: [] } );

		render(
			<InsightFeedback
				goalType={ GOAL_TYPES.LEAD }
				insight={ { ...conversionInsight, interactionID: null } }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		await waitForDefaultTimeouts();

		expect( fetchMock ).not.toHaveFetched( dismissedItemsEndpoint );
	} );
} );
