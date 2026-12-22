/**
 * DateFields component tests.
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
import { DateRangeSelection } from '@/js/util/dates';
import {
	act,
	createTestRegistry,
	fireEvent,
	render,
	screen,
} from '@tests/js/test-utils';
import CalendarMonthSelect from './CalendarMonthSelect';
import {
	FORM_DATE_RANGE_PICKER,
	FORM_KEY_FOCUS_TARGET,
	FORM_KEY_SELECTION,
	FORM_KEY_VISIBLE_MONTH,
} from './constants';
import DateFields from './DateFields';
import PresetRail from './PresetRail';

describe( 'DateFields', () => {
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

	function getField( name: string ) {
		return screen.getByRole( 'textbox', { name } ) as HTMLInputElement;
	}

	// The clear button is removed once focus has finished moving.
	async function waitForFocusMove() {
		await act(
			() => new Promise< void >( ( resolve ) => setTimeout( resolve ) )
		);
	}

	beforeEach( () => {
		registry = createTestRegistry();
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-08-31' );
		setDraftSelection( { type: 'preset', slug: 'last-28-days' } );
	} );

	it( "should show the draft's dates in the Start date and End date fields, separated by an en dash", () => {
		const { container } = render( <DateFields />, { registry } );

		expect( getField( 'Start date' ).value ).toBe( 'Aug 4, 2026' );
		expect( getField( 'End date' ).value ).toBe( 'Aug 31, 2026' );
		expect(
			container.querySelector(
				'.googlesitekit-date-range-picker__date-fields-separator'
			)
		).toHaveTextContent( '–' );
	} );

	it( 'should update both fields when a preset is chosen', () => {
		render(
			<div>
				<PresetRail />
				<DateFields />
			</div>,
			{ registry }
		);

		fireEvent.click(
			screen.getByRole( 'button', { name: 'Last 7 days' } )
		);

		expect( getField( 'Start date' ).value ).toBe( 'Aug 25, 2026' );
		expect( getField( 'End date' ).value ).toBe( 'Aug 31, 2026' );
	} );

	it( 'should update both fields when a month is chosen', () => {
		render(
			<div>
				<CalendarMonthSelect />
				<DateFields />
			</div>,
			{ registry }
		);

		const option = screen
			.getAllByRole( 'menuitem', { hidden: true } )
			.find( ( item ) => item.textContent === 'June 2026' );

		act( () => {
			fireEvent.click( option as Element );
		} );

		expect( getField( 'Start date' ).value ).toBe( 'Jun 1, 2026' );
		expect( getField( 'End date' ).value ).toBe( 'Jun 30, 2026' );
	} );

	it( 'should show an empty field for an empty date', () => {
		setDraftSelection( {
			type: 'custom',
			startDate: '',
			endDate: '2026-08-20',
		} );

		render( <DateFields />, { registry } );

		expect( getField( 'Start date' ).value ).toBe( '' );
		expect( getField( 'End date' ).value ).toBe( 'Aug 20, 2026' );
	} );

	it( 'should set the focus target and show the clear button for the focused field only', async () => {
		render( <DateFields />, { registry } );

		expect(
			screen.queryByRole( 'button', { name: /^Clear/ } )
		).not.toBeInTheDocument();

		act( () => {
			getField( 'Start date' ).focus();
		} );

		expect( getDraftValue( FORM_KEY_FOCUS_TARGET ) ).toBe( 'startDate' );
		expect(
			screen.getByRole( 'button', { name: 'Clear Start date' } )
		).toBeInTheDocument();
		expect(
			screen.queryByRole( 'button', { name: 'Clear End date' } )
		).not.toBeInTheDocument();

		act( () => {
			getField( 'End date' ).focus();
		} );
		await waitForFocusMove();

		expect( getDraftValue( FORM_KEY_FOCUS_TARGET ) ).toBe( 'endDate' );
		expect(
			screen.queryByRole( 'button', { name: 'Clear Start date' } )
		).not.toBeInTheDocument();
		expect(
			screen.getByRole( 'button', { name: 'Clear End date' } )
		).toBeInTheDocument();
	} );

	it( 'should empty only the cleared field, set it as the focus target and keep focus in it', () => {
		render( <DateFields />, { registry } );

		act( () => {
			getField( 'End date' ).focus();
		} );
		act( () => {
			fireEvent.click(
				screen.getByRole( 'button', { name: 'Clear End date' } )
			);
		} );

		expect( getDraftValue( FORM_KEY_SELECTION ) ).toEqual( {
			type: 'custom',
			startDate: '2026-08-04',
			endDate: '',
		} );
		expect( getDraftValue( FORM_KEY_FOCUS_TARGET ) ).toBe( 'endDate' );
		expect( getField( 'Start date' ).value ).toBe( 'Aug 4, 2026' );
		expect( getField( 'End date' ).value ).toBe( '' );
		expect( getField( 'End date' ) ).toHaveFocus();
		expect(
			screen.queryByRole( 'button', { name: 'Clear End date' } )
		).not.toBeInTheDocument();
	} );

	it( 'should keep the clear button mounted but hidden when focus leaves the field', () => {
		render( <DateFields />, { registry } );

		act( () => {
			getField( 'Start date' ).focus();
		} );

		const clearButton = screen.getByRole( 'button', {
			name: 'Clear Start date',
		} );

		act( () => {
			getField( 'End date' ).focus();
		} );

		expect( clearButton ).toBeInTheDocument();
		expect( clearButton ).not.toBeVisible();
	} );

	it( 'should not show the clear button for a focused empty field', () => {
		setDraftSelection( {
			type: 'custom',
			startDate: '',
			endDate: '2026-08-20',
		} );

		render( <DateFields />, { registry } );

		act( () => {
			getField( 'Start date' ).focus();
		} );

		expect( getDraftValue( FORM_KEY_FOCUS_TARGET ) ).toBe( 'startDate' );
		expect(
			screen.queryByRole( 'button', { name: /^Clear/ } )
		).not.toBeInTheDocument();
	} );

	it( 'should keep the clear button until focus has moved from it to the next field', async () => {
		render( <DateFields />, { registry } );

		act( () => {
			getField( 'Start date' ).focus();
		} );
		act( () => {
			screen.getByRole( 'button', { name: 'Clear Start date' } ).focus();
		} );
		act( () => {
			getField( 'End date' ).focus();
		} );

		// Removing the focused button while focus moves with Tab would send
		// focus out of the field row.
		expect(
			screen.getByRole( 'button', { name: 'Clear Start date' } )
		).toBeInTheDocument();
		expect( getField( 'End date' ) ).toHaveFocus();

		await waitForFocusMove();

		expect(
			screen.queryByRole( 'button', { name: 'Clear Start date' } )
		).not.toBeInTheDocument();
		expect(
			screen.getByRole( 'button', { name: 'Clear End date' } )
		).toBeInTheDocument();
		expect( getField( 'End date' ) ).toHaveFocus();
	} );

	it( 'should keep the clear button when focus moves away and back before it is removed', async () => {
		render( <DateFields />, { registry } );

		act( () => {
			getField( 'Start date' ).focus();
		} );
		act( () => {
			getField( 'Start date' ).blur();
			getField( 'Start date' ).focus();
		} );
		await waitForFocusMove();

		expect(
			screen.getByRole( 'button', { name: 'Clear Start date' } )
		).toBeInTheDocument();
	} );

	it( 'should keep focus in the field when the clear button is pressed with a pointer', () => {
		render( <DateFields />, { registry } );

		act( () => {
			getField( 'Start date' ).focus();
		} );

		const clearButton = screen.getByRole( 'button', {
			name: 'Clear Start date',
		} );

		// The pointer press does not take focus from the input.
		expect( fireEvent.mouseDown( clearButton ) ).toBe( false );
	} );
} );
