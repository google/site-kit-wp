/**
 * FeedbackMenu component tests.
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
import { createRef } from '@wordpress/element';
import { DOWN, ENTER } from '@wordpress/keycodes';

/**
 * Internal dependencies
 */
import { Corner, MDCMenu } from '@/js/material-components';
import { act, fireEvent, render, waitFor } from '@tests/js/test-utils';
import FeedbackMenu, { FeedbackMenuOption } from './FeedbackMenu';

const options: FeedbackMenuOption[] = [
	{ id: 'hide', label: 'Just hide this suggestion' },
	{ id: 'feedback', label: 'Give feedback', value: 'selected-value' },
];

describe( 'FeedbackMenu', () => {
	it( 'should label the menu with its heading and expose options only when open', () => {
		const { getByRole, getAllByRole, queryByRole, rerender } = render(
			<FeedbackMenu
				id="feedback-menu"
				onClose={ jest.fn() }
				options={ options }
				isOpen
			/>
		);

		expect(
			getByRole( 'heading', { name: 'Help us improve' } )
		).toBeInTheDocument();

		expect( getAllByRole( 'menuitem' ) ).toHaveLength( 2 );

		expect(
			getByRole( 'menu', { name: 'Help us improve' } )
		).not.toContainElement( getByRole( 'heading' ) );

		expect(
			getByRole( 'menu', { name: 'Help us improve' } )
		).toHaveAttribute( 'aria-labelledby', getByRole( 'heading' ).id );

		rerender(
			<FeedbackMenu
				id="feedback-menu"
				isOpen={ false }
				onClose={ jest.fn() }
				options={ options }
			/>
		);

		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
	} );

	it.each( [ 'Just hide this suggestion', 'Give feedback' ] )(
		'should render "%s" as text once, with a copy in `data-label` for the stylesheet',
		( label ) => {
			const { getByText } = render(
				<FeedbackMenu
					id="feedback-menu"
					onClose={ jest.fn() }
					options={ options }
					isOpen
				/>
			);

			// `getByText()` fails if the copy is in the page's text too.
			expect(
				getByText( label ).closest(
					'.googlesitekit-feedback-menu__item-label'
				)
			).toHaveAttribute( 'data-label', label );
		}
	);

	it( 'should label the menu with a given heading in place of "Help us improve"', () => {
		const { getByRole, queryByRole } = render(
			<FeedbackMenu
				id="feedback-menu"
				heading="What seems off?"
				onClose={ jest.fn() }
				options={ options }
				isOpen
			/>
		);

		expect(
			getByRole( 'menu', { name: 'What seems off?' } )
		).toBeInTheDocument();
		expect(
			queryByRole( 'heading', { name: 'Help us improve' } )
		).not.toBeInTheDocument();
	} );

	it( 'should render a given heading, and a notice below the options that describes the list', () => {
		const { getByRole, getByText } = render(
			<FeedbackMenu
				id="feedback-menu"
				heading="Is this accurate?"
				notice="Your feedback is sent to Google."
				onClose={ jest.fn() }
				options={ options }
				isOpen
			/>
		);

		const menu = getByRole( 'menu', { name: 'Is this accurate?' } );
		const notice = getByText( 'Your feedback is sent to Google.' );

		expect(
			getByRole( 'heading', { name: 'Is this accurate?' } )
		).toBeInTheDocument();
		expect( menu ).toHaveAccessibleDescription(
			'Your feedback is sent to Google.'
		);
		expect( menu ).not.toContainElement( notice );
		expect( menu.compareDocumentPosition( notice ) ).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		expect( menu.closest( '.googlesitekit-feedback-menu' ) ).toHaveClass(
			'googlesitekit-feedback-menu--has-notice'
		);
	} );

	it( 'should render nothing below the options, and no description on the list, without a notice', () => {
		const { getByRole } = render(
			<FeedbackMenu
				id="feedback-menu"
				onClose={ jest.fn() }
				options={ options }
				isOpen
			/>
		);

		const menu = getByRole( 'menu' );

		expect( menu ).not.toHaveAttribute( 'aria-describedby' );
		expect( menu.parentElement?.lastElementChild ).toBe( menu );
		expect(
			menu.closest( '.googlesitekit-feedback-menu' )
		).not.toHaveClass( 'googlesitekit-feedback-menu--has-notice' );
	} );

	describe( 'anchor corner', () => {
		let setAnchorCorner: jest.SpyInstance;

		beforeEach( () => {
			setAnchorCorner = jest.spyOn(
				MDCMenu.prototype,
				'setAnchorCorner'
			);
		} );

		afterEach( () => {
			setAnchorCorner.mockRestore();
		} );

		it( 'should anchor an `auto-end` menu at the bottom start corner of its anchor, and add the `auto-end` class', () => {
			const { getByRole } = render(
				<FeedbackMenu
					id="feedback-menu"
					onClose={ jest.fn() }
					options={ options }
					placement="auto-end"
					isOpen
				/>
			);

			expect( setAnchorCorner ).toHaveBeenCalledTimes( 1 );
			expect( setAnchorCorner ).toHaveBeenCalledWith(
				Corner.BOTTOM_START
			);
			expect(
				getByRole( 'menu' ).closest( '.googlesitekit-feedback-menu' )
			).toHaveClass( 'googlesitekit-feedback-menu--auto-end' );
		} );

		it( 'should leave the anchor corner of a menu with another placement to MDC', () => {
			render(
				<FeedbackMenu
					id="feedback-menu"
					onClose={ jest.fn() }
					options={ options }
					placement="bottom-end"
					isOpen
				/>
			);

			expect( setAnchorCorner ).not.toHaveBeenCalled();
		} );
	} );

	it.each( [
		[ 'Just hide this suggestion', undefined ],
		[ 'Give feedback', 'selected-value' ],
	] )(
		'should pass the value for "%s" and close the menu',
		async ( label, value ) => {
			const onSelect = jest.fn();
			const onClose = jest.fn();

			const { getByRole } = render(
				<FeedbackMenu
					id="feedback-menu"
					onSelect={ onSelect }
					onClose={ onClose }
					options={ options }
					isOpen
				/>
			);

			fireEvent.click( getByRole( 'menuitem', { name: label } ) );

			await waitFor( () =>
				expect( onSelect ).toHaveBeenCalledWith( value )
			);

			expect( onClose ).toHaveBeenCalledTimes( 1 );
			expect( fetchMock ).not.toHaveFetched();
		}
	);

	it( 'should close after selection without an onSelect callback', async () => {
		const onClose = jest.fn();

		const { getByRole } = render(
			<FeedbackMenu
				id="feedback-menu"
				onClose={ onClose }
				options={ options }
				isOpen
			/>
		);

		fireEvent.click( getByRole( 'menuitem', { name: 'Give feedback' } ) );

		await waitFor( () => expect( onClose ).toHaveBeenCalledTimes( 1 ) );
	} );

	it.each( [ 'Escape', 'Tab' ] )(
		'should close on %s and restore source focus without selecting',
		( key ) => {
			const onClose = jest.fn();
			const onSelect = jest.fn();

			const sourceRef = createRef< HTMLButtonElement >();
			const wrapperRef = createRef< HTMLDivElement >();

			const { getByRole } = render(
				<div ref={ wrapperRef }>
					<button ref={ sourceRef }>Open menu</button>
					<FeedbackMenu
						id="feedback-menu"
						onClose={ onClose }
						onSelect={ onSelect }
						options={ options }
						sourceRef={ sourceRef }
						wrapperRef={ wrapperRef }
						isOpen
					/>
				</div>
			);

			const onWindowKeyDown = jest.fn();

			global.window.addEventListener( 'keydown', onWindowKeyDown );

			fireEvent.keyDown( getByRole( 'menu' ), { key } );

			expect( onClose ).toHaveBeenCalledTimes( 1 );
			expect( onSelect ).not.toHaveBeenCalled();
			expect( onWindowKeyDown ).not.toHaveBeenCalled();
			expect( sourceRef.current ).toHaveFocus();

			global.window.removeEventListener( 'keydown', onWindowKeyDown );
		}
	);

	it( 'should close on click away without selecting', () => {
		const onClose = jest.fn();
		const onSelect = jest.fn();

		render(
			<FeedbackMenu
				id="feedback-menu"
				onClose={ onClose }
				onSelect={ onSelect }
				options={ options }
				isOpen
			/>
		);

		fireEvent.mouseDown( document.body );

		expect( onClose ).toHaveBeenCalledTimes( 1 );
		expect( onSelect ).not.toHaveBeenCalled();
	} );

	it( 'should navigate and select options with the keyboard', async () => {
		const onSelect = jest.fn();

		const { getByRole } = render(
			<FeedbackMenu
				id="feedback-menu"
				onClose={ jest.fn() }
				onSelect={ onSelect }
				options={ options }
				isOpen
			/>
		);

		const firstItem = getByRole( 'menuitem', {
			name: 'Just hide this suggestion',
		} );

		act( () => firstItem.focus() );

		fireEvent.keyDown( firstItem, { key: 'ArrowDown', keyCode: DOWN } );

		const secondItem = getByRole( 'menuitem', { name: 'Give feedback' } );

		expect( secondItem ).toHaveFocus();

		fireEvent.keyDown( secondItem, { key: 'Enter', keyCode: ENTER } );

		await waitFor( () =>
			expect( onSelect ).toHaveBeenCalledWith( 'selected-value' )
		);
	} );
} );
