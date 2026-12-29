/**
 * ThumbsFeedback component tests.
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
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	render,
	waitFor,
	waitForTimeouts,
} from '../../../../tests/js/test-utils';
import { VoteDirection } from './constants';
import ThumbsFeedback from './ThumbsFeedback';

function mockSendFeedback() {
	fetchMock.post( feedbackEndpoint, {
		status: 200,
		body: { success: true },
	} );
}

describe( 'ThumbsFeedback', () => {
	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideSiteInfo( registry );
		provideUserAuthentication( registry );
		provideUserCapabilities( registry );
		registry.dispatch( CORE_USER ).receiveGetSurveyTimeouts( [] );
	} );

	it( 'renders the up and down buttons with accessible labels', () => {
		const { getByRole } = render(
			<ThumbsFeedback
				feedbackNamespace="analytics"
				feedbackGroup="site_goals_widget_online_store"
			/>,
			{ registry }
		);

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toBeInTheDocument();
		expect(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		).toBeInTheDocument();
	} );

	it( 'should name each thumb by the label passed for it', () => {
		const { getByRole } = render(
			<ThumbsFeedback
				upvoteAriaLabel="Yes, this is accurate"
				downvoteAriaLabel="No, this is not accurate"
			/>,
			{ registry }
		);

		expect(
			getByRole( 'button', { name: 'Yes, this is accurate' } )
		).toHaveClass( 'googlesitekit-thumbs-feedback__button--up' );
		expect(
			getByRole( 'button', { name: 'No, this is not accurate' } )
		).toHaveClass( 'googlesitekit-thumbs-feedback__button--down' );
	} );

	it.each( [ 'Yes, this is accurate', 'No, this is not accurate' ] )(
		'should show no tooltip when the pointer is over "%s"',
		async ( name ) => {
			const { getByRole, queryByRole } = render(
				<ThumbsFeedback
					upvoteAriaLabel="Yes, this is accurate"
					downvoteAriaLabel="No, this is not accurate"
				/>,
				{ registry }
			);

			fireEvent.mouseOver( getByRole( 'button', { name } ) );

			// A `Button` opens its tooltip 100ms after the pointer reaches it.
			await act( async () => {
				await waitForTimeouts( 150 );
			} );

			expect( queryByRole( 'tooltip' ) ).not.toBeInTheDocument();
		}
	);

	it( 'dispatches sendFeedback with the up payload on thumbs-up click', async () => {
		mockSendFeedback();

		const { getByRole } = render(
			<ThumbsFeedback
				feedbackNamespace="analytics"
				feedbackGroup="site_goals_widget_online_store"
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_widget_online_store',
						key: 'vote',
						value: 'up',
					},
				},
			} )
		);
	} );

	it( 'dispatches sendFeedback with the down payload on thumbs-down click', async () => {
		mockSendFeedback();

		const { getByRole } = render(
			<ThumbsFeedback
				feedbackNamespace="analytics"
				feedbackGroup="site_goals_widget_lead_generation"
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_widget_lead_generation',
						key: 'vote',
						value: 'down',
					},
				},
			} )
		);
	} );

	it( 'should send a vote, and run `onVote`, only when its direction differs from the last vote', async () => {
		mockSendFeedback();

		const onVote = jest.fn();

		const { getByRole, waitForRegistry } = render(
			<ThumbsFeedback
				feedbackNamespace="feature_hub"
				feedbackGroup="repeat_vote"
				onVote={ onVote }
				feedbackOptions={ {
					up: [ { id: 'up-reason', label: 'Up reason' } ],
					down: [ { id: 'down-reason', label: 'Down reason' } ],
				} }
			/>,
			{ registry }
		);

		const upButton = getByRole( 'button', {
			name: 'Yes, this was helpful',
		} );
		const downButton = getByRole( 'button', {
			name: 'No, this was not helpful',
		} );

		function closeMenu() {
			fireEvent.keyDown( getByRole( 'menu' ), { key: 'Escape' } );
		}

		fireEvent.click( upButton );
		closeMenu();
		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint )
		);

		// The same thumb again opens the menu again, but is no new vote.
		fireEvent.click( upButton );
		expect( getByRole( 'menu' ) ).toBeInTheDocument();
		closeMenu();
		await waitForRegistry();
		expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint );
		expect( onVote ).toHaveBeenCalledTimes( 1 );

		fireEvent.click( downButton );
		closeMenu();
		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
		);
		expect( fetchMock ).toHaveLastFetched( feedbackEndpoint, {
			body: {
				data: {
					namespace: 'feature_hub',
					group: 'repeat_vote',
					key: 'vote',
					value: 'down',
				},
			},
		} );

		fireEvent.click( upButton );
		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 3, feedbackEndpoint )
		);

		expect( onVote ).toHaveBeenCalledTimes( 3 );
		expect( onVote ).toHaveBeenNthCalledWith( 1, 'up' );
		expect( onVote ).toHaveBeenNthCalledWith( 2, 'down' );
		expect( onVote ).toHaveBeenNthCalledWith( 3, 'up' );
	} );

	it( 'should send no vote or reason to the feedback endpoint without a namespace and a group, and still pass them to its callbacks', async () => {
		const onVote = jest.fn();
		const onSelectFeedback = jest.fn();

		const { getByRole, findByText } = render(
			<ThumbsFeedback
				feedbackOptions={ {
					down: [
						{
							id: 'with-value',
							label: 'With value',
							value: 'a_reason',
						},
					],
				} }
				onVote={ onVote }
				onSelectFeedback={ onSelectFeedback }
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);
		fireEvent.click( getByRole( 'menuitem', { name: 'With value' } ) );

		expect(
			await findByText( 'Thanks for the feedback!' )
		).toBeInTheDocument();

		expect( onVote ).toHaveBeenCalledWith( 'down' );
		expect( onSelectFeedback ).toHaveBeenCalledWith( 'a_reason', 'down' );
		expect( fetchMock ).not.toHaveFetched( feedbackEndpoint );
	} );

	it( 'marks the clicked thumb as active via aria-pressed', async () => {
		mockSendFeedback();

		const { getByRole } = render(
			<ThumbsFeedback
				feedbackNamespace="feature_hub"
				feedbackGroup="active_vote"
				feedbackOptions={ {
					up: [ { id: 'up-reason', label: 'Up reason' } ],
				} }
			/>,
			{ registry }
		);

		const upButton = getByRole( 'button', {
			name: 'Yes, this was helpful',
		} );
		const downButton = getByRole( 'button', {
			name: 'No, this was not helpful',
		} );

		expect( upButton ).toHaveAttribute( 'aria-pressed', 'false' );
		expect( downButton ).toHaveAttribute( 'aria-pressed', 'false' );

		fireEvent.click( upButton );

		expect( upButton ).toHaveAttribute( 'aria-pressed', 'true' );
		expect( downButton ).toHaveAttribute( 'aria-pressed', 'false' );

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint )
		);

		fireEvent.click( downButton );

		expect( upButton ).toHaveAttribute( 'aria-pressed', 'false' );
		expect( downButton ).toHaveAttribute( 'aria-pressed', 'true' );

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
		);
	} );

	it( 'shows the thank-you message on thumbs-up click', async () => {
		mockSendFeedback();

		const { getByRole, findByText } = render(
			<ThumbsFeedback
				feedbackNamespace="feature_hub"
				feedbackGroup="ack_up"
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		const ack = await findByText( 'Thanks for the feedback!' );
		expect( ack ).toBeInTheDocument();
	} );

	it( 'should show the thank-you message and close button on vote without options', async () => {
		mockSendFeedback();

		const { getByRole, findByText } = render(
			<ThumbsFeedback
				feedbackNamespace="feature_hub"
				feedbackGroup="ack_down"
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect(
			await findByText( 'Thanks for the feedback!' )
		).toBeInTheDocument();

		expect(
			getByRole( 'button', { name: 'Close feedback message' } )
		).toBeInTheDocument();
	} );

	it( 'should intercept Escape inside the thumb controls only while the Popper is open', () => {
		jest.spyOn(
			registry.dispatch( CORE_USER ),
			'sendFeedback'
		).mockResolvedValue( {} );

		const { getByRole, queryByRole } = render(
			<ThumbsFeedback
				feedbackNamespace="feature_hub"
				feedbackGroup="escape"
			/>,
			{ registry }
		);

		const thumb = getByRole( 'button', { name: 'Yes, this was helpful' } );

		const onWindowKeyDown = jest.fn();

		global.window.addEventListener( 'keydown', onWindowKeyDown );

		fireEvent.click( thumb );

		expect( getByRole( 'status' ) ).toBeInTheDocument();

		fireEvent.keyDown( thumb, { key: 'Tab' } );

		expect( getByRole( 'status' ) ).toBeInTheDocument();
		expect( onWindowKeyDown ).toHaveBeenCalledTimes( 1 );

		onWindowKeyDown.mockClear();

		fireEvent.keyDown( thumb, { key: 'Escape' } );

		expect( queryByRole( 'status' ) ).not.toBeInTheDocument();
		expect( onWindowKeyDown ).not.toHaveBeenCalled();

		fireEvent.keyDown( thumb, { key: 'Escape' } );

		expect( onWindowKeyDown ).toHaveBeenCalledTimes( 1 );

		global.window.removeEventListener( 'keydown', onWindowKeyDown );
	} );

	it.each< VoteDirection >( [ 'up', 'down' ] )(
		'should select the controlled %s vote without showing feedback',
		( voteDirection ) => {
			const { getByRole, queryByText } = render(
				<ThumbsFeedback
					feedbackNamespace="feature_hub"
					feedbackGroup="initial"
					voteDirection={ voteDirection }
				/>,
				{ registry }
			);
			expect(
				getByRole( 'button', {
					name:
						voteDirection === 'up'
							? 'Yes, this was helpful'
							: 'No, this was not helpful',
				} )
			).toHaveAttribute( 'aria-pressed', 'true' );

			expect(
				queryByText( 'Thanks for the feedback!' )
			).not.toBeInTheDocument();

			expect( fetchMock ).not.toHaveFetched();
		}
	);

	it( 'should reflect changes to the controlled vote, including clearing it', () => {
		const { getByRole, rerender } = render(
			<ThumbsFeedback
				feedbackNamespace="feature_hub"
				feedbackGroup="controlled"
				voteDirection={ null }
			/>,
			{ registry }
		);

		const upButton = getByRole( 'button', {
			name: 'Yes, this was helpful',
		} );

		const downButton = getByRole( 'button', {
			name: 'No, this was not helpful',
		} );

		for ( const direction of [ 'up', 'down', null ] as const ) {
			rerender(
				<ThumbsFeedback
					feedbackNamespace="feature_hub"
					feedbackGroup="controlled"
					voteDirection={ direction }
				/>
			);

			expect( upButton ).toHaveAttribute(
				'aria-pressed',
				String( direction === 'up' )
			);

			expect( downButton ).toHaveAttribute(
				'aria-pressed',
				String( direction === 'down' )
			);
		}
	} );

	it( 'should request a controlled vote change and open its feedback without changing the selection', async () => {
		mockSendFeedback();

		const onVote = jest.fn();

		const { getByRole, waitForRegistry } = render(
			<ThumbsFeedback
				feedbackNamespace="feature_hub"
				feedbackGroup="controlled"
				voteDirection={ null }
				onVote={ onVote }
				feedbackOptions={ {
					down: [
						{ id: 'reason', label: 'A reason', value: 'reason' },
					],
				} }
			/>,
			{ registry }
		);

		const downButton = getByRole( 'button', {
			name: 'No, this was not helpful',
		} );

		fireEvent.click( downButton );

		expect( onVote ).toHaveBeenCalledWith( 'down' );
		expect( downButton ).toHaveAttribute( 'aria-pressed', 'false' );
		expect( downButton ).toHaveAttribute( 'aria-expanded', 'true' );

		expect(
			getByRole( 'menuitem', { name: 'A reason' } )
		).toBeInTheDocument();

		await waitForRegistry();
	} );

	it.each< VoteDirection >( [ 'up', 'down' ] )(
		'should request feedback on %s and show confirmation only after selection',
		async ( direction ) => {
			mockSendFeedback();

			const onSelectFeedback = jest.fn();

			const { getByRole, queryByRole, queryByText, findByText } = render(
				<ThumbsFeedback
					feedbackNamespace="feature_hub"
					feedbackGroup="feedback"
					feedbackOptions={ {
						[ direction ]: [
							{
								id: 'reason',
								label: 'A reason',
								value: 'feedback-value',
							},
						],
					} }
					onSelectFeedback={ onSelectFeedback }
				/>,
				{ registry }
			);

			const button = getByRole( 'button', {
				name:
					direction === 'up'
						? 'Yes, this was helpful'
						: 'No, this was not helpful',
			} );

			fireEvent.click( button );

			expect( button ).toHaveAttribute( 'aria-expanded', 'true' );
			expect( button ).toHaveAttribute(
				'aria-controls',
				getByRole( 'menu' ).id
			);

			expect(
				queryByText( 'Thanks for the feedback!' )
			).not.toBeInTheDocument();

			fireEvent.click( getByRole( 'menuitem', { name: 'A reason' } ) );

			expect(
				await findByText( 'Thanks for the feedback!' )
			).toBeInTheDocument();

			expect( onSelectFeedback ).toHaveBeenCalledWith(
				'feedback-value',
				direction
			);
			expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
			expect( button ).toHaveAttribute( 'aria-expanded', 'false' );
		}
	);

	it( 'should label the feedback menu with the `feedbackMenuHeading`', () => {
		mockSendFeedback();

		const { getByRole } = render(
			<ThumbsFeedback
				feedbackNamespace="analytics"
				feedbackGroup="site_goals_widget_online_store"
				feedbackOptions={ {
					down: [ { id: 'a-reason', label: 'A reason' } ],
				} }
				feedbackMenuHeading="What seems off?"
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect(
			getByRole( 'menu', { name: 'What seems off?' } )
		).toBeInTheDocument();
	} );

	it( 'should close the open feedback menu without another vote when its thumb is clicked again, and open it again on the next click without another vote', async () => {
		mockSendFeedback();

		const { getByRole, queryByRole, waitForRegistry } = render(
			<ThumbsFeedback
				feedbackNamespace="analytics"
				feedbackGroup="site_goals_widget_online_store"
				feedbackOptions={ {
					down: [ { id: 'a-reason', label: 'A reason' } ],
				} }
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);
		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
		expect(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		).toHaveAttribute( 'aria-expanded', 'false' );

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint )
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect( getByRole( 'menu' ) ).toBeInTheDocument();

		await waitForRegistry();
		expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint );
	} );

	it( 'should open the menu of the other thumb, with its own reasons, when that thumb is clicked while a menu is open', async () => {
		mockSendFeedback();

		const { getByRole, queryByRole } = render(
			<ThumbsFeedback
				feedbackNamespace="analytics"
				feedbackGroup="site_goals_widget_online_store"
				feedbackOptions={ {
					up: [ { id: 'up-reason', label: 'Up reason' } ],
					down: [ { id: 'down-reason', label: 'Down reason' } ],
				} }
			/>,
			{ registry }
		);

		const upButton = getByRole( 'button', {
			name: 'Yes, this was helpful',
		} );
		const downButton = getByRole( 'button', {
			name: 'No, this was not helpful',
		} );

		// MDC shows the menu by adding this class, a frame after React renders
		// the menu.
		async function waitForOpenMenu() {
			await waitFor( () =>
				expect(
					getByRole( 'menu' ).closest(
						'.googlesitekit-feedback-menu'
					)
				).toHaveClass( 'mdc-menu-surface--open' )
			);
		}

		fireEvent.click( upButton );
		await waitForOpenMenu();

		expect( upButton ).toHaveAttribute( 'aria-expanded', 'true' );
		expect( downButton ).toHaveAttribute( 'aria-expanded', 'false' );

		fireEvent.click( downButton );

		// Wait for MDC to close the first menu, which also takes a frame.
		await act( async () => {
			await waitForTimeouts( 50 );
		} );
		await waitForOpenMenu();

		expect(
			getByRole( 'menuitem', { name: 'Down reason' } )
		).toBeInTheDocument();
		expect(
			queryByRole( 'menuitem', { name: 'Up reason' } )
		).not.toBeInTheDocument();
		expect( upButton ).toHaveAttribute( 'aria-expanded', 'false' );
		expect( downButton ).toHaveAttribute( 'aria-expanded', 'true' );

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
		);
		expect( fetchMock ).toHaveLastFetched( feedbackEndpoint, {
			body: {
				data: {
					namespace: 'analytics',
					group: 'site_goals_widget_online_store',
					key: 'vote',
					value: 'down',
				},
			},
		} );
	} );

	describe( 'feedback reasons', () => {
		function renderAndDownvote() {
			const renderResult = render(
				<ThumbsFeedback
					feedbackNamespace="analytics"
					feedbackGroup="site_goals_widget_online_store"
					feedbackOptions={ {
						down: [
							{
								id: 'with-value',
								label: 'With value',
								value: 'a_reason',
							},
							{ id: 'without-value', label: 'Without value' },
						],
					} }
				/>,
				{ registry }
			);

			fireEvent.click(
				renderResult.getByRole( 'button', {
					name: 'No, this was not helpful',
				} )
			);

			return renderResult;
		}

		it( 'should send the chosen reason as a vote_reason with the component’s namespace and group', async () => {
			mockSendFeedback();

			const { getByRole } = renderAndDownvote();

			fireEvent.click( getByRole( 'menuitem', { name: 'With value' } ) );

			await waitFor( () =>
				expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
			);

			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_widget_online_store',
						key: 'vote_reason',
						value: 'a_reason',
					},
				},
			} );
		} );

		it( 'should send nothing for an option without a value', async () => {
			mockSendFeedback();

			const { getByRole, findByText } = renderAndDownvote();

			fireEvent.click(
				getByRole( 'menuitem', { name: 'Without value' } )
			);

			expect(
				await findByText( 'Thanks for the feedback!' )
			).toBeInTheDocument();

			// Only the vote itself is sent.
			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint );
		} );

		it( 'should send no reason when the menu is closed with Escape', async () => {
			mockSendFeedback();

			const { getByRole, queryByRole, waitForRegistry } =
				renderAndDownvote();

			fireEvent.keyDown( getByRole( 'menu' ), { key: 'Escape' } );

			expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();

			await waitForRegistry();

			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint );
		} );

		it( 'should send no reason when the menu is closed by clicking outside', async () => {
			mockSendFeedback();

			const { getByRole, queryByRole, waitForRegistry } =
				renderAndDownvote();

			expect( getByRole( 'menu' ) ).toBeInTheDocument();

			fireEvent.mouseDown( document.body );

			expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();

			await waitForRegistry();

			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint );
		} );

		it( 'should open the menu again without another vote when the same thumb is clicked after the menu is closed without a reason, and send the reason picked then', async () => {
			mockSendFeedback();

			const { getByRole, queryByRole, waitForRegistry } =
				renderAndDownvote();

			fireEvent.keyDown( getByRole( 'menu' ), { key: 'Escape' } );

			expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();

			fireEvent.click(
				getByRole( 'button', { name: 'No, this was not helpful' } )
			);

			expect( getByRole( 'menu' ) ).toBeInTheDocument();

			await waitForRegistry();

			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint );

			fireEvent.click( getByRole( 'menuitem', { name: 'With value' } ) );

			await waitFor( () =>
				expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
			);

			expect( fetchMock ).toHaveLastFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'analytics',
						group: 'site_goals_widget_online_store',
						key: 'vote_reason',
						value: 'a_reason',
					},
				},
			} );
		} );
	} );

	it( 'should confirm immediately for an empty feedback option list', async () => {
		mockSendFeedback();
		const { getByRole, findByText } = render(
			<ThumbsFeedback
				feedbackNamespace="feature_hub"
				feedbackGroup="empty"
				feedbackOptions={ { down: [] } }
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect(
			await findByText( 'Thanks for the feedback!' )
		).toBeInTheDocument();
	} );

	it.each( [
		[ 'a vote without options', 'Yes, this was helpful', undefined ],
		[ 'a reason', 'No, this was not helpful', 'Down reason' ],
	] )(
		'should disable the thumbs once the thank-you message shows after %s, also after it closes',
		async ( _, buttonName, reason ) => {
			mockSendFeedback();

			const onVote = jest.fn();

			const {
				getByRole,
				findByRole,
				queryByRole,
				queryByText,
				findByText,
				waitForRegistry,
			} = render(
				<ThumbsFeedback
					feedbackNamespace="feature_hub"
					feedbackGroup="complete_vote"
					onVote={ onVote }
					feedbackOptions={ {
						down: [ { id: 'down-reason', label: 'Down reason' } ],
					} }
				/>,
				{ registry }
			);

			const upButton = getByRole( 'button', {
				name: 'Yes, this was helpful',
			} );
			const downButton = getByRole( 'button', {
				name: 'No, this was not helpful',
			} );

			expect( upButton ).toHaveAttribute( 'aria-disabled', 'false' );
			expect( downButton ).toHaveAttribute( 'aria-disabled', 'false' );

			const votedButton = getByRole( 'button', { name: buttonName } );

			fireEvent.click( votedButton );

			if ( reason ) {
				fireEvent.click( getByRole( 'menuitem', { name: reason } ) );
			}

			await findByText( 'Thanks for the feedback!' );

			expect( upButton ).toHaveAttribute( 'aria-disabled', 'true' );
			expect( downButton ).toHaveAttribute( 'aria-disabled', 'true' );

			await waitForRegistry();

			const fetchCount = fetchMock.calls( feedbackEndpoint ).length;

			// Neither thumb takes a click while the message shows.
			fireEvent.click( upButton );
			fireEvent.click( downButton );

			expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
			expect( votedButton ).toHaveAttribute( 'aria-pressed', 'true' );

			fireEvent.click(
				await findByRole( 'button', {
					name: 'Close feedback message',
				} )
			);

			await waitFor( () =>
				expect(
					queryByText( 'Thanks for the feedback!' )
				).not.toBeInTheDocument()
			);

			// Nor once it closes.
			fireEvent.click( upButton );
			fireEvent.click( downButton );

			expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
			expect(
				queryByText( 'Thanks for the feedback!' )
			).not.toBeInTheDocument();
			expect( upButton ).toHaveAttribute( 'aria-disabled', 'true' );
			expect( downButton ).toHaveAttribute( 'aria-disabled', 'true' );

			await waitForRegistry();

			expect( fetchMock ).toHaveFetchedTimes(
				fetchCount,
				feedbackEndpoint
			);
			expect( onVote ).toHaveBeenCalledTimes( 1 );
		}
	);

	it( 'should call `onFeedbackMessageClose` when the thank-you message is closed with its button', async () => {
		const onFeedbackMessageClose = jest.fn();

		const { getByRole, findByRole } = render(
			<ThumbsFeedback
				onFeedbackMessageClose={ onFeedbackMessageClose }
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		expect( onFeedbackMessageClose ).not.toHaveBeenCalled();

		fireEvent.click(
			await findByRole( 'button', { name: 'Close feedback message' } )
		);

		expect( onFeedbackMessageClose ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should call `onFeedbackMessageClose` when the thank-you message closes on its own', () => {
		jest.useFakeTimers();

		try {
			const onFeedbackMessageClose = jest.fn();

			const { getByRole, queryByText } = render(
				<ThumbsFeedback
					onFeedbackMessageClose={ onFeedbackMessageClose }
				/>,
				{ registry }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Yes, this was helpful' } )
			);

			expect(
				queryByText( 'Thanks for the feedback!' )
			).toBeInTheDocument();
			expect( onFeedbackMessageClose ).not.toHaveBeenCalled();

			act( () => {
				jest.advanceTimersByTime( 4000 );
			} );

			expect( onFeedbackMessageClose ).toHaveBeenCalledTimes( 1 );
			expect(
				queryByText( 'Thanks for the feedback!' )
			).not.toBeInTheDocument();
		} finally {
			jest.useRealTimers();
		}
	} );

	it( 'calls the optional onVote callback with the clicked direction', () => {
		mockSendFeedback();
		const onVote = jest.fn();

		const { getByRole } = render(
			<ThumbsFeedback
				feedbackNamespace="feature_hub"
				feedbackGroup="callback_vote"
				onVote={ onVote }
				feedbackOptions={ {
					up: [ { id: 'up-reason', label: 'Up reason' } ],
				} }
			/>,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);
		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect( onVote ).toHaveBeenNthCalledWith( 1, 'up' );
		expect( onVote ).toHaveBeenNthCalledWith( 2, 'down' );
	} );
} );
