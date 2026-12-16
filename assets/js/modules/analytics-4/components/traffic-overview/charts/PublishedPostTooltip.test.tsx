/**
 * Traffic Overview chart's published post tooltip tests.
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
import { createRef } from 'react';

/**
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import { act, fireEvent, render } from '@tests/js/test-utils';
import { createTestRegistry, provideSiteInfo } from '@tests/js/utils';
import PublishedPostTooltip, {
	PUBLISHED_POST_TOOLTIP_HIDE_DELAY,
	PublishedPostTooltipGroup,
	PublishedPostTooltipHandle,
	PublishedPostTooltipProps,
} from './PublishedPostTooltip';

describe( 'PublishedPostTooltip', () => {
	let registry: Registry;

	const group: PublishedPostTooltipGroup = {
		posts: [
			{
				date: '2025-01-15',
				title: 'Ice cream is good for your health',
				url: 'http://example.com/ice-cream/',
			},
		],
		postCount: 1,
		startDate: '2025-01-15',
		x: 120,
		y: 80,
	};

	let chartWidthSpy: jest.SpyInstance;
	let tooltipWidthSpy: jest.SpyInstance;

	beforeEach( () => {
		registry = createTestRegistry();
		provideSiteInfo( registry );

		// JSDOM has no layout, so every element is 0px wide. Make the chart
		// 600px wide and the tooltip 200px wide, so the tooltip fits in the
		// chart over the group's dot and doesn't move sideways.
		chartWidthSpy = jest
			.spyOn( Element.prototype, 'clientWidth', 'get' )
			.mockReturnValue( 600 );
		tooltipWidthSpy = jest
			.spyOn( HTMLElement.prototype, 'offsetWidth', 'get' )
			.mockReturnValue( 200 );
	} );

	afterEach( () => {
		jest.useRealTimers();
		chartWidthSpy.mockRestore();
		tooltipWidthSpy.mockRestore();
	} );

	/**
	 * Renders the tooltip, closed, and returns its handle.
	 *
	 * @since 1.194.0
	 * @since n.e.x.t Accepts the tooltip's props.
	 *
	 * @param {Object} [props] The tooltip's props.
	 * @return {Object} The render result, and the tooltip's handle.
	 */
	function renderTooltip( props: PublishedPostTooltipProps = {} ) {
		const ref = createRef< PublishedPostTooltipHandle >();
		const result = render(
			<PublishedPostTooltip ref={ ref } { ...props } />,
			{ registry }
		);

		return { ...result, tooltip: ref };
	}

	/**
	 * Finds the open tooltip.
	 *
	 * @since 1.194.0
	 *
	 * @param {Element} container The element the tooltip rendered into.
	 * @return {Element|null} The tooltip, or `null` when it's closed.
	 */
	function getTooltip( container: Element ): Element | null {
		return container.querySelector(
			'.googlesitekit-traffic-overview__post-tooltip'
		);
	}

	it( 'should render nothing until a group is shown', () => {
		const { container } = renderTooltip();

		expect( getTooltip( container ) ).toBeNull();
	} );

	it( "should count the group's posts, and show the day the post was published on and its title, linked to the Site Kit dashboard for it", () => {
		const { getByText, getByRole, queryByText, tooltip } = renderTooltip();

		act( () => tooltip.current?.show( group ) );

		expect( getByText( '1 post' ) ).toBeInTheDocument();
		expect( getByText( 'Jan 15' ) ).toBeInTheDocument();
		expect(
			getByRole( 'link', { name: 'Ice cream is good for your health' } )
		).toHaveAttribute(
			'href',
			'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&permaLink=http%3A%2F%2Fexample.com%2Fice-cream%2F'
		);
		expect( queryByText( /more$/ ) ).not.toBeInTheDocument();
	} );

	it( 'should put the tip of the caret on the edge of the dot of a group with one post', () => {
		const { container, tooltip } = renderTooltip();

		act( () => tooltip.current?.show( group ) );

		// The dot's radius and its white edge make 11px.
		expect( getTooltip( container ) ).toHaveStyle( {
			left: '120px',
			top: '69px',
		} );
	} );

	it( 'should put the tip of the caret on the edge of the bigger dot of a group with more than one post', () => {
		const { container, tooltip } = renderTooltip();

		act( () => tooltip.current?.show( { ...group, postCount: 2 } ) );

		// The bigger dot's radius and its white edge make 13px.
		expect( getTooltip( container ) ).toHaveStyle( {
			left: '120px',
			top: '67px',
		} );
	} );

	it( 'should show each post it names in order, with a link only for a post with a URL', () => {
		const { container, getAllByText, getAllByRole, tooltip } =
			renderTooltip();

		act( () =>
			tooltip.current?.show( {
				...group,
				posts: [
					...group.posts,
					{ date: '2025-01-15', title: 'Eat ice cream every day' },
				],
				postCount: 2,
			} )
		);

		expect(
			Array.from(
				container.querySelectorAll(
					'.googlesitekit-traffic-overview__post-tooltip-title'
				),
				( title ) => title.textContent
			)
		).toEqual( [
			'Ice cream is good for your health',
			'Eat ice cream every day',
		] );
		expect( getAllByText( 'Jan 15' ) ).toHaveLength( 2 );
		expect( getAllByRole( 'link' ) ).toHaveLength( 1 );
	} );

	it( 'should show the day each post was published on, so the days of a group line up with their titles', () => {
		const { container, tooltip } = renderTooltip();

		act( () =>
			tooltip.current?.show( {
				...group,
				posts: [
					{
						date: '2025-01-15',
						title: 'Ice cream is good for your health',
					},
					{ date: '2025-01-13', title: 'Eat ice cream every day' },
					{
						date: '2025-01-14',
						title: 'The best ice cream shops guide',
					},
				],
				postCount: 3,
			} )
		);

		expect(
			Array.from(
				container.querySelectorAll(
					'.googlesitekit-traffic-overview__post-tooltip-post'
				),
				( post ) => post.textContent
			)
		).toEqual( [
			'Jan 15Ice cream is good for your health',
			'Jan 13Eat ice cream every day',
			'Jan 14The best ice cream shops guide',
		] );
	} );

	it( 'should count every post of the group, and say how many more posts there are than it names', () => {
		const { getByText, tooltip } = renderTooltip();

		act( () =>
			tooltip.current?.show( {
				...group,
				posts: [
					...group.posts,
					{
						date: '2025-01-16',
						title: 'The best ice cream shops guide',
					},
					{ date: '2025-01-17', title: 'Eat ice cream every day' },
				],
				postCount: 18,
			} )
		);

		expect( getByText( '18 posts' ) ).toBeInTheDocument();
		expect( getByText( '+15 more' ) ).toBeInTheDocument();
	} );

	it( 'should stay open for a moment after it is hidden, then close', () => {
		jest.useFakeTimers();

		const { container, tooltip } = renderTooltip();

		act( () => tooltip.current?.show( group ) );
		act( () => tooltip.current?.hide() );
		act( () => {
			jest.advanceTimersByTime( PUBLISHED_POST_TOOLTIP_HIDE_DELAY - 1 );
		} );

		expect( getTooltip( container ) ).toBeInTheDocument();

		act( () => {
			jest.advanceTimersByTime( 1 );
		} );

		expect( getTooltip( container ) ).toBeNull();
	} );

	it( 'should stay open while the pointer is on it, and close once the pointer leaves it', () => {
		jest.useFakeTimers();

		const { container, tooltip } = renderTooltip();

		act( () => tooltip.current?.show( group ) );
		act( () => tooltip.current?.hide() );

		fireEvent.mouseEnter( getTooltip( container ) as Element );

		act( () => {
			jest.advanceTimersByTime( PUBLISHED_POST_TOOLTIP_HIDE_DELAY );
		} );

		expect( getTooltip( container ) ).toBeInTheDocument();

		fireEvent.mouseLeave( getTooltip( container ) as Element );

		act( () => {
			jest.advanceTimersByTime( PUBLISHED_POST_TOOLTIP_HIDE_DELAY );
		} );

		expect( getTooltip( container ) ).toBeNull();
	} );

	it( 'should stay open when another group with posts is shown before it closes', () => {
		jest.useFakeTimers();

		const { container, getByText, tooltip } = renderTooltip();

		act( () => tooltip.current?.show( group ) );
		act( () => tooltip.current?.hide() );
		act( () =>
			tooltip.current?.show( {
				posts: [
					{ date: '2025-01-16', title: 'Eat ice cream every day' },
				],
				postCount: 1,
				startDate: '2025-01-16',
				x: 160,
				y: 60,
			} )
		);
		act( () => {
			jest.advanceTimersByTime( PUBLISHED_POST_TOOLTIP_HIDE_DELAY );
		} );

		expect( getTooltip( container ) ).toBeInTheDocument();
		expect( getByText( 'Eat ice cream every day' ) ).toBeInTheDocument();
		expect( getByText( 'Jan 16' ) ).toBeInTheDocument();
	} );

	it( "should tell when it opens over a group's dot, shows another group, and closes", () => {
		jest.useFakeTimers();

		const onGroupChange = jest.fn();
		const { tooltip } = renderTooltip( { onGroupChange } );
		const otherGroup = { ...group, x: 160, y: 60 };

		act( () => tooltip.current?.show( group ) );

		expect( onGroupChange ).toHaveBeenLastCalledWith( group );

		act( () => tooltip.current?.show( otherGroup ) );

		expect( onGroupChange ).toHaveBeenLastCalledWith( otherGroup );

		act( () => tooltip.current?.hide() );
		act( () => {
			jest.advanceTimersByTime( PUBLISHED_POST_TOOLTIP_HIDE_DELAY );
		} );

		expect( onGroupChange ).toHaveBeenLastCalledWith( null );
	} );

	describe( 'with the keyboard', () => {
		let dot: HTMLButtonElement;
		let nextDot: HTMLButtonElement;
		let elsewhere: HTMLButtonElement;

		beforeEach( () => {
			// The dot the tooltip opens from, the dot after it, and another
			// control on the page.
			dot = document.createElement( 'button' );
			nextDot = document.createElement( 'button' );
			elsewhere = document.createElement( 'button' );
			document.body.append( dot, nextDot, elsewhere );
		} );

		afterEach( () => {
			dot.remove();
			nextDot.remove();
			elsewhere.remove();
		} );

		it( 'should move the focus to the first post when it opens from a dot', () => {
			const { getByRole, tooltip } = renderTooltip();

			act( () => tooltip.current?.show( group, { returnFocusTo: dot } ) );

			expect(
				getByRole( 'link', {
					name: 'Ice cream is good for your health',
				} )
			).toHaveFocus();
		} );

		it( 'should move the focus to itself when it opens from a dot and names no post with a link', () => {
			const { container, tooltip } = renderTooltip();

			act( () =>
				tooltip.current?.show(
					{
						...group,
						posts: [ { date: '2025-01-15', title: 'A draft' } ],
					},
					{ returnFocusTo: dot }
				)
			);

			expect( getTooltip( container ) ).toHaveFocus();
		} );

		it( 'should not move the focus when it opens from the pointer', () => {
			const { tooltip } = renderTooltip();

			act( () => elsewhere.focus() );
			act( () => tooltip.current?.show( group ) );

			expect( elsewhere ).toHaveFocus();
		} );

		it( 'should close, and move the focus back to its dot, when Escape is pressed in it', () => {
			const { container, getByRole, tooltip } = renderTooltip();

			act( () => tooltip.current?.show( group, { returnFocusTo: dot } ) );
			fireEvent.keyDown(
				getByRole( 'link', {
					name: 'Ice cream is good for your health',
				} ),
				{ key: 'Escape' }
			);

			expect( getTooltip( container ) ).toBeNull();
			expect( dot ).toHaveFocus();
		} );

		it( 'should close when Escape is pressed after the pointer opened it, and leave the focus where it is', () => {
			const { container, tooltip } = renderTooltip();

			act( () => elsewhere.focus() );
			act( () => tooltip.current?.show( group ) );
			fireEvent.keyDown( elsewhere, { key: 'Escape' } );

			expect( getTooltip( container ) ).toBeNull();
			expect( elsewhere ).toHaveFocus();
		} );

		it( 'should stay open while the focus is in it, and close a moment after the focus leaves it', () => {
			jest.useFakeTimers();

			const { container, getByRole, tooltip } = renderTooltip();

			// The dot loses the focus to the tooltip's first post.
			act( () => dot.focus() );
			act( () => tooltip.current?.show( group, { returnFocusTo: dot } ) );
			act( () => {
				jest.advanceTimersByTime( PUBLISHED_POST_TOOLTIP_HIDE_DELAY );
			} );

			expect( getTooltip( container ) ).toBeInTheDocument();
			expect(
				getByRole( 'link', {
					name: 'Ice cream is good for your health',
				} )
			).toHaveFocus();

			act( () => elsewhere.focus() );
			act( () => {
				jest.advanceTimersByTime(
					PUBLISHED_POST_TOOLTIP_HIDE_DELAY - 1
				);
			} );

			expect( getTooltip( container ) ).toBeInTheDocument();

			act( () => {
				jest.advanceTimersByTime( 1 );
			} );

			expect( getTooltip( container ) ).toBeNull();
		} );

		it( 'should leave its group and the focus as they are when the pointer shows another group or hides it, after the keyboard opened it', () => {
			jest.useFakeTimers();

			const { container, getByRole, queryByText, tooltip } =
				renderTooltip();

			act( () => dot.focus() );
			act( () => tooltip.current?.show( group, { returnFocusTo: dot } ) );

			const post = getByRole( 'link', {
				name: 'Ice cream is good for your health',
			} );

			// The pointer moves onto the dot of another group, then off the
			// chart.
			act( () =>
				tooltip.current?.show( {
					posts: [
						{
							date: '2025-01-16',
							title: 'Eat ice cream every day',
						},
					],
					postCount: 1,
					startDate: '2025-01-16',
					x: 160,
					y: 60,
				} )
			);
			act( () => tooltip.current?.hide() );
			act( () => {
				jest.advanceTimersByTime( PUBLISHED_POST_TOOLTIP_HIDE_DELAY );
			} );

			expect( getTooltip( container ) ).toBeInTheDocument();
			expect(
				queryByText( 'Eat ice cream every day' )
			).not.toBeInTheDocument();
			expect( post ).toHaveFocus();

			// Escape still gives the focus back to the dot it opened from.
			fireEvent.keyDown( post, { key: 'Escape' } );

			expect( getTooltip( container ) ).toBeNull();
			expect( dot ).toHaveFocus();
		} );

		it( 'should follow the pointer after the pointer opened it, even when one of its posts has the focus', () => {
			jest.useFakeTimers();

			const { container, getByRole, tooltip } = renderTooltip();

			// A click that opens a post in another tab gives its link the
			// focus, and leaves the tooltip open.
			act( () => tooltip.current?.show( group ) );
			act( () =>
				getByRole( 'link', {
					name: 'Ice cream is good for your health',
				} ).focus()
			);
			act( () =>
				tooltip.current?.show( {
					posts: [
						{
							date: '2025-01-16',
							title: 'Eat ice cream every day',
							url: 'http://example.com/eat-ice-cream/',
						},
					],
					postCount: 1,
					startDate: '2025-01-16',
					x: 160,
					y: 60,
				} )
			);

			const post = getByRole( 'link', {
				name: 'Eat ice cream every day',
			} );

			act( () => post.focus() );
			act( () => tooltip.current?.hide() );
			act( () => {
				jest.advanceTimersByTime( PUBLISHED_POST_TOOLTIP_HIDE_DELAY );
			} );

			expect( getTooltip( container ) ).toBeNull();
		} );

		it( 'should move the focus on to the next dot, and close, when Tab leaves its last post', () => {
			const getNextDot = jest.fn( () => nextDot );
			const { container, getAllByRole, tooltip } = renderTooltip( {
				getNextDot,
			} );

			act( () =>
				tooltip.current?.show(
					{
						...group,
						posts: [
							...group.posts,
							{
								date: '2025-01-15',
								title: 'Eat ice cream every day',
								url: 'http://example.com/eat-ice-cream/',
							},
						],
						postCount: 2,
					},
					{ returnFocusTo: dot }
				)
			);

			const [ firstPost, lastPost ] = getAllByRole( 'link' );

			// Tab from a post before the last one is left to the browser.
			expect( fireEvent.keyDown( firstPost, { key: 'Tab' } ) ).toBe(
				true
			);

			act( () => lastPost.focus() );

			expect( fireEvent.keyDown( lastPost, { key: 'Tab' } ) ).toBe(
				false
			);
			expect( getNextDot ).toHaveBeenCalledWith( dot );
			expect( nextDot ).toHaveFocus();
			expect( getTooltip( container ) ).toBeNull();
		} );

		it( 'should leave Tab from its last post to the browser when no dot comes after its own', () => {
			const { getByRole, tooltip } = renderTooltip( {
				getNextDot: () => undefined,
			} );

			act( () => tooltip.current?.show( group, { returnFocusTo: dot } ) );

			expect(
				fireEvent.keyDown(
					getByRole( 'link', {
						name: 'Ice cream is good for your health',
					} ),
					{ key: 'Tab' }
				)
			).toBe( true );
		} );

		it( 'should move the focus on to the next dot when Tab leaves it and no post has a link', () => {
			const { container, tooltip } = renderTooltip( {
				getNextDot: () => nextDot,
			} );

			act( () =>
				tooltip.current?.show(
					{
						...group,
						posts: [ { date: '2025-01-15', title: 'A draft' } ],
					},
					{ returnFocusTo: dot }
				)
			);

			fireEvent.keyDown( getTooltip( container ) as Element, {
				key: 'Tab',
			} );

			expect( nextDot ).toHaveFocus();
		} );

		it( 'should move the focus back to its dot, and close, when Shift+Tab leaves its first post', () => {
			const { container, getByRole, tooltip } = renderTooltip( {
				getNextDot: () => nextDot,
			} );

			act( () => tooltip.current?.show( group, { returnFocusTo: dot } ) );

			expect(
				fireEvent.keyDown(
					getByRole( 'link', {
						name: 'Ice cream is good for your health',
					} ),
					{ key: 'Tab', shiftKey: true }
				)
			).toBe( false );
			expect( dot ).toHaveFocus();
			expect( getTooltip( container ) ).toBeNull();
		} );

		it( 'should be a dialog named by its count of posts', () => {
			const { getByRole, tooltip } = renderTooltip();

			act( () => tooltip.current?.show( group ) );

			expect(
				getByRole( 'dialog', { name: '1 post' } )
			).toBeInTheDocument();
		} );
	} );
} );
