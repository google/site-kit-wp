/**
 * Calendar component tests.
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
	provideSiteInfo,
	render,
	within,
} from '@tests/js/test-utils';
import Calendar from './Calendar';
import {
	FOCUS_TARGET_END_DATE,
	FOCUS_TARGET_START_DATE,
	FORM_DATE_RANGE_PICKER,
	FORM_KEY_FOCUS_TARGET,
	FORM_KEY_SELECTION,
	FORM_KEY_VISIBLE_MONTH,
} from './constants';

describe( 'Calendar', () => {
	let registry: ReturnType< typeof createTestRegistry >;

	// The selectable window for this reference date runs from 1 Aug 2025 to
	// 7 Sep 2026.
	const referenceDate = '2026-09-07';

	beforeEach( () => {
		registry = createTestRegistry();
		provideSiteInfo( registry, { startOfWeek: 0 } );
		registry.dispatch( CORE_USER ).setReferenceDate( referenceDate );
	} );

	function seedDraft( {
		selection = {
			type: 'custom',
			startDate: '2026-08-04',
			endDate: '2026-08-20',
		},
		visibleMonth = '2026-08',
		focusTarget = FOCUS_TARGET_START_DATE,
	}: {
		selection?: DateRangeSelection;
		visibleMonth?: string;
		focusTarget?: string;
	} = {} ) {
		registry.dispatch( CORE_FORMS ).setValues( FORM_DATE_RANGE_PICKER, {
			[ FORM_KEY_SELECTION ]: selection,
			[ FORM_KEY_VISIBLE_MONTH ]: visibleMonth,
			[ FORM_KEY_FOCUS_TARGET ]: focusTarget,
		} );
	}

	function getMonthTitles( container: Element ) {
		return Array.from(
			container.querySelectorAll( '.googlesitekit-calendar__month-title' )
		).map( ( title ) => title.textContent );
	}

	function getTabbableDay( container: Element ) {
		return container.querySelector(
			'.googlesitekit-calendar__day[tabindex="0"]'
		);
	}

	describe( 'displayed months', () => {
		it( 'should show the start date month on the left and the following month on the right', () => {
			seedDraft();

			const { container } = render( <Calendar />, { registry } );

			expect( getMonthTitles( container ) ).toEqual( [
				'August 2026',
				'September 2026',
			] );
		} );

		it( 'should show the current month on the right when there is no visible month', () => {
			registry.dispatch( CORE_FORMS ).setValues( FORM_DATE_RANGE_PICKER, {
				[ FORM_KEY_VISIBLE_MONTH ]: undefined,
			} );

			const { container } = render( <Calendar />, { registry } );

			expect( getMonthTitles( container ) ).toEqual( [
				'August 2026',
				'September 2026',
			] );
		} );

		it( 'should render the month name, weekday initials in the configured order and a seven-column grid', () => {
			provideSiteInfo( registry, { startOfWeek: 1 } );
			seedDraft();

			const { getByRole } = render( <Calendar />, { registry } );
			const grid = getByRole( 'grid', { name: 'August 2026' } );
			const [ weekdayRow, ...weeks ] =
				within( grid ).getAllByRole( 'row' );

			const headers = within( weekdayRow ).getAllByRole( 'columnheader' );

			expect( headers.map( ( header ) => header.textContent ) ).toEqual( [
				'M',
				'T',
				'W',
				'T',
				'F',
				'S',
				'S',
			] );

			expect( headers[ 0 ] ).toHaveAttribute( 'aria-label', 'Monday' );

			// August 2026 starts on a Saturday, the sixth column of a Monday week.
			expect( weeks ).toHaveLength( 6 );

			const firstWeekCells = within( weeks[ 0 ] ).getAllByRole(
				'gridcell'
			);

			expect( firstWeekCells ).toHaveLength( 7 );

			expect(
				firstWeekCells.slice( 0, 5 ).map( ( cell ) => cell.textContent )
			).toEqual( [ '', '', '', '', '' ] );

			expect( firstWeekCells[ 5 ] ).toHaveTextContent( '1' );

			const lastWeekCells = within( weeks[ 5 ] ).getAllByRole(
				'gridcell'
			);

			expect( lastWeekCells[ 0 ] ).toHaveTextContent( '31' );

			expect(
				lastWeekCells.slice( 1 ).map( ( cell ) => cell.textContent )
			).toEqual( [ '', '', '', '', '', '' ] );
		} );
	} );

	describe( 'focused day', () => {
		it( 'should make the start date tabbable when the start date field is focused', () => {
			seedDraft();

			const { container } = render( <Calendar />, { registry } );

			expect( getTabbableDay( container ) ).toHaveAccessibleName(
				'Tuesday, August 4, 2026'
			);
		} );

		it( 'should make the end date tabbable when the end date field is focused', () => {
			seedDraft( { focusTarget: FOCUS_TARGET_END_DATE } );

			const { container } = render( <Calendar />, { registry } );

			expect( getTabbableDay( container ) ).toHaveAccessibleName(
				'Thursday, August 20, 2026'
			);
		} );

		it( 'should move the focused day to the first visible day when it is before the visible months', () => {
			seedDraft( {
				selection: {
					type: 'custom',
					startDate: '2026-04-10',
					endDate: '2026-04-20',
				},
				visibleMonth: '2026-07',
			} );

			const { container } = render( <Calendar />, { registry } );

			expect( getTabbableDay( container ) ).toHaveAccessibleName(
				'Wednesday, July 1, 2026'
			);
		} );

		it( 'should move the focused day to the last selectable visible day when it is after the visible months', () => {
			seedDraft( { visibleMonth: '2026-05' } );

			const { container } = render( <Calendar />, { registry } );

			expect( getTabbableDay( container ) ).toHaveAccessibleName(
				'Tuesday, June 30, 2026'
			);
		} );
	} );

	describe( 'days', () => {
		it.each( [
			[ 'a preset', { type: 'preset', slug: 'last-28-days' } ],
			[ 'a calendar month', { type: 'calendarMonth', month: '2026-08' } ],
		] )(
			'should mark and announce the reference date as today for %s',
			( _, selection ) => {
				seedDraft( { selection: selection as DateRangeSelection } );

				const { getByRole } = render( <Calendar />, { registry } );

				const today = getByRole( 'button', {
					name: 'Monday, September 7, 2026, Today',
				} );

				expect( today ).toHaveClass(
					'googlesitekit-calendar__day--today'
				);

				expect( today ).toBeEnabled();
			}
		);

		it( 'should disable and announce days after the reference date as unavailable', () => {
			seedDraft();

			const { getByRole } = render( <Calendar />, { registry } );

			const day = getByRole( 'button', {
				name: 'Tuesday, September 8, 2026, Unavailable',
			} );

			expect( day ).toBeDisabled();
		} );

		it( 'should disable and announce days before the earliest selectable date as unavailable', () => {
			seedDraft( { visibleMonth: '2025-07' } );

			const { getByRole } = render( <Calendar />, { registry } );

			expect(
				getByRole( 'button', {
					name: 'Thursday, July 31, 2025, Unavailable',
				} )
			).toBeDisabled();

			expect(
				getByRole( 'button', { name: 'Friday, August 1, 2025' } )
			).toBeEnabled();
		} );
	} );

	describe( 'navigation', () => {
		it( 'should move both months back with the previous month control', () => {
			seedDraft();

			const { container, getByRole } = render( <Calendar />, {
				registry,
			} );

			fireEvent.click(
				getByRole( 'button', { name: 'Previous month' } )
			);

			expect( getMonthTitles( container ) ).toEqual( [
				'July 2026',
				'August 2026',
			] );
		} );

		it( 'should move both months forward with the next month control', () => {
			seedDraft( { visibleMonth: '2026-06' } );

			const { container, getByRole } = render( <Calendar />, {
				registry,
			} );

			fireEvent.click( getByRole( 'button', { name: 'Next month' } ) );

			expect( getMonthTitles( container ) ).toEqual( [
				'July 2026',
				'August 2026',
			] );
		} );

		it( 'should enable both controls while the months on either side are selectable', () => {
			seedDraft( { visibleMonth: '2026-06' } );

			const { getByRole } = render( <Calendar />, { registry } );

			expect(
				getByRole( 'button', { name: 'Previous month' } )
			).toBeEnabled();

			expect(
				getByRole( 'button', { name: 'Next month' } )
			).toBeEnabled();
		} );

		it( 'should disable the next month control when the following month is outside the selectable window', () => {
			seedDraft();

			const { getByRole } = render( <Calendar />, { registry } );

			expect(
				getByRole( 'button', { name: 'Next month' } )
			).toBeDisabled();
		} );

		it( 'should disable the previous month control when the preceding month is outside the selectable window', () => {
			seedDraft( { visibleMonth: '2025-08' } );

			const { getByRole } = render( <Calendar />, { registry } );

			expect(
				getByRole( 'button', { name: 'Previous month' } )
			).toBeDisabled();
		} );
	} );

	describe( 'keyboard', () => {
		it( 'should bring the previous month into view and focus the new day when moving past the visible months', () => {
			seedDraft( {
				selection: {
					type: 'custom',
					startDate: '2026-07-01',
					endDate: '2026-07-10',
				},
				visibleMonth: '2026-07',
			} );

			const { container, getByRole } = render( <Calendar />, {
				registry,
			} );

			fireEvent.keyDown(
				getByRole( 'button', { name: 'Wednesday, July 1, 2026' } ),
				{ key: 'ArrowLeft' }
			);

			expect( getMonthTitles( container ) ).toEqual( [
				'June 2026',
				'July 2026',
			] );

			expect(
				getByRole( 'button', { name: 'Tuesday, June 30, 2026' } )
			).toHaveFocus();
		} );
	} );

	describe( 'right-to-left', () => {
		it( 'should keep the earlier month and the previous month control first in document order', () => {
			seedDraft();

			const { container, getByRole } = render( <Calendar />, {
				registry,
			} );

			// The flex row is mirrored by the browser under `dir="rtl"`, so the
			// earlier month, first in document order, is drawn on the right.
			expect( getMonthTitles( container ) ).toEqual( [
				'August 2026',
				'September 2026',
			] );

			const months = container.querySelectorAll(
				'.googlesitekit-calendar__month'
			);

			const previous = getByRole( 'button', { name: 'Previous month' } );
			const next = getByRole( 'button', { name: 'Next month' } );

			expect( months[ 0 ] ).toContainElement( previous );
			expect( months[ 1 ] ).toContainElement( next );
		} );
	} );

	describe( 'one column', () => {
		it( 'should move the focused day to the last day of the month when it is after it', () => {
			// The start date is 4 August 2026.
			seedDraft( { visibleMonth: '2026-05' } );

			const { container } = render( <Calendar columns={ 1 } />, {
				registry,
			} );

			expect( getTabbableDay( container ) ).toHaveAccessibleName(
				'Sunday, May 31, 2026'
			);
		} );

		it( 'should move the focused day to the first day of the month when it is before it', () => {
			seedDraft( { visibleMonth: '2026-09' } );

			const { container } = render( <Calendar columns={ 1 } />, {
				registry,
			} );

			expect( getTabbableDay( container ) ).toHaveAccessibleName(
				'Tuesday, September 1, 2026'
			);
		} );

		it( 'should show the visible month on its own with both controls in its header', () => {
			seedDraft( { visibleMonth: '2026-06' } );

			const { container, getByRole } = render(
				<Calendar columns={ 1 } />,
				{ registry }
			);

			expect( getMonthTitles( container ) ).toEqual( [ 'June 2026' ] );

			const month = container.querySelector(
				'.googlesitekit-calendar__month'
			);

			expect( month ).toContainElement(
				getByRole( 'button', { name: 'Previous month' } )
			);
			expect( month ).toContainElement(
				getByRole( 'button', { name: 'Next month' } )
			);
		} );

		it( 'should show the current month when there is no visible month', () => {
			const { container } = render( <Calendar columns={ 1 } />, {
				registry,
			} );

			expect( getMonthTitles( container ) ).toEqual( [
				'September 2026',
			] );
		} );

		it( 'should move the month back and forward by one', () => {
			seedDraft( { visibleMonth: '2026-06' } );

			const { container, getByRole } = render(
				<Calendar columns={ 1 } />,
				{ registry }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Previous month' } )
			);

			expect( getMonthTitles( container ) ).toEqual( [ 'May 2026' ] );

			fireEvent.click( getByRole( 'button', { name: 'Next month' } ) );
			fireEvent.click( getByRole( 'button', { name: 'Next month' } ) );

			expect( getMonthTitles( container ) ).toEqual( [ 'July 2026' ] );
		} );

		it.each( [
			[ 'the first selectable month', '2025-08', true, false ],
			[ 'a month in the middle', '2026-01', false, false ],
			[ 'the current month', '2026-09', false, true ],
		] )(
			'should disable only the controls past the selectable window for %s',
			( _, visibleMonth, isPreviousDisabled, isNextDisabled ) => {
				seedDraft( { visibleMonth: visibleMonth as string } );

				const { getByRole } = render( <Calendar columns={ 1 } />, {
					registry,
				} );

				const previous = getByRole( 'button', {
					name: 'Previous month',
				} );
				const next = getByRole( 'button', { name: 'Next month' } );

				expect( ( previous as HTMLButtonElement ).disabled ).toBe(
					isPreviousDisabled
				);
				expect( ( next as HTMLButtonElement ).disabled ).toBe(
					isNextDisabled
				);
			}
		);
	} );

	describe( 'three columns', () => {
		it( 'should show three consecutive months, with the previous control on the first and the next control on the last', () => {
			seedDraft( { visibleMonth: '2026-04' } );

			const { container, getByRole } = render(
				<Calendar columns={ 3 } />,
				{ registry }
			);

			expect( getMonthTitles( container ) ).toEqual( [
				'April 2026',
				'May 2026',
				'June 2026',
			] );

			const months = container.querySelectorAll(
				'.googlesitekit-calendar__month'
			);

			expect( months[ 0 ] ).toContainElement(
				getByRole( 'button', { name: 'Previous month' } )
			);
			expect(
				months[ 1 ].querySelector(
					'.googlesitekit-calendar__month-nav'
				)
			).not.toBeInTheDocument();
			expect( months[ 2 ] ).toContainElement(
				getByRole( 'button', { name: 'Next month' } )
			);
		} );

		it( 'should show the current month in the last column when there is no visible month', () => {
			const { container } = render( <Calendar columns={ 3 } />, {
				registry,
			} );

			expect( getMonthTitles( container ) ).toEqual( [
				'July 2026',
				'August 2026',
				'September 2026',
			] );
		} );
	} );

	describe( 'list layout', () => {
		let scrolled: Array< [ Element, ScrollIntoViewOptions ] >;

		beforeEach( () => {
			scrolled = [];

			// jsdom does not implement `scrollIntoView()`.
			Element.prototype.scrollIntoView = jest.fn( function (
				this: Element,
				options: ScrollIntoViewOptions
			) {
				scrolled.push( [ this, options ] );
			} );
		} );

		afterEach( () => {
			// @ts-expect-error - Restores jsdom, which has no `scrollIntoView()`.
			delete Element.prototype.scrollIntoView;
		} );

		function getMonth( container: Element, title: string ) {
			return Array.from(
				container.querySelectorAll( '.googlesitekit-calendar__month' )
			).find(
				( month ) =>
					month.querySelector(
						'.googlesitekit-calendar__month-title'
					)?.textContent === title
			);
		}

		it( 'should show every selectable month, oldest first, without controls', () => {
			seedDraft();

			const { container, queryByRole } = render(
				<Calendar layout="list" />,
				{ registry }
			);

			expect( getMonthTitles( container ) ).toEqual( [
				'August 2025',
				'September 2025',
				'October 2025',
				'November 2025',
				'December 2025',
				'January 2026',
				'February 2026',
				'March 2026',
				'April 2026',
				'May 2026',
				'June 2026',
				'July 2026',
				'August 2026',
				'September 2026',
			] );
			expect(
				queryByRole( 'button', { name: 'Previous month' } )
			).not.toBeInTheDocument();
			expect(
				queryByRole( 'button', { name: 'Next month' } )
			).not.toBeInTheDocument();
		} );

		it( "should scroll the start date's month to the top when it opens", () => {
			seedDraft();

			const { container } = render( <Calendar layout="list" />, {
				registry,
			} );

			expect( scrolled ).toEqual( [
				[ getMonth( container, 'August 2026' ), { block: 'start' } ],
			] );
		} );

		it( 'should scroll a month to the top when the rail or the month select changes the visible month', () => {
			seedDraft();

			const { container } = render( <Calendar layout="list" />, {
				registry,
			} );

			scrolled = [];

			act( () => {
				registry
					.dispatch( CORE_FORMS )
					.setValues( FORM_DATE_RANGE_PICKER, {
						[ FORM_KEY_VISIBLE_MONTH ]: '2026-03',
					} );
			} );

			expect( scrolled ).toEqual( [
				[ getMonth( container, 'March 2026' ), { block: 'start' } ],
			] );
		} );

		it.each( [
			[
				'scroll back to the visible month when a preset that starts in it is chosen',
				{ type: 'preset', slug: 'last-28-days' },
				[ { block: 'start' } ],
			],
			[
				'not scroll when a custom range is chosen in the visible month',
				{
					type: 'custom',
					startDate: '2026-08-11',
					endDate: '2026-08-12',
				},
				[],
			],
		] )( 'should %s', ( _, selection, expectedScrolls ) => {
			seedDraft();

			render( <Calendar layout="list" />, { registry } );

			scrolled = [];

			act( () => {
				registry
					.dispatch( CORE_FORMS )
					.setValues( FORM_DATE_RANGE_PICKER, {
						[ FORM_KEY_SELECTION ]: selection,
						[ FORM_KEY_VISIBLE_MONTH ]: '2026-08',
					} );
			} );

			expect( scrolled.map( ( [ , options ] ) => options ) ).toEqual(
				expectedScrolls
			);
		} );

		it( 'should keep the start date tabbable wherever it is in the list', () => {
			// The list shows every month, so the visible month does not limit
			// which day can be tabbed to.
			seedDraft( { visibleMonth: '2026-01' } );

			const { container } = render( <Calendar layout="list" />, {
				registry,
			} );

			expect( getTabbableDay( container ) ).toHaveAccessibleName(
				'Tuesday, August 4, 2026'
			);
		} );

		it( 'should scroll the month of a day focused from the keyboard into view, without changing the visible month', () => {
			seedDraft( {
				selection: {
					type: 'custom',
					startDate: '2026-08-01',
					endDate: '2026-08-10',
				},
			} );

			const { container, getByRole } = render(
				<Calendar layout="list" />,
				{ registry }
			);

			scrolled = [];

			fireEvent.keyDown(
				getByRole( 'button', { name: 'Saturday, August 1, 2026' } ),
				{ key: 'ArrowLeft' }
			);

			expect(
				getByRole( 'button', { name: 'Friday, July 31, 2026' } )
			).toHaveFocus();
			expect( scrolled ).toEqual( [
				[ getMonth( container, 'July 2026' ), { block: 'nearest' } ],
			] );
			expect(
				registry
					.select( CORE_FORMS )
					.getValue( FORM_DATE_RANGE_PICKER, FORM_KEY_VISIBLE_MONTH )
			).toBe( '2026-08' );
		} );
	} );
} );
