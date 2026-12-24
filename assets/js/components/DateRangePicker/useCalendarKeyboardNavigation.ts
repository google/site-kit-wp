/**
 * `useCalendarKeyboardNavigation` hook.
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
import { KeyboardEvent, MutableRefObject } from 'react';

/**
 * WordPress dependencies
 */
import { useCallback, useEffect, useRef } from '@wordpress/element';

/**
 * Internal dependencies
 */
import {
	addDays,
	addMonths,
	getMonthsInRange,
	getWeekStart,
	shiftMonth,
} from '@/js/util/dates';

export interface CalendarKeyboardNavigationOptions {
	focusedDate: string;
	setFocusedDate: ( date: string ) => void;
	firstDisplayedMonth: string;
	lastDisplayedMonth: string;
	setVisibleMonth: ( month: string ) => void;
	earliestSelectableDate: string;
	latestSelectableDate: string;
	startOfWeek: number;
	dayRefs: MutableRefObject< Record< string, HTMLButtonElement | null > >;
	onFocusMove?: ( date: string ) => void;
}

/**
 * Gets the date a key moves the focused day to, before clamping.
 *
 * @since n.e.x.t
 *
 * @param {string} key         The `KeyboardEvent.key` value.
 * @param {string} date        The focused date, as `YYYY-MM-DD`.
 * @param {number} startOfWeek Day the week starts on, from 0 (Sunday) to 6 (Saturday).
 * @param {string} direction   The grid's CSS `direction`: `ltr` or `rtl`.
 * @return {string|null} The new date, or `null` when the key does not move the focus.
 */
function getMovedDate(
	key: string,
	date: string,
	startOfWeek: number,
	direction: string
): string | null {
	// Left and Right follow the direction the days are laid out in, so in a
	// right-to-left grid Left moves to the next day.
	const leftDays = direction === 'rtl' ? 1 : -1;

	switch ( key ) {
		case 'ArrowLeft':
			return addDays( date, leftDays );
		case 'ArrowRight':
			return addDays( date, -leftDays );
		case 'ArrowUp':
			return addDays( date, -7 );
		case 'ArrowDown':
			return addDays( date, 7 );
		case 'PageUp':
			return addMonths( date, -1 );
		case 'PageDown':
			return addMonths( date, 1 );
		case 'Home':
			return getWeekStart( date, startOfWeek );
		case 'End':
			return addDays( getWeekStart( date, startOfWeek ), 6 );
		default:
			return null;
	}
}

/**
 * Moves the focused day of the calendar grids in response to the keyboard.
 *
 * Arrow keys move by a day or a week, with Left and Right mirrored in a
 * right-to-left layout, Page Up and Page Down by a month, and
 * Home and End to the start and end of the week. The new day is kept within
 * the selectable window, brought into view, and focused. When it falls outside
 * the displayed months, the displayed months move so that it is the first or
 * last of them.
 *
 * @since n.e.x.t
 *
 * @param {Object}   options                        Navigation options.
 * @param {string}   options.focusedDate            The focused date, as `YYYY-MM-DD`.
 * @param {Function} options.setFocusedDate         Sets the focused date.
 * @param {string}   options.firstDisplayedMonth    The first month displayed, as `YYYY-MM`.
 * @param {string}   options.lastDisplayedMonth     The last month displayed, as `YYYY-MM`.
 * @param {Function} options.setVisibleMonth        Sets the first month displayed.
 * @param {string}   options.earliestSelectableDate First day of the selectable window, as `YYYY-MM-DD`.
 * @param {string}   options.latestSelectableDate   Last day of the selectable window, as `YYYY-MM-DD`.
 * @param {number}   options.startOfWeek            Day the week starts on, from 0 (Sunday) to 6 (Saturday).
 * @param {Object}   options.dayRefs                Ref holding the day buttons, keyed by date.
 * @param {Function} [options.onFocusMove]          Called with the new date after its day is focused.
 * @return {Function} A keydown handler for the day grids.
 */
export function useCalendarKeyboardNavigation( {
	focusedDate,
	setFocusedDate,
	firstDisplayedMonth,
	lastDisplayedMonth,
	setVisibleMonth,
	earliestSelectableDate,
	latestSelectableDate,
	startOfWeek,
	dayRefs,
	onFocusMove,
}: CalendarKeyboardNavigationOptions ): (
	event: KeyboardEvent< Element >
) => void {
	const pendingFocusDateRef = useRef< string | null >( null );

	const focusDay = useCallback(
		( date: string ) => {
			pendingFocusDateRef.current = null;
			dayRefs.current[ date ]?.focus();
			onFocusMove?.( date );
		},
		[ dayRefs, onFocusMove ]
	);

	// Focus the new day once it has rendered, which can be in a new month.
	useEffect( () => {
		const date = pendingFocusDateRef.current;

		if ( date && date === focusedDate ) {
			focusDay( date );
		}
	}, [ focusedDate, firstDisplayedMonth, focusDay ] );

	return useCallback(
		( event: KeyboardEvent< Element > ) => {
			// Read the direction the grid is laid out in, which follows the
			// page's `dir` attribute.
			const { direction } = global.getComputedStyle(
				event.currentTarget
			);

			const movedDate = getMovedDate(
				event.key,
				focusedDate,
				startOfWeek,
				direction
			);

			if ( ! movedDate ) {
				return;
			}

			event.preventDefault();

			// The selectable window has no gaps, so clamping to its nearest edge
			// lands on the first selectable day in the direction of the move.
			let newDate = movedDate;

			if ( newDate < earliestSelectableDate ) {
				newDate = earliestSelectableDate;
			} else if ( newDate > latestSelectableDate ) {
				newDate = latestSelectableDate;
			}

			const newMonth = newDate.slice( 0, 7 );

			// Bring the new day's month in at the edge it was moved past,
			// keeping the same number of months displayed.
			if ( newMonth < firstDisplayedMonth ) {
				setVisibleMonth( newMonth );
			} else if ( newMonth > lastDisplayedMonth ) {
				const monthsAfterFirst =
					getMonthsInRange(
						`${ firstDisplayedMonth }-01`,
						`${ lastDisplayedMonth }-01`
					).length - 1;

				setVisibleMonth( shiftMonth( newMonth, -monthsAfterFirst ) );
			}

			pendingFocusDateRef.current = newDate;
			setFocusedDate( newDate );

			// The day may already be focused state-wise, in which case no
			// re-render runs the effect above.
			if ( newDate === focusedDate ) {
				focusDay( newDate );
			}
		},
		[
			focusedDate,
			startOfWeek,
			earliestSelectableDate,
			latestSelectableDate,
			firstDisplayedMonth,
			lastDisplayedMonth,
			setVisibleMonth,
			setFocusedDate,
			focusDay,
		]
	);
}
