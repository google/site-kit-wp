/**
 * KeyFactorCardFeedback component tests.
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
import { VIEW_CONTEXT_MAIN_DASHBOARD } from '@/js/googlesitekit/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { BenchmarkingKeyFactorKind } from '@/js/modules/analytics-4/utils/benchmarking/types';
import * as tracking from '@/js/util/tracking';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideUserCapabilities,
	render,
	waitFor,
} from '@tests/js/test-utils';
import KeyFactorCardFeedback from './KeyFactorCardFeedback';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'KeyFactorCardFeedback', () => {
	let registry: WPDataRegistry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideUserCapabilities( registry );

		fetchMock.post( feedbackEndpoint, {
			status: 200,
			body: { success: true },
		} );
	} );

	afterEach( () => {
		mockTrackEvent.mockClear();
	} );

	it( 'should send one `vote` of `up`, track `vote_up` with the card’s kind, and show thumbs up as pressed with "Thanks for the feedback!" under the thumbs and no menu, after a thumbs up', async () => {
		const { getByRole, findByText, queryByRole } = render(
			<KeyFactorCardFeedback kind="CHANNEL" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );
		expect(
			( await findByText( 'Thanks for the feedback!' ) ).closest(
				'.googlesitekit-popper-root'
			)
		).toHaveAttribute( 'x-placement', 'bottom-end' );
		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_typical-traffic-survey',
			'vote_up',
			'CHANNEL'
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint )
		);
		expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
			body: {
				data: {
					namespace: 'typical_traffic',
					group: 'key_factor_card_channel',
					key: 'vote',
					value: 'up',
				},
			},
		} );
	} );

	it( 'should send one `vote` of `down`, track `vote_down`, and show thumbs down as pressed with the `auto-end` "What seems off?" menu of three reasons, after a thumbs down', async () => {
		const { getByRole, getAllByRole } = render(
			<KeyFactorCardFeedback kind="CHANNEL" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );
		expect(
			getByRole( 'menu', { name: 'What seems off?' } ).closest(
				'.googlesitekit-feedback-menu'
			)
		).toHaveClass( 'googlesitekit-feedback-menu--auto-end' );
		expect(
			getAllByRole( 'menuitem' ).map( ( item ) => item.textContent )
		).toEqual( [
			'This didn’t really drive my recent traffic change',
			'An important page or traffic source is missing',
			'The numbers or percentages are confusing',
		] );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_typical-traffic-survey',
			'vote_down',
			'CHANNEL'
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint )
		);
		expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
			body: {
				data: {
					namespace: 'typical_traffic',
					group: 'key_factor_card_channel',
					key: 'vote',
					value: 'down',
				},
			},
		} );
	} );

	it.each( [
		[ 'not_a_driver', 'This didn’t really drive my recent traffic change' ],
		[
			'missing_page_or_source',
			'An important page or traffic source is missing',
		],
		[ 'confusing_numbers', 'The numbers or percentages are confusing' ],
	] )(
		'should close the menu, show "Thanks for the feedback!", and send a `vote_reason` of `%s` when "%s" is chosen',
		async ( value, label ) => {
			const { getByRole, findByText, queryByRole } = render(
				<KeyFactorCardFeedback kind="CHANNEL" />,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'No, this was not helpful' } )
			);
			fireEvent.click( getByRole( 'menuitem', { name: label } ) );

			expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
			expect(
				await findByText( 'Thanks for the feedback!' )
			).toBeInTheDocument();

			await waitFor( () =>
				expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
			);
			expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
				body: {
					data: {
						namespace: 'typical_traffic',
						group: 'key_factor_card_channel',
						key: 'vote_reason',
						value,
					},
				},
			} );
		}
	);

	it( 'should close the menu with Escape, send nothing more, and keep thumbs down pressed with the focus on it', async () => {
		const { getByRole, queryByRole, waitForRegistry } = render(
			<KeyFactorCardFeedback kind="CHANNEL" />,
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
		expect(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		).toHaveFocus();

		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint );
	} );

	it( 'should close the menu with a click outside it, send nothing more, and keep thumbs down pressed', async () => {
		const { getByRole, queryByRole, waitForRegistry } = render(
			<KeyFactorCardFeedback kind="CHANNEL" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);
		fireEvent.mouseDown( document.body );

		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
		expect(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );

		await waitForRegistry();

		expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint );
	} );

	it.each< [ BenchmarkingKeyFactorKind, string ] >( [
		[ 'CHANNEL', 'key_factor_card_channel' ],
		[ 'CHANNEL_GROUP', 'key_factor_card_channel_group' ],
		[ 'CONTENT', 'key_factor_card_content' ],
		[ 'REFERRING_SITE', 'key_factor_card_referring_site' ],
		[ 'CAMPAIGN', 'key_factor_card_campaign' ],
	] )(
		'should send the vote on a `%s` card with the `%s` group',
		async ( kind, group ) => {
			const { getByRole } = render(
				<KeyFactorCardFeedback kind={ kind } />,
				{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Yes, this was helpful' } )
			);

			await waitFor( () =>
				expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
					body: {
						data: {
							namespace: 'typical_traffic',
							group,
							key: 'vote',
							value: 'up',
						},
					},
				} )
			);
		}
	);

	it( 'should hide the thumbs once the thank-you message of a thumbs up closes', async () => {
		const { getByRole, findByRole, container } = render(
			<KeyFactorCardFeedback kind="CHANNEL" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		fireEvent.click(
			await findByRole( 'button', { name: 'Close feedback message' } )
		);

		expect( container ).toBeEmptyDOMElement();

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint )
		);
	} );

	it( 'should keep the thumbs for the reason menu after a thumbs down, and hide them once the thank-you message closes', async () => {
		const { getByRole, findByRole, container } = render(
			<KeyFactorCardFeedback kind="CHANNEL" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);
		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'The numbers or percentages are confusing',
			} )
		);

		expect( container ).not.toBeEmptyDOMElement();

		fireEvent.click(
			await findByRole( 'button', { name: 'Close feedback message' } )
		);

		expect( container ).toBeEmptyDOMElement();

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
		);
	} );

	it( 'should show the thumbs again, with no thumb pressed, once the selected date range changes after they hid', async () => {
		const { getByRole, findByRole, container } = render(
			<KeyFactorCardFeedback kind="CHANNEL" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);
		fireEvent.click(
			await findByRole( 'button', { name: 'Close feedback message' } )
		);

		expect( container ).toBeEmptyDOMElement();

		act( () => {
			registry.dispatch( CORE_USER ).setDateRange( 'last-14-days' );
		} );

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'false' );

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint )
		);
	} );

	it( 'should show no thumb as pressed once the selected date range changes, and send a new vote after that', async () => {
		const { getByRole } = render(
			<KeyFactorCardFeedback kind="CHANNEL" />,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );

		act( () => {
			registry.dispatch( CORE_USER ).setDateRange( 'last-14-days' );
		} );

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'false' );

		fireEvent.click(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		);

		expect(
			getByRole( 'button', { name: 'Yes, this was helpful' } )
		).toHaveAttribute( 'aria-pressed', 'true' );

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
		);
	} );
} );
