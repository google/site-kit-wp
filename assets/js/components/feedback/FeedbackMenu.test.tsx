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
import * as scroll from '@/js/util/scroll';
import { act, fireEvent, render, waitFor } from '@tests/js/test-utils';
import FeedbackMenu, {
	FeedbackMenuOption,
	FeedbackMenuProps,
} from './FeedbackMenu';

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

	it( 'should pass its anchor margin to MDC before the menu opens', () => {
		const setAnchorMargin = jest.spyOn(
			MDCMenu.prototype,
			'setAnchorMargin'
		);
		const setOpen = jest.spyOn( MDCMenu.prototype, 'open', 'set' );

		render(
			<FeedbackMenu
				id="feedback-menu"
				anchorMargin={ { bottom: 99 } }
				onClose={ jest.fn() }
				options={ options }
				placement="auto-end"
				isOpen
			/>
		);

		expect( setAnchorMargin ).toHaveBeenCalledWith( { bottom: 99 } );

		// The menu of an earlier test can still be closing, so look for the
		// call that opens this one.
		const openCallIndex = setOpen.mock.calls.findIndex(
			( [ isOpen ] ) => isOpen
		);

		expect( setAnchorMargin.mock.invocationCallOrder[ 0 ] ).toBeLessThan(
			setOpen.mock.invocationCallOrder[ openCallIndex ]
		);

		setAnchorMargin.mockRestore();
		setOpen.mockRestore();
	} );

	describe( 'sticky header', () => {
		const STICKY_HEADER_HEIGHT = 150;

		let getBoundingClientRect: jest.SpyInstance;
		let getStickyHeaderHeight: jest.SpyInstance;
		let scrollBy: jest.SpyInstance;

		beforeEach( () => {
			getBoundingClientRect = jest.spyOn(
				Element.prototype,
				'getBoundingClientRect'
			);
			getStickyHeaderHeight = jest
				.spyOn( scroll, 'getStickyHeaderHeight' )
				.mockReturnValue( STICKY_HEADER_HEIGHT );
			scrollBy = jest
				.spyOn( global, 'scrollBy' )
				.mockImplementation( () => {} );
		} );

		afterEach( () => {
			getBoundingClientRect.mockRestore();
			getStickyHeaderHeight.mockRestore();
			scrollBy.mockRestore();
		} );

		async function renderOpenMenu(
			placement: FeedbackMenuProps[ 'placement' ],
			menuTop: number
		) {
			getBoundingClientRect.mockReturnValue( {
				top: menuTop,
				right: 306,
				bottom: menuTop + 200,
				left: 0,
				width: 306,
				height: 200,
			} );

			const { getByRole } = render(
				<FeedbackMenu
					id="feedback-menu"
					onClose={ jest.fn() }
					options={ options }
					placement={ placement }
					isOpen
				/>
			);

			// MDC adds this class, and reports the menu open, a frame after
			// React renders the menu.
			await waitFor( () =>
				expect(
					getByRole( 'menu' ).closest(
						'.googlesitekit-feedback-menu'
					)
				).toHaveClass( 'mdc-menu-surface--open' )
			);
		}

		it.each( [ 'top-start', 'top-end' ] as const )(
			'should scroll the page until a `%s` menu that opens under the header sits 8px below it',
			async ( placement ) => {
				await renderOpenMenu( placement, 100 );

				expect( scrollBy ).toHaveBeenCalledTimes( 1 );
				expect( scrollBy ).toHaveBeenCalledWith( {
					top: -58,
					behavior: 'smooth',
				} );
			}
		);

		it( 'should not scroll the page for a `top-start` menu that opens clear of the header', async () => {
			await renderOpenMenu( 'top-start', 158 );

			expect( scrollBy ).not.toHaveBeenCalled();
		} );

		it.each( [ 'bottom-end', 'auto-end', undefined ] as const )(
			'should not scroll the page for a menu with the `%s` placement',
			async ( placement ) => {
				await renderOpenMenu( placement, 100 );

				expect( scrollBy ).not.toHaveBeenCalled();
			}
		);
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
