/**
 * PresetRail component tests.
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
import { createTestRegistry, fireEvent, render } from '@tests/js/test-utils';
import {
	FORM_DATE_RANGE_PICKER,
	FORM_KEY_FOCUS_TARGET,
	FORM_KEY_SELECTION,
	FORM_KEY_VISIBLE_MONTH,
} from './constants';
import PresetRail from './PresetRail';

describe( 'PresetRail', () => {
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

	function getActiveItems( container: Element ) {
		return Array.from(
			container.querySelectorAll( '[aria-current="true"]' )
		).map( ( item ) => item.textContent );
	}

	beforeEach( () => {
		registry = createTestRegistry();
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-08-31' );
		setDraftSelection( { type: 'preset', slug: 'last-28-days' } );
	} );

	it( 'should offer Last 7 days, Last 28 days and Last 90 days, and not Last 14 days', () => {
		const { getByRole, queryByRole } = render( <PresetRail />, {
			registry,
		} );

		expect(
			getByRole( 'button', { name: 'Last 7 days' } )
		).toBeInTheDocument();
		expect(
			getByRole( 'button', { name: 'Last 28 days' } )
		).toBeInTheDocument();
		expect(
			getByRole( 'button', { name: 'Last 90 days' } )
		).toBeInTheDocument();
		expect(
			queryByRole( 'button', { name: 'Last 14 days' } )
		).not.toBeInTheDocument();
	} );

	it( 'should set the preset, the focus target and the start date month in the draft when a preset is clicked, without changing the dashboard range', () => {
		const { getByRole } = render( <PresetRail />, { registry } );

		fireEvent.click( getByRole( 'button', { name: 'Last 90 days' } ) );

		expect( getDraftValue( FORM_KEY_SELECTION ) ).toEqual( {
			type: 'preset',
			slug: 'last-90-days',
		} );
		expect( getDraftValue( FORM_KEY_FOCUS_TARGET ) ).toBe( 'startDate' );
		// The 90 days ending on August 31 start on June 3.
		expect( getDraftValue( FORM_KEY_VISIBLE_MONTH ) ).toBe( '2026-06' );
		expect( registry.select( CORE_USER ).getDateRange() ).toBe(
			'last-28-days'
		);
	} );

	it.each( [
		[
			'Last 28 days',
			{ type: 'preset', slug: 'last-28-days' } as DateRangeSelection,
		],
		[
			'Calendar month',
			{ type: 'calendarMonth', month: '2026-07' } as DateRangeSelection,
		],
		[
			'Custom',
			{
				type: 'custom',
				startDate: '2026-07-03',
				endDate: '2026-07-19',
			} as DateRangeSelection,
		],
	] )( 'should highlight %s for the matching draft', ( label, selection ) => {
		setDraftSelection( selection );

		const { container } = render( <PresetRail />, { registry } );

		expect( getActiveItems( container ) ).toEqual( [ label ] );
	} );

	it( 'should highlight the preset for a custom range with the same dates', () => {
		setDraftSelection( {
			type: 'custom',
			startDate: '2026-08-25',
			endDate: '2026-08-31',
		} );

		const { container } = render( <PresetRail />, { registry } );

		expect( getActiveItems( container ) ).toEqual( [ 'Last 7 days' ] );
	} );

	it( 'should highlight Calendar month for a custom range covering a whole month', () => {
		setDraftSelection( {
			type: 'custom',
			startDate: '2026-05-01',
			endDate: '2026-05-31',
		} );

		const { container } = render( <PresetRail />, { registry } );

		expect( getActiveItems( container ) ).toEqual( [ 'Calendar month' ] );
	} );

	it( 'should highlight Calendar month for the current month ending on the reference date', () => {
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-08-20' );
		setDraftSelection( {
			type: 'custom',
			startDate: '2026-08-01',
			endDate: '2026-08-20',
		} );

		const { container } = render( <PresetRail />, { registry } );

		expect( getActiveItems( container ) ).toEqual( [ 'Calendar month' ] );
	} );

	it.each( [
		[ 'no start date', { startDate: '', endDate: '2026-08-20' } ],
		[ 'no end date', { startDate: '2026-08-01', endDate: '' } ],
	] )( 'should highlight Custom for a range with %s', ( _, dates ) => {
		setDraftSelection( { type: 'custom', ...dates } );

		const { container } = render( <PresetRail />, { registry } );

		expect( getActiveItems( container ) ).toEqual( [ 'Custom' ] );
	} );

	it( 'should not let Custom be clicked', () => {
		const { getByText, queryByRole } = render( <PresetRail />, {
			registry,
		} );

		expect(
			queryByRole( 'button', { name: 'Custom' } )
		).not.toBeInTheDocument();

		fireEvent.click( getByText( 'Custom' ) );

		expect( getDraftValue( FORM_KEY_SELECTION ) ).toEqual( {
			type: 'preset',
			slug: 'last-28-days',
		} );
	} );

	it( 'should name the month select with the Calendar month label', () => {
		const { getByRole } = render( <PresetRail />, { registry } );

		expect(
			getByRole( 'group', { name: 'Calendar month' } )
		).toContainElement(
			document.querySelector(
				'.mdc-select__selected-text'
			) as HTMLElement // eslint-disable-line sitekit/acronym-case
		);
	} );

	describe( 'chips layout', () => {
		function getChip( container: Element, label: string ) {
			return Array.from( container.querySelectorAll( '.mdc-chip' ) ).find(
				( chip ) => chip.textContent === label
			) as Element;
		}

		it( 'should show the three presets as chips', () => {
			const { container } = render( <PresetRail layout="chips" />, {
				registry,
			} );

			expect(
				Array.from( container.querySelectorAll( '.mdc-chip' ) ).map(
					( chip ) => chip.textContent
				)
			).toEqual( [ 'Last 7 days', 'Last 28 days', 'Last 90 days' ] );
		} );

		it( 'should select the chip that matches the draft', () => {
			setDraftSelection( { type: 'preset', slug: 'last-90-days' } );

			const { container } = render( <PresetRail layout="chips" />, {
				registry,
			} );

			expect(
				Array.from(
					container.querySelectorAll( '.mdc-chip--selected' )
				).map( ( chip ) => chip.textContent )
			).toEqual( [ 'Last 90 days' ] );
		} );

		it( 'should set the preset in the draft when a chip is clicked', () => {
			const { container } = render( <PresetRail layout="chips" />, {
				registry,
			} );

			fireEvent.click( getChip( container, 'Last 7 days' ) );

			expect( getDraftValue( FORM_KEY_SELECTION ) ).toEqual( {
				type: 'preset',
				slug: 'last-7-days',
			} );
			// The 7 days ending on August 31 start on August 25.
			expect( getDraftValue( FORM_KEY_VISIBLE_MONTH ) ).toBe( '2026-08' );
		} );

		it.each( [
			[ 'Enter', 13 ],
			[ 'Space', 32 ],
		] )(
			'should set the preset in the draft when %s is pressed on a chip',
			( _, keyCode ) => {
				const { getByRole } = render( <PresetRail layout="chips" />, {
					registry,
				} );

				fireEvent.keyDown(
					getByRole( 'button', { name: 'Last 7 days' } ),
					{ keyCode }
				);

				expect( getDraftValue( FORM_KEY_SELECTION ) ).toEqual( {
					type: 'preset',
					slug: 'last-7-days',
				} );
			}
		);

		it( 'should expose which chip is selected', () => {
			setDraftSelection( { type: 'preset', slug: 'last-90-days' } );

			const { getByRole } = render( <PresetRail layout="chips" />, {
				registry,
			} );

			expect(
				getByRole( 'button', { name: 'Last 90 days' } )
			).toHaveAttribute( 'aria-pressed', 'true' );
			expect(
				getByRole( 'button', { name: 'Last 7 days' } )
			).toHaveAttribute( 'aria-pressed', 'false' );
		} );

		it( 'should keep the preset when its selected chip is clicked again', () => {
			const { container } = render( <PresetRail layout="chips" />, {
				registry,
			} );

			fireEvent.click( getChip( container, 'Last 28 days' ) );

			expect( getDraftValue( FORM_KEY_SELECTION ) ).toEqual( {
				type: 'preset',
				slug: 'last-28-days',
			} );
			// Choosing a preset resets the focus target, so the click was handled.
			expect( getDraftValue( FORM_KEY_FOCUS_TARGET ) ).toBe(
				'startDate'
			);
		} );

		it( 'should still show the Calendar month select', () => {
			const { getByRole } = render( <PresetRail layout="chips" />, {
				registry,
			} );

			expect(
				getByRole( 'group', { name: 'Calendar month' } )
			).toContainElement(
				document.querySelector(
					'.mdc-select__selected-text'
				) as HTMLElement // eslint-disable-line sitekit/acronym-case
			);
		} );

		it( 'should not show Custom', () => {
			const { queryByText } = render( <PresetRail layout="chips" />, {
				registry,
			} );

			expect( queryByText( 'Custom' ) ).not.toBeInTheDocument();
		} );
	} );
} );
