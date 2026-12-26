/**
 * `useCalendarKeyboardNavigation` hook tests.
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
import { KeyboardEvent } from 'react';

/**
 * Internal dependencies
 */
import { actHook as act, renderHook } from '@tests/js/test-utils';
import {
	CalendarKeyboardNavigationOptions,
	useCalendarKeyboardNavigation,
} from './useCalendarKeyboardNavigation';

describe( 'useCalendarKeyboardNavigation', () => {
	let setFocusedDate: jest.Mock;
	let setVisibleMonth: jest.Mock;

	beforeEach( () => {
		setFocusedDate = jest.fn();
		setVisibleMonth = jest.fn();
	} );

	function pressKey(
		key: string,
		options: Partial< CalendarKeyboardNavigationOptions > = {},
		direction = 'ltr'
	) {
		const { result } = renderHook( () =>
			useCalendarKeyboardNavigation( {
				// Wednesday.
				focusedDate: '2026-07-15',
				setFocusedDate,
				// Two months displayed, as in the desktop layout.
				firstDisplayedMonth: '2026-07',
				lastDisplayedMonth: '2026-08',
				setVisibleMonth,
				earliestSelectableDate: '2025-08-01',
				latestSelectableDate: '2026-09-07',
				startOfWeek: 0,
				dayRefs: { current: {} },
				...options,
			} )
		);

		// The hook reads the grid's computed `direction`. jsdom only computes
		// it from an element's own inline style, not from `dir` or ancestors.
		const grid = document.createElement( 'div' );

		grid.style.direction = direction;

		const event = {
			key,
			currentTarget: grid,
			preventDefault: jest.fn(),
		} as unknown as KeyboardEvent< Element >;

		act( () => {
			result.current( event );
		} );

		return event;
	}

	it.each( [
		[ 'ArrowLeft', '2026-07-14' ],
		[ 'ArrowRight', '2026-07-16' ],
		[ 'ArrowUp', '2026-07-08' ],
		[ 'ArrowDown', '2026-07-22' ],
	] )( 'should move the focused day for %s', ( key, expected ) => {
		const event = pressKey( key );

		expect( setFocusedDate ).toHaveBeenCalledWith( expected );
		expect( event.preventDefault ).toHaveBeenCalled();
		expect( setVisibleMonth ).not.toHaveBeenCalled();
	} );

	describe( 'in a right-to-left layout', () => {
		it.each( [
			[ 'ArrowLeft', '2026-07-16' ],
			[ 'ArrowRight', '2026-07-14' ],
			[ 'ArrowUp', '2026-07-08' ],
			[ 'ArrowDown', '2026-07-22' ],
		] )( 'should move the focused day for %s', ( key, expected ) => {
			pressKey( key, {}, 'rtl' );

			expect( setFocusedDate ).toHaveBeenCalledWith( expected );
		} );
	} );

	it.each( [
		[ 'PageUp', '2026-06-15' ],
		[ 'PageDown', '2026-08-15' ],
	] )( 'should move the focused day by a month for %s', ( key, expected ) => {
		pressKey( key );

		expect( setFocusedDate ).toHaveBeenCalledWith( expected );
	} );

	it( 'should clamp into a shorter month when moving by a month', () => {
		pressKey( 'PageUp', { focusedDate: '2026-07-31' } );

		expect( setFocusedDate ).toHaveBeenCalledWith( '2026-06-30' );
	} );

	it.each( [
		[ 'Home', 0, '2026-07-12' ],
		[ 'End', 0, '2026-07-18' ],
		[ 'Home', 1, '2026-07-13' ],
		[ 'End', 1, '2026-07-19' ],
	] )(
		'should move to the edge of the week for %s with a start of week of %d',
		( key, startOfWeek, expected ) => {
			pressKey( key, { startOfWeek } );

			expect( setFocusedDate ).toHaveBeenCalledWith( expected );
		}
	);

	it( 'should clamp a move past the latest selectable date to that date', () => {
		pressKey( 'ArrowDown', {
			focusedDate: '2026-09-03',
			firstDisplayedMonth: '2026-08',
			lastDisplayedMonth: '2026-09',
		} );

		expect( setFocusedDate ).toHaveBeenCalledWith( '2026-09-07' );
	} );

	it( 'should clamp a move before the earliest selectable date to that date', () => {
		pressKey( 'PageUp', {
			focusedDate: '2025-08-20',
			firstDisplayedMonth: '2025-08',
			lastDisplayedMonth: '2025-09',
		} );

		expect( setFocusedDate ).toHaveBeenCalledWith( '2025-08-01' );
		expect( setVisibleMonth ).not.toHaveBeenCalled();
	} );

	it( 'should bring an earlier month into view on the left', () => {
		pressKey( 'ArrowLeft', { focusedDate: '2026-07-01' } );

		expect( setFocusedDate ).toHaveBeenCalledWith( '2026-06-30' );
		expect( setVisibleMonth ).toHaveBeenCalledWith( '2026-06' );
	} );

	it( 'should bring a later month into view on the right', () => {
		pressKey( 'PageDown', { focusedDate: '2026-08-10' } );

		expect( setFocusedDate ).toHaveBeenCalledWith( '2026-09-07' );
		expect( setVisibleMonth ).toHaveBeenCalledWith( '2026-08' );
	} );

	describe( 'with one month displayed', () => {
		const oneMonth = {
			firstDisplayedMonth: '2026-07',
			lastDisplayedMonth: '2026-07',
		};

		it( 'should display the previous month when moving before it', () => {
			pressKey( 'ArrowLeft', { ...oneMonth, focusedDate: '2026-07-01' } );

			expect( setFocusedDate ).toHaveBeenCalledWith( '2026-06-30' );
			expect( setVisibleMonth ).toHaveBeenCalledWith( '2026-06' );
		} );

		it( 'should display the next month when moving past it', () => {
			pressKey( 'ArrowRight', {
				...oneMonth,
				focusedDate: '2026-07-31',
			} );

			expect( setFocusedDate ).toHaveBeenCalledWith( '2026-08-01' );
			expect( setVisibleMonth ).toHaveBeenCalledWith( '2026-08' );
		} );
	} );

	describe( 'with every selectable month displayed', () => {
		const everyMonth = {
			firstDisplayedMonth: '2025-08',
			lastDisplayedMonth: '2026-09',
		};

		it.each( [
			[ 'ArrowLeft', '2026-07-01', '2026-06-30' ],
			[ 'PageDown', '2026-07-15', '2026-08-15' ],
			[ 'PageUp', '2026-07-15', '2026-06-15' ],
		] )(
			'should move the focused day for %s without changing the displayed months',
			( key, focusedDate, expected ) => {
				pressKey( key, { ...everyMonth, focusedDate } );

				expect( setFocusedDate ).toHaveBeenCalledWith( expected );
				expect( setVisibleMonth ).not.toHaveBeenCalled();
			}
		);
	} );

	it( 'should focus the new day and report the move', () => {
		const onFocusMove = jest.fn();
		const day = document.createElement( 'button' );

		document.body.appendChild( day );

		// Moving past the latest selectable date stays on the focused day, so
		// the day is focused straight away.
		pressKey( 'ArrowRight', {
			focusedDate: '2026-09-07',
			firstDisplayedMonth: '2026-08',
			lastDisplayedMonth: '2026-09',
			dayRefs: { current: { '2026-09-07': day } },
			onFocusMove,
		} );

		expect( day ).toHaveFocus();
		expect( onFocusMove ).toHaveBeenCalledWith( '2026-09-07' );

		day.remove();
	} );

	it( 'should ignore other keys', () => {
		const event = pressKey( 'Enter' );

		expect( setFocusedDate ).not.toHaveBeenCalled();
		expect( event.preventDefault ).not.toHaveBeenCalled();
	} );
} );
