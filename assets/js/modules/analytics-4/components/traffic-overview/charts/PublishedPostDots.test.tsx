/**
 * PublishedPostDots component tests.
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
import { act, fireEvent, render } from '@tests/js/test-utils';
import PublishedPostDots, {
	PublishedPostDot,
	PublishedPostDotsHandle,
} from './PublishedPostDots';

describe( 'PublishedPostDots', () => {
	const dots: PublishedPostDot[] = [
		{
			group: {
				posts: [
					{ date: '2025-01-14', title: 'Eat ice cream every day' },
				],
				postCount: 1,
				startDate: '2025-01-14',
				x: 140,
				y: 145,
			},
			endDate: '2025-01-14',
		},
		{
			group: {
				posts: [
					{
						date: '2025-01-15',
						title: 'Ice cream is good for your health',
					},
				],
				postCount: 4,
				startDate: '2025-01-15',
				x: 150,
				y: 186,
			},
			endDate: '2025-01-16',
		},
	];

	/**
	 * Renders the dots, and returns their handle.
	 *
	 * @since n.e.x.t
	 *
	 * @return {Object} The render result, the handle, and the callbacks.
	 */
	function renderDots() {
		const ref = createRef< PublishedPostDotsHandle >();
		const onOpen = jest.fn();
		const onBlur = jest.fn();
		const result = render(
			<PublishedPostDots
				ref={ ref }
				tooltipID="googlesitekit-traffic-overview__post-tooltip"
				onOpen={ onOpen }
				onBlur={ onBlur }
			/>
		);

		return { ...result, dots: ref, onOpen, onBlur };
	}

	it( 'should render no button until the chart has drawn the dots', () => {
		const { queryAllByRole } = renderDots();

		expect( queryAllByRole( 'button' ) ).toEqual( [] );
	} );

	it( 'should put a button the size of its dot on the dot of each group, named by its posts and the days they were published on', () => {
		const { getAllByRole, dots: handle } = renderDots();

		act( () => handle.current?.show( dots ) );

		const buttons = getAllByRole( 'button' );

		expect( buttons.map( ( button ) => button.textContent ) ).toEqual( [
			'1 post published on January 14, 2025',
			'4 posts published from January 15, 2025 to January 16, 2025',
		] );
		// A dot of one post is 22px wide, and a bigger dot 26px.
		expect( buttons[ 0 ] ).toHaveStyle( {
			left: '140px',
			top: '145px',
			width: '22px',
			height: '22px',
		} );
		expect( buttons[ 1 ] ).toHaveStyle( {
			left: '150px',
			top: '186px',
			width: '26px',
			height: '26px',
		} );
	} );

	it( "should open a group's tooltip from its button when the button is pressed", () => {
		const { getAllByRole, dots: handle, onOpen } = renderDots();

		act( () => handle.current?.show( dots ) );

		const button = getAllByRole( 'button' )[ 1 ];

		fireEvent.click( button );

		expect( onOpen ).toHaveBeenCalledTimes( 1 );
		expect( onOpen ).toHaveBeenCalledWith( dots[ 1 ].group, button );
	} );

	it( 'should tell when a button loses the focus', () => {
		const { getAllByRole, dots: handle, onBlur } = renderDots();

		act( () => handle.current?.show( dots ) );

		const [ button ] = getAllByRole( 'button' );

		act( () => button.focus() );
		act( () => button.blur() );

		expect( onBlur ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should get the button on the next dot, if there is one', () => {
		const { getAllByRole, dots: handle } = renderDots();

		act( () => handle.current?.show( dots ) );

		const [ first, second ] = getAllByRole(
			'button'
		) as HTMLButtonElement[];

		expect( handle.current?.getNext( first ) ).toBe( second );
		expect( handle.current?.getNext( second ) ).toBeUndefined();
		expect(
			handle.current?.getNext( document.createElement( 'button' ) )
		).toBeUndefined();

		// The chart draws fewer dots.
		act( () => handle.current?.show( [ dots[ 0 ] ] ) );

		expect( handle.current?.getNext( first ) ).toBeUndefined();
	} );

	it( 'should keep each button, its focus, and the open tooltip over it when the chart is drawn again and moves the dots', () => {
		const { getAllByRole, dots: handle } = renderDots();

		act( () => handle.current?.show( dots ) );

		const [ first, second ] = getAllByRole(
			'button'
		) as HTMLButtonElement[];

		act( () => second.focus() );
		act( () => handle.current?.setOpenGroup( dots[ 1 ].group ) );

		// The chart is drawn again at a new size, which moves every dot.
		act( () =>
			handle.current?.show(
				dots.map( ( dot ) => ( {
					...dot,
					group: {
						...dot.group,
						x: dot.group.x * 2,
						y: dot.group.y + 10,
					},
				} ) )
			)
		);

		const buttons = getAllByRole( 'button' );

		expect( buttons[ 0 ] ).toBe( first );
		expect( buttons[ 1 ] ).toBe( second );
		expect( second ).toHaveFocus();
		expect( second ).toHaveStyle( { left: '300px', top: '196px' } );
		expect( second ).toHaveAttribute( 'aria-expanded', 'true' );
		expect( first ).not.toHaveAttribute( 'aria-expanded' );
	} );

	it( 'should tell that each button opens a dialog', () => {
		const { getAllByRole, dots: handle } = renderDots();

		act( () => handle.current?.show( dots ) );

		const buttons = getAllByRole( 'button' );

		expect(
			buttons.map( ( button ) => button.getAttribute( 'aria-haspopup' ) )
		).toEqual( [ 'dialog', 'dialog' ] );
		// No tooltip is open yet.
		expect(
			buttons.filter(
				( button ) =>
					button.hasAttribute( 'aria-expanded' ) ||
					button.hasAttribute( 'aria-controls' )
			)
		).toEqual( [] );
	} );

	it( 'should point the button on the dot the tooltip is open over at the tooltip, until it closes', () => {
		const { getAllByRole, dots: handle } = renderDots();

		act( () => handle.current?.show( dots ) );

		const [ first, second ] = getAllByRole( 'button' );

		// The pointer opens the tooltip with a group of its own, for the
		// second dot's group.
		act( () => handle.current?.setOpenGroup( { ...dots[ 1 ].group } ) );

		expect( first ).not.toHaveAttribute( 'aria-expanded' );
		expect( first ).not.toHaveAttribute( 'aria-controls' );
		expect( second ).toHaveAttribute( 'aria-expanded', 'true' );
		expect( second ).toHaveAttribute(
			'aria-controls',
			'googlesitekit-traffic-overview__post-tooltip'
		);

		act( () => handle.current?.setOpenGroup( null ) );

		expect( second ).not.toHaveAttribute( 'aria-expanded' );
		expect( second ).not.toHaveAttribute( 'aria-controls' );
	} );
} );
