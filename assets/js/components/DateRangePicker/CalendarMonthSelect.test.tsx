/**
 * CalendarMonthSelect component tests.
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
import { DateRangeSelection, resolveDateRangeSelection } from '@/js/util/dates';
import {
	act,
	createTestRegistry,
	fireEvent,
	render,
	screen,
	waitFor,
} from '@tests/js/test-utils';
import { waitForTimeouts } from '@tests/js/utils';
import CalendarMonthSelect from './CalendarMonthSelect';
import {
	FORM_DATE_RANGE_PICKER,
	FORM_KEY_FOCUS_TARGET,
	FORM_KEY_SELECTION,
	FORM_KEY_VISIBLE_MONTH,
} from './constants';
import { getMonthMenu } from './utils';

describe( 'CalendarMonthSelect', () => {
	let registry: ReturnType< typeof createTestRegistry >;

	function setDraftSelection( selection: DateRangeSelection ) {
		registry.dispatch( CORE_FORMS ).setValues( FORM_DATE_RANGE_PICKER, {
			[ FORM_KEY_SELECTION ]: selection,
			[ FORM_KEY_FOCUS_TARGET ]: 'endDate',
			[ FORM_KEY_VISIBLE_MONTH ]: '2026-08',
		} );
	}

	function getDraftValue( key: string ) {
		return registry
			.select( CORE_FORMS )
			.getValue( FORM_DATE_RANGE_PICKER, key );
	}

	function getOptions() {
		return screen.getAllByRole( 'menuitem', { hidden: true } );
	}

	function getOptionLabels() {
		return getOptions().map( ( item ) => item.textContent );
	}

	function getShownMonth( container: Element ) {
		return container.querySelector( '.mdc-select__selected-text' )
			?.textContent;
	}

	function chooseMonth( label: string ) {
		const option = getOptions().find(
			( item ) => item.textContent === label
		);

		act( () => {
			fireEvent.click( option as Element );
		} );
	}

	beforeEach( () => {
		registry = createTestRegistry();
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-08-20' );
		setDraftSelection( { type: 'preset', slug: 'last-28-days' } );
	} );

	afterEach( () => {
		delete global._googlesitekitLegacyData.locale;
	} );

	it( 'should give the styles every month label to size the select with', () => {
		const { container } = render( <CalendarMonthSelect />, { registry } );

		expect(
			container
				.querySelector( '[data-month-labels]' )
				?.getAttribute( 'data-month-labels' )
				?.split( '\n' )
		).toEqual( getOptionLabels() );
	} );

	it( 'should list the current month and the 13 months before it, newest first', () => {
		render( <CalendarMonthSelect />, {
			registry,
		} );

		expect( getOptionLabels() ).toEqual( [
			'August 2026',
			'July 2026',
			'June 2026',
			'May 2026',
			'April 2026',
			'March 2026',
			'February 2026',
			'January 2026',
			'December 2025',
			'November 2025',
			'October 2025',
			'September 2025',
			'August 2025',
			'July 2025',
		] );
	} );

	it( "should label the months in the user's language", () => {
		global._googlesitekitLegacyData.locale = 'de_DE';

		render( <CalendarMonthSelect />, {
			registry,
		} );

		expect( getOptionLabels()[ 0 ] ).toBe( 'August 2026' );
		expect( getOptionLabels()[ 3 ] ).toBe( 'Mai 2026' );
	} );

	it( 'should start on the newest month for a preset draft', () => {
		const { container } = render( <CalendarMonthSelect />, {
			registry,
		} );

		expect( getShownMonth( container ) ).toBe( 'August 2026' );
	} );

	it( "should start on the draft's month for a calendar month draft", () => {
		setDraftSelection( { type: 'calendarMonth', month: '2026-03' } );

		const { container } = render( <CalendarMonthSelect />, {
			registry,
		} );

		expect( getShownMonth( container ) ).toBe( 'March 2026' );
	} );

	it( 'should set the whole month, the focus target and the visible month in the draft when a month is chosen, without changing the dashboard range', () => {
		render( <CalendarMonthSelect />, {
			registry,
		} );

		chooseMonth( 'June 2026' );

		const selection = getDraftValue( FORM_KEY_SELECTION );

		expect( selection ).toEqual( {
			type: 'calendarMonth',
			month: '2026-06',
		} );
		expect( resolveDateRangeSelection( selection, '2026-08-20' ) ).toEqual(
			{ startDate: '2026-06-01', endDate: '2026-06-30' }
		);
		expect( getDraftValue( FORM_KEY_FOCUS_TARGET ) ).toBe( 'startDate' );
		expect( getDraftValue( FORM_KEY_VISIBLE_MONTH ) ).toBe( '2026-06' );
		expect( registry.select( CORE_USER ).getDateRange() ).toBe(
			'last-28-days'
		);
	} );

	it( 'should end the current month on the reference date', () => {
		render( <CalendarMonthSelect />, {
			registry,
		} );

		chooseMonth( 'August 2026' );

		expect(
			resolveDateRangeSelection(
				getDraftValue( FORM_KEY_SELECTION ),
				'2026-08-20'
			)
		).toEqual( { startDate: '2026-08-01', endDate: '2026-08-20' } );
	} );

	it( 'should set the draft when the month already showing is chosen', () => {
		render( <CalendarMonthSelect />, {
			registry,
		} );

		chooseMonth( 'August 2026' );

		expect( getDraftValue( FORM_KEY_SELECTION ) ).toEqual( {
			type: 'calendarMonth',
			month: '2026-08',
		} );
	} );

	it( 'should keep showing the chosen month after the draft becomes a custom range, and restore the whole month when it is chosen again', () => {
		const { container } = render( <CalendarMonthSelect />, {
			registry,
		} );

		chooseMonth( 'May 2026' );

		act( () => {
			setDraftSelection( {
				type: 'custom',
				startDate: '2026-05-04',
				endDate: '2026-05-12',
			} );
		} );

		expect( getShownMonth( container ) ).toBe( 'May 2026' );

		chooseMonth( 'May 2026' );

		expect( getDraftValue( FORM_KEY_SELECTION ) ).toEqual( {
			type: 'calendarMonth',
			month: '2026-05',
		} );
	} );

	describe( 'month menu', () => {
		function openMenu( container: Element ) {
			const selectedText = container.querySelector(
				'.mdc-select__selected-text'
			) as Element;

			act( () => {
				fireEvent.focus( selectedText );
				fireEvent.click( selectedText );
			} );

			return selectedText;
		}

		it( 'should keep the menu open when the select is pressed and held, then released', async () => {
			const { container } = render( <CalendarMonthSelect />, {
				registry,
			} );

			const selectedText = container.querySelector(
				'.mdc-select__selected-text'
			) as Element;

			// Press the select and hold it until the menu has finished opening.
			act( () => {
				fireEvent.focus( selectedText );
				fireEvent.pointerDown( selectedText );
				fireEvent.mouseDown( selectedText );
			} );

			await waitFor( () =>
				expect( getMonthMenu() ).toHaveClass( 'mdc-menu-surface--open' )
			);
			await waitFor( () =>
				expect( getMonthMenu() ).not.toHaveClass(
					'mdc-menu-surface--animating-open'
				)
			);

			// Release it.
			act( () => {
				fireEvent.mouseUp( selectedText );
				fireEvent.click( selectedText );
			} );

			// The menu would close on the next animation frame.
			await act( async () => {
				await waitForTimeouts( 100 );
			} );

			expect( selectedText ).toHaveAttribute( 'aria-expanded', 'true' );
			expect( getMonthMenu() ).toHaveClass( 'mdc-menu-surface--open' );
		} );

		it( 'should close the menu and move focus back to the select when the page scrolls', async () => {
			const { container } = render( <CalendarMonthSelect />, {
				registry,
			} );

			const selectedText = openMenu( container );

			await waitFor( () =>
				expect( selectedText ).toHaveAttribute(
					'aria-expanded',
					'true'
				)
			);

			act( () => {
				fireEvent.scroll( document );
			} );

			await waitFor( () =>
				expect( selectedText ).not.toHaveAttribute(
					'aria-expanded',
					'true'
				)
			);
			expect( selectedText ).toHaveFocus();

			// Let the menu finish closing before the test ends.
			await waitFor( () =>
				expect( getMonthMenu() ).not.toHaveClass(
					'mdc-menu-surface--animating-closed'
				)
			);
		} );

		it( 'should close the menu when the window is resized', async () => {
			const { container } = render( <CalendarMonthSelect />, {
				registry,
			} );

			const selectedText = openMenu( container );

			await waitFor( () =>
				expect( selectedText ).toHaveAttribute(
					'aria-expanded',
					'true'
				)
			);

			act( () => {
				fireEvent( window, new Event( 'resize' ) );
			} );

			await waitFor( () =>
				expect( selectedText ).not.toHaveAttribute(
					'aria-expanded',
					'true'
				)
			);

			// Let the menu finish closing before the test ends.
			await waitFor( () =>
				expect( getMonthMenu() ).not.toHaveClass(
					'mdc-menu-surface--animating-closed'
				)
			);
		} );

		it( 'should keep the menu open when its list scrolls', async () => {
			const { container } = render( <CalendarMonthSelect />, {
				registry,
			} );

			const selectedText = openMenu( container );

			await waitFor( () =>
				expect( selectedText ).toHaveAttribute(
					'aria-expanded',
					'true'
				)
			);

			act( () => {
				fireEvent.scroll( getMonthMenu() as Element );
			} );

			// The menu would close on the next animation frame.
			await act( async () => {
				await waitForTimeouts( 100 );
			} );

			expect( selectedText ).toHaveAttribute( 'aria-expanded', 'true' );
		} );
	} );
} );
