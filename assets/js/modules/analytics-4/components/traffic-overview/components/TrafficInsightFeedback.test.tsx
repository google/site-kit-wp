/**
 * TrafficInsightFeedback component tests.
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
	benchmarkingInsightFeedbackEndpoint,
	provideTrafficFeedback,
} from '@/js/modules/analytics-4/components/traffic-overview/test-utils';
import { benchmarkingInsight } from '@/js/modules/analytics-4/datastore/__factories__/benchmarking';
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
	waitForTimeouts,
} from '@tests/js/test-utils';
import TrafficInsightFeedback from './TrafficInsightFeedback';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'TrafficInsightFeedback', () => {
	let registry: WPDataRegistry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideTrafficFeedback( registry );
	} );

	afterEach( () => {
		mockTrackEvent.mockClear();
	} );

	it.each( [
		[ 'analysis', 'Yes, this was helpful', 'vote_up' ],
		[ 'analysis', 'No, this was not helpful', 'vote_down' ],
		[ 'driver', 'Yes, this was helpful', 'vote_up' ],
		[ 'driver', 'No, this was not helpful', 'vote_down' ],
	] as const )(
		'should track a vote on the %s, after "%s", as `%s` with the part as the label',
		async ( part, buttonName, action ) => {
			const { getByRole } = render(
				<TrafficInsightFeedback
					insight={ benchmarkingInsight }
					part={ part }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click( getByRole( 'button', { name: buttonName } ) );

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'mainDashboard_traffic-insights-survey',
				action,
				part
			);

			await waitFor( () =>
				expect( fetchMock ).toHaveFetchedTimes(
					1,
					benchmarkingInsightFeedbackEndpoint
				)
			);
		}
	);

	it( 'should send one `POSITIVE` vote on the part, with no reasons, nothing to the general feedback endpoint, and open no menu, after a thumbs up', async () => {
		const { getByRole, findByText, queryByRole } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );
		expect(
			await findByText( 'Thanks for the feedback!' )
		).toBeInTheDocument();
		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes(
				1,
				benchmarkingInsightFeedbackEndpoint
			)
		);
		expect( fetchMock ).toHaveFetched(
			benchmarkingInsightFeedbackEndpoint,
			{
				body: {
					data: {
						interactionID: '01JDQ5Z6W2K8M3N4P5Q6R7S8T9',
						scenario: 'ABOVE_EXPECTED.UP',
						part: 'analysis',
						sentiment: 'POSITIVE',
					},
				},
			}
		);
		expect( fetchMock ).not.toHaveFetched( feedbackEndpoint );
	} );

	it.each( [
		[
			'analysis',
			[
				'My traffic didn’t change like this',
				'Hard to understand',
				'Too obvious to be useful',
			],
		],
		[
			'driver',
			[
				'Leaves out an important traffic source or page',
				'Too obvious to be useful',
				'Too hard to understand',
			],
		],
	] as const )(
		'should send one `NEGATIVE` vote on the %s, and open the "What seems off?" menu with its reasons and the notice under them, after a thumbs down',
		async ( part, reasons ) => {
			const { getByRole, getAllByRole } = render(
				<TrafficInsightFeedback
					insight={ benchmarkingInsight }
					part={ part }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'No, this was not helpful' } )
			);

			const menu = getByRole( 'menu', { name: 'What seems off?' } );

			expect(
				getAllByRole( 'menuitem' ).map( ( item ) => item.textContent )
			).toEqual( reasons );
			expect( menu ).toHaveAccessibleDescription(
				'Your feedback, the generated insight, and associated site metrics will be sent to Google and retained for up to 60 days to help improve Site Kit features.'
			);

			await waitFor( () =>
				expect( fetchMock ).toHaveFetchedTimes(
					1,
					benchmarkingInsightFeedbackEndpoint
				)
			);
			expect( fetchMock ).toHaveFetched(
				benchmarkingInsightFeedbackEndpoint,
				{
					body: {
						data: {
							interactionID: '01JDQ5Z6W2K8M3N4P5Q6R7S8T9',
							scenario: 'ABOVE_EXPECTED.UP',
							part,
							sentiment: 'NEGATIVE',
						},
					},
				}
			);
		}
	);

	it.each( [
		[ 'analysis', 'below', 'googlesitekit-feedback-menu--bottom-end' ],
		[ 'driver', 'above', 'googlesitekit-feedback-menu--top-end' ],
	] as const )(
		'should open the "What seems off?" menu of the %s %s the thumbs',
		( part, _, placementClass ) => {
			const { getByRole } = render(
				<TrafficInsightFeedback
					insight={ benchmarkingInsight }
					part={ part }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'No, this was not helpful' } )
			);

			expect(
				getByRole( 'menu', { name: 'What seems off?' } ).closest(
					'.googlesitekit-feedback-menu'
				)
			).toHaveClass( placementClass );
		}
	);

	it.each( [
		[ 'analysis', 'My traffic didn’t change like this', 'INACCURATE_DATA' ],
		[ 'analysis', 'Hard to understand', 'HARD_TO_UNDERSTAND' ],
		[ 'analysis', 'Too obvious to be useful', 'TOO_OBVIOUS' ],
		[
			'driver',
			'Leaves out an important traffic source or page',
			'MISSING_DRIVER',
		],
		[ 'driver', 'Too obvious to be useful', 'TOO_OBVIOUS' ],
		[ 'driver', 'Too hard to understand', 'HARD_TO_UNDERSTAND' ],
	] as const )(
		'should send a second `NEGATIVE` vote on the %s with the code of the chosen reason, "%s", and nothing to the general feedback endpoint',
		async ( part, reason, code ) => {
			const { getByRole, findByText } = render(
				<TrafficInsightFeedback
					insight={ benchmarkingInsight }
					part={ part }
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'No, this was not helpful' } )
			);
			fireEvent.click( getByRole( 'menuitem', { name: reason } ) );

			expect(
				await findByText( 'Thanks for the feedback!' )
			).toBeInTheDocument();

			await waitFor( () =>
				expect( fetchMock ).toHaveFetchedTimes(
					2,
					benchmarkingInsightFeedbackEndpoint
				)
			);
			expect( fetchMock ).toHaveFetched(
				benchmarkingInsightFeedbackEndpoint,
				{
					body: {
						data: {
							interactionID: '01JDQ5Z6W2K8M3N4P5Q6R7S8T9',
							scenario: 'ABOVE_EXPECTED.UP',
							part,
							sentiment: 'NEGATIVE',
							reasons: [ code ],
						},
					},
				}
			);
			expect( fetchMock ).not.toHaveFetched( feedbackEndpoint );
		}
	);

	it( 'should keep the focus on the reason it is on when the thumbs render again with the menu open', async () => {
		const { getByRole, rerender } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		// MDC moves the focus to the menu's list a moment after the menu opens,
		// and again whenever `Menu` builds the menu anew, so each step waits
		// for that move before it goes on.
		await act( async () => {
			await waitForTimeouts( 100 );
		} );

		const reason = getByRole( 'menuitem', { name: 'Hard to understand' } );
		reason.focus();

		rerender(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>
		);
		await act( async () => {
			await waitForTimeouts( 100 );
		} );

		expect( reason ).toHaveFocus();
	} );

	it( 'should show no pressed thumb for another generation of the insight', () => {
		const { getByRole, rerender } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		rerender(
			<TrafficInsightFeedback
				insight={ {
					...benchmarkingInsight,
					interactionID: '01JDQ5Z6W2K8M3N4P5Q6R7S8TA',
				} }
				part="analysis"
			/>
		);

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'false' );
	} );

	it( 'should send nothing more when the menu closes without a reason', async () => {
		const { getByRole, queryByRole, waitForRegistry } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="driver"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);
		fireEvent.keyDown( getByRole( 'menu' ), { key: 'Escape' } );

		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
		expect(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );

		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes(
			1,
			benchmarkingInsightFeedbackEndpoint
		);
	} );

	it( 'should send one vote and one reason on the part at most, as the thumbs take no click once a reason is picked', async () => {
		const { getByRole, queryByRole, waitForRegistry } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="driver"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);
		fireEvent.click(
			getByRole( 'menuitem', { name: 'Too obvious to be useful' } )
		);

		// The next clicks come once the service accepted the first vote.
		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint )
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		await waitForRegistry();

		expect(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );
		expect( fetchMock ).not.toHaveFetched( feedbackEndpoint );
		expect( fetchMock ).toHaveFetchedTimes(
			2,
			benchmarkingInsightFeedbackEndpoint
		);
		expect( fetchMock ).toHaveFetched(
			benchmarkingInsightFeedbackEndpoint,
			{
				body: { data: { reasons: [ 'TOO_OBVIOUS' ] } },
				matchPartialBody: true,
			}
		);
	} );

	it( 'should send a vote of the other thumb while the reason menu is open, and press the other thumb', async () => {
		const { getByRole, findByText, queryByRole, waitForRegistry } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect( getByRole( 'menu' ) ).toBeInTheDocument();

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint )
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
		expect(
			await findByText( 'Thanks for the feedback!' )
		).toBeInTheDocument();

		await waitForRegistry();

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );
		expect(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		).toHaveAttribute( 'aria-pressed', 'false' );

		expect( fetchMock ).toHaveFetchedTimes(
			2,
			benchmarkingInsightFeedbackEndpoint
		);
		expect( fetchMock ).toHaveFetched(
			benchmarkingInsightFeedbackEndpoint,
			{
				body: { data: { sentiment: 'NEGATIVE' } },
				matchPartialBody: true,
			}
		);
		expect( fetchMock ).toHaveFetched(
			benchmarkingInsightFeedbackEndpoint,
			{
				body: { data: { sentiment: 'POSITIVE' } },
				matchPartialBody: true,
			}
		);
	} );

	it( 'should send no vote of the other thumb once the thank-you message shows', async () => {
		const { getByRole, findByText, queryByRole, waitForRegistry } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		await findByText( 'Thanks for the feedback!' );

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();

		await waitForRegistry();

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );
		expect( fetchMock ).toHaveFetchedTimes(
			1,
			benchmarkingInsightFeedbackEndpoint
		);
		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should keep the vote for two days once the service accepts it', async () => {
		const { getByRole } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint, {
				body: {
					data: {
						slug: 'benchmarking-insight-vote-01JDQ5Z6W2K8M3N4P5Q6R7S8T9-analysis-up',
						expiration: 2 * 24 * 60 * 60,
					},
				},
			} )
		);
	} );

	it.each( [ 'up', 'down' ] )(
		'should render no thumbs while a kept `%s` vote from an earlier load lasts',
		( direction ) => {
			registry
				.dispatch( CORE_USER )
				.receiveGetDismissedItems( [
					`benchmarking-insight-vote-01JDQ5Z6W2K8M3N4P5Q6R7S8T9-driver-${ direction }`,
				] );

			const { container } = render(
				<TrafficInsightFeedback
					insight={ benchmarkingInsight }
					part="driver"
				/>,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			expect( container ).toBeEmptyDOMElement();
		}
	);

	it( 'should keep the thumbs, with the vote’s thumb pressed, once the service accepts a vote of this load', async () => {
		const { getByRole, waitForRegistry } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint )
		);
		await waitForRegistry();

		expect(
			getByRole( 'button', {
				name: 'Yes, this was helpful',
				pressed: true,
			} )
		).toBeInTheDocument();
	} );

	it( 'should hide the thumbs once the thank-you message of a thumbs up closes', async () => {
		const { getByRole, findByRole, container, waitForRegistry } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint )
		);
		await waitForRegistry();

		fireEvent.click(
			await findByRole( 'button', { name: 'Close feedback message' } )
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'should keep the thumbs for the reason menu after a thumbs down, and hide them once the thank-you message closes', async () => {
		const { getByRole, findByRole, container, waitForRegistry } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="driver"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint )
		);
		await waitForRegistry();

		fireEvent.click(
			getByRole( 'menuitem', { name: 'Too obvious to be useful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes(
				2,
				benchmarkingInsightFeedbackEndpoint
			)
		);
		await waitForRegistry();

		expect( container ).not.toBeEmptyDOMElement();

		fireEvent.click(
			await findByRole( 'button', { name: 'Close feedback message' } )
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'should keep the votes on the analysis and the driver apart', async () => {
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [
				'benchmarking-insight-vote-01JDQ5Z6W2K8M3N4P5Q6R7S8T9-analysis-up',
			] );

		const { getByRole, waitForRegistry } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="driver"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect(
			getByRole( 'button', {
				name: 'Yes, this was helpful',
				pressed: false,
			} )
		).toBeInTheDocument();

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched(
				benchmarkingInsightFeedbackEndpoint,
				{
					body: { data: { part: 'driver', sentiment: 'POSITIVE' } },
					matchPartialBody: true,
				}
			)
		);
		await waitForRegistry();
	} );

	it( 'should render no thumbs while the kept votes load', () => {
		const loadingRegistry = createTestRegistry();
		provideUserCapabilities( loadingRegistry );
		freezeFetch( dismissedItemsEndpoint );

		const { container } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{
				registry: loadingRegistry,
				viewContext: VIEW_CONTEXT_MAIN_DASHBOARD,
			}
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'should render no thumbs on the view-only dashboard', () => {
		const { container } = render(
			<TrafficInsightFeedback
				insight={ benchmarkingInsight }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it.each( [
		[ 'an `interactionID`', { interactionID: null } ],
		[ 'a `scenario`', { scenario: null } ],
	] )( 'should render no thumbs for an insight without %s', ( _, field ) => {
		const { container } = render(
			<TrafficInsightFeedback
				insight={ { ...benchmarkingInsight, ...field } }
				part="analysis"
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		expect( container ).toBeEmptyDOMElement();
	} );
} );
