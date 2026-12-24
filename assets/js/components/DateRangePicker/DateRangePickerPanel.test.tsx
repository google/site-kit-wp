/**
 * DateRangePickerPanel component tests.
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
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideSiteInfo,
	render,
	screen,
	waitFor,
} from '@tests/js/test-utils';
import { waitForTimeouts } from '@tests/js/utils';
import { getViewportWidth, setViewportWidth } from '@tests/js/viewport-utils';
import { FORM_DATE_RANGE_PICKER, FORM_KEY_SELECTION } from './constants';
import DateRangePickerPanel from './DateRangePickerPanel';

describe( 'DateRangePickerPanel', () => {
	const onApply = jest.fn();
	const onClose = jest.fn();
	let registry: ReturnType< typeof createTestRegistry >;

	beforeEach( () => {
		onApply.mockClear();
		onClose.mockClear();

		registry = createTestRegistry();
		provideSiteInfo( registry );
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-08-31' );
	} );

	function renderPanel() {
		const triggerWrapper = document.createElement( 'div' );
		const trigger = document.createElement( 'button' );
		triggerWrapper.appendChild( trigger );
		document.body.appendChild( triggerWrapper );

		const result = render(
			<DateRangePickerPanel
				anchorTop={ 100 }
				anchorLeft={ 200 }
				triggerWrapperRef={ { current: triggerWrapper } }
				onApply={ onApply }
				onClose={ onClose }
			/>,
			{ registry }
		);

		return { ...result, trigger };
	}

	it( 'should render a dialog with an accessible name', () => {
		const { getByRole } = renderPanel();

		expect(
			getByRole( 'dialog', { name: 'Select date range' } )
		).toBeInTheDocument();
	} );

	it( 'should position itself from the anchor offsets', () => {
		const { getByRole } = renderPanel();
		const dialog = getByRole( 'dialog' );

		expect(
			dialog.style.getPropertyValue(
				'--googlesitekit-date-picker-panel-top'
			)
		).toBe( '100px' );
		expect(
			dialog.style.getPropertyValue(
				'--googlesitekit-date-picker-panel-left'
			)
		).toBe( '200px' );
	} );

	it( 'should move focus into the panel and keep it there', async () => {
		const { getByRole } = renderPanel();
		const dialog = getByRole( 'dialog' );

		await waitFor( () =>
			expect(
				dialog.contains( dialog.ownerDocument.activeElement )
			).toBe( true )
		);

		// Tabbing past the last control wraps back inside the panel.
		fireEvent.keyDown( dialog.ownerDocument.activeElement as Element, {
			key: 'Tab',
			keyCode: 9,
		} );
		fireEvent.keyDown( dialog.ownerDocument.activeElement as Element, {
			key: 'Tab',
			keyCode: 9,
		} );
		fireEvent.keyDown( dialog.ownerDocument.activeElement as Element, {
			key: 'Tab',
			keyCode: 9,
		} );

		expect( dialog.contains( dialog.ownerDocument.activeElement ) ).toBe(
			true
		);

		// Let the tooltip of a focused icon-only control finish opening.
		await act( async () => {
			await waitForTimeouts( 200 );
		} );
	} );

	it( 'should call onClose when Cancel is pressed', () => {
		const { getByRole } = renderPanel();

		fireEvent.click( getByRole( 'button', { name: 'Cancel' } ) );

		expect( onClose ).toHaveBeenCalledTimes( 1 );
		expect( onApply ).not.toHaveBeenCalled();
	} );

	it( 'should call onApply when Apply is pressed', () => {
		const { getByRole } = renderPanel();

		fireEvent.click( getByRole( 'button', { name: 'Apply' } ) );

		expect( onApply ).toHaveBeenCalledTimes( 1 );
		expect( onClose ).not.toHaveBeenCalled();
	} );

	it( 'should call onClose when Escape is pressed inside the panel', () => {
		const { getByRole } = renderPanel();

		fireEvent.keyDown( getByRole( 'dialog' ), { keyCode: 27 } );

		expect( onClose ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should call onClose when clicking outside the panel', () => {
		renderPanel();

		fireEvent.mouseDown( document.body );

		expect( onClose ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should not call onClose when clicking the trigger, leaving that to the trigger', () => {
		const { trigger } = renderPanel();

		fireEvent.mouseDown( trigger );

		expect( onClose ).not.toHaveBeenCalled();
	} );

	it( 'should disable Apply when isApplyDisabled is set', () => {
		const { getByRole } = render(
			<DateRangePickerPanel
				anchorTop={ 0 }
				anchorLeft={ 0 }
				triggerWrapperRef={ { current: null } }
				onApply={ onApply }
				onClose={ onClose }
				isApplyDisabled
			/>
		);

		expect( getByRole( 'button', { name: 'Apply' } ) ).toBeDisabled();
	} );

	describe( 'month select', () => {
		beforeEach( () => {
			registry = createTestRegistry();
			registry.dispatch( CORE_USER ).setReferenceDate( '2026-08-20' );
			registry.dispatch( CORE_FORMS ).setValues( FORM_DATE_RANGE_PICKER, {
				[ FORM_KEY_SELECTION ]: {
					type: 'preset',
					slug: 'last-28-days',
				},
			} );
		} );

		function renderPanelWithRegistry() {
			return render(
				<DateRangePickerPanel
					anchorTop={ 0 }
					anchorLeft={ 0 }
					triggerWrapperRef={ { current: null } }
					onApply={ onApply }
					onClose={ onClose }
				/>,
				{ registry }
			);
		}

		it( 'should keep the panel open when a month is chosen', () => {
			renderPanelWithRegistry();

			const option = screen
				.getAllByRole( 'menuitem', { hidden: true } )
				.find( ( item ) => item.textContent === 'June 2026' );

			act( () => {
				fireEvent.mouseDown( option as Element );
				fireEvent.click( option as Element );
			} );

			expect( onClose ).not.toHaveBeenCalled();
			expect(
				registry
					.select( CORE_FORMS )
					.getValue( FORM_DATE_RANGE_PICKER, FORM_KEY_SELECTION )
			).toEqual( { type: 'calendarMonth', month: '2026-06' } );
		} );

		it( 'should let keyboard focus move into the month menu', async () => {
			const { container } = renderPanelWithRegistry();

			const selectedText = container.querySelector(
				'.mdc-select__selected-text'
			) as HTMLElement; // eslint-disable-line sitekit/acronym-case -- Native DOM type name.

			await waitFor( () =>
				expect(
					container
						.querySelector( '[role="dialog"]' )
						?.contains( selectedText.ownerDocument.activeElement )
				).toBe( true )
			);

			act( () => {
				selectedText.focus();
			} );
			act( () => {
				fireEvent.keyDown( selectedText, {
					key: 'Enter',
					keyCode: 13,
				} );
			} );

			await waitFor( () =>
				expect(
					selectedText.ownerDocument.activeElement?.closest(
						'.mdc-select__menu'
					)
				).not.toBeNull()
			);
		} );
	} );

	it( 'should call onClose when the backdrop is clicked', () => {
		const { container } = renderPanel();

		fireEvent.click(
			container.querySelector(
				'.googlesitekit-date-range-picker__backdrop'
			) as Element
		);

		expect( onClose ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should follow the admin bar as it scrolls out of view', () => {
		const adminBar = document.createElement( 'div' );
		adminBar.id = 'wpadminbar';
		document.body.appendChild( adminBar );

		let bottom = 46;
		adminBar.getBoundingClientRect = () => ( { bottom } as DOMRect );

		function getOffset() {
			return screen
				.getByRole( 'dialog' )
				.style.getPropertyValue(
					'--googlesitekit-date-picker-panel-admin-bar-offset'
				);
		}

		renderPanel();
		expect( getOffset() ).toBe( '46px' );

		bottom = 10;
		fireEvent.scroll( window );
		expect( getOffset() ).toBe( '10px' );

		bottom = -200;
		fireEvent.scroll( window );
		expect( getOffset() ).toBe( '0px' );

		adminBar.remove();
	} );

	describe( 'at each viewport width', () => {
		const originalViewportWidth = getViewportWidth();

		beforeEach( () => {
			// jsdom does not implement `scrollIntoView()`, which the tablet
			// layout's month list uses.
			Element.prototype.scrollIntoView = jest.fn();
		} );

		afterEach( () => {
			setViewportWidth( originalViewportWidth );
			// @ts-expect-error - Restores jsdom, which has no `scrollIntoView()`.
			delete Element.prototype.scrollIntoView;
		} );

		it( 'should show a header with the title and a close button at phone width', () => {
			setViewportWidth( 420 );

			const { getByRole } = renderPanel();

			expect(
				getByRole( 'heading', { name: 'Date range' } )
			).toBeInTheDocument();

			fireEvent.click( getByRole( 'button', { name: 'Close' } ) );

			expect( onClose ).toHaveBeenCalledTimes( 1 );
		} );

		it.each( [
			[ 'tablet', 868 ],
			[ 'desktop', 1124 ],
		] )( 'should not show the header at %s width', ( _, width ) => {
			setViewportWidth( width );

			const { queryByRole } = renderPanel();

			expect(
				queryByRole( 'heading', { name: 'Date range' } )
			).not.toBeInTheDocument();
			expect(
				queryByRole( 'button', { name: 'Close' } )
			).not.toBeInTheDocument();
		} );

		it.each( [
			// The reference date's selectable window holds 14 months.
			[ 'phone', 420, 'columns', 1, true ],
			[ 'tablet', 868, 'list', 14, false ],
			[ 'desktop', 1124, 'columns', 2, false ],
		] )(
			'should lay out the rail and the calendar for %s width',
			( _, width, calendarLayout, monthCount, hasChips ) => {
				setViewportWidth( width as number );

				const { container } = renderPanel();

				expect(
					container.querySelector(
						`.googlesitekit-calendar--${ calendarLayout }`
					)
				).toBeInTheDocument();
				expect(
					container.querySelectorAll(
						'.googlesitekit-calendar__month'
					)
				).toHaveLength( monthCount as number );
				expect(
					container.querySelectorAll( '.mdc-chip' ).length > 0
				).toBe( hasChips );
			}
		);
	} );
} );
