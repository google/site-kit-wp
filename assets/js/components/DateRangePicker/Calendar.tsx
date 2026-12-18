/**
 * Calendar component.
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
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { useCallback, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	getMonthEnd,
	resolveDateRangeSelection,
	shiftMonth,
} from '@/js/util/dates';
import CalendarMonth from './CalendarMonth';
import { FOCUS_TARGET_END_DATE } from './constants';
import { useCalendarKeyboardNavigation } from './useCalendarKeyboardNavigation';
import { useDraftDates } from './useDraftDates';

const Calendar: FC = () => {
	const {
		visibleMonth: draftVisibleMonth,
		setVisibleMonth,
		selection,
		focusTarget,
	} = useDraftDates();

	const referenceDate = useSelect(
		( select: Select ) => select( CORE_USER ).getReferenceDate(),
		[]
	) as string;

	const earliestSelectableDate = useSelect(
		( select: Select ) => select( CORE_USER ).getEarliestSelectableDate(),
		[]
	) as string;

	const latestSelectableDate = useSelect(
		( select: Select ) => select( CORE_USER ).getLatestSelectableDate(),
		[]
	) as string;

	const selectableMonths = useSelect(
		( select: Select ) => select( CORE_USER ).getSelectableCalendarMonths(),
		[]
	) as string[];

	const startOfWeek = useSelect(
		( select: Select ) => select( CORE_SITE ).getStartOfWeek(),
		[]
	) as number | undefined;

	// Without a start date to show, put the current month on the right.
	const visibleMonth =
		draftVisibleMonth || shiftMonth( referenceDate.slice( 0, 7 ), -1 );

	const rightMonth = shiftMonth( visibleMonth, 1 );

	const [ focusedDate, setFocusedDate ] = useState( () => {
		if ( ! selection ) {
			return referenceDate;
		}

		const { startDate, endDate } = resolveDateRangeSelection(
			selection,
			referenceDate
		);

		return focusTarget === FOCUS_TARGET_END_DATE && endDate
			? endDate
			: startDate;
	} );

	// Keep one day tabbable: a focused day outside the visible months, or
	// outside the selectable window, moves to the nearest day that is in both.
	const firstVisibleDate = `${ visibleMonth }-01`;
	const lastVisibleDate = getMonthEnd( `${ rightMonth }-01` );

	const firstFocusableDate =
		firstVisibleDate > earliestSelectableDate
			? firstVisibleDate
			: earliestSelectableDate;

	const lastFocusableDate =
		lastVisibleDate < latestSelectableDate
			? lastVisibleDate
			: latestSelectableDate;

	let activeDate = focusedDate;

	if ( activeDate < firstFocusableDate ) {
		activeDate = firstFocusableDate;
	} else if ( activeDate > lastFocusableDate ) {
		activeDate = lastFocusableDate;
	}

	const dayRefs = useRef< Record< string, HTMLButtonElement | null > >( {} );

	const setDayRef = useCallback(
		( date: string, element: HTMLButtonElement | null ) => {
			dayRefs.current[ date ] = element;
		},
		[]
	);

	const onClickNext = useCallback( () => {
		setVisibleMonth( shiftMonth( visibleMonth, 1 ) );
	}, [ setVisibleMonth, visibleMonth ] );

	const onClickPrevious = useCallback( () => {
		setVisibleMonth( shiftMonth( visibleMonth, -1 ) );
	}, [ setVisibleMonth, visibleMonth ] );

	const onKeyDown = useCalendarKeyboardNavigation( {
		focusedDate: activeDate,
		setFocusedDate,
		visibleMonth,
		setVisibleMonth,
		earliestSelectableDate,
		latestSelectableDate,
		startOfWeek: startOfWeek ?? 0,
		dayRefs,
	} );

	const sharedProps = {
		dayRef: setDayRef,
		earliestSelectableDate,
		focusedDate: activeDate,
		latestSelectableDate,
		onKeyDown,
		referenceDate,
		startOfWeek: startOfWeek ?? 0,
	};

	return (
		<div className="googlesitekit-calendar">
			<CalendarMonth
				{ ...sharedProps }
				month={ visibleMonth }
				navigation={ {
					direction: 'previous',
					isDisabled: ! selectableMonths.includes(
						shiftMonth( visibleMonth, -1 )
					),
					label: __( 'Previous month', 'google-site-kit' ),
					onClick: onClickPrevious,
				} }
			/>
			<CalendarMonth
				{ ...sharedProps }
				month={ rightMonth }
				navigation={ {
					direction: 'next',
					isDisabled: ! selectableMonths.includes(
						shiftMonth( visibleMonth, 2 )
					),
					label: __( 'Next month', 'google-site-kit' ),
					onClick: onClickNext,
				} }
			/>
		</div>
	);
};

export default Calendar;
