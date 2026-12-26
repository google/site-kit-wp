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
import { useCallback, useEffect, useRef, useState } from '@wordpress/element';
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
import CalendarMonth, { CalendarMonthNavigation } from './CalendarMonth';
import { FOCUS_TARGET_END_DATE } from './constants';
import { useCalendarKeyboardNavigation } from './useCalendarKeyboardNavigation';
import { useDraftDates } from './useDraftDates';

export interface CalendarProps {
	layout?: 'list' | 'columns';
	columns?: number;
}

const Calendar: FC< CalendarProps > = ( {
	layout = 'columns',
	columns = 2,
} ) => {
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

	// Without a start date to show, show the current month in the last column.
	const visibleMonth =
		draftVisibleMonth ||
		shiftMonth(
			referenceDate.slice( 0, 7 ),
			layout === 'columns' ? 1 - columns : 0
		);

	const displayedMonths =
		layout === 'list'
			? // The selector lists the newest month first.
			  [ ...selectableMonths ].reverse()
			: Array.from( { length: columns }, ( _, index ) =>
					shiftMonth( visibleMonth, index )
			  );

	const firstDisplayedMonth = displayedMonths[ 0 ];
	const lastDisplayedMonth = displayedMonths[ displayedMonths.length - 1 ];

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

	// Keep one day tabbable: a focused day outside the displayed months, or
	// outside the selectable window, moves to the nearest day that is in both.
	const firstVisibleDate = `${ firstDisplayedMonth }-01`;
	const lastVisibleDate = getMonthEnd( `${ lastDisplayedMonth }-01` );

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

	const monthRefs = useRef< Record< string, HTMLDivElement | null > >( {} );

	const setMonthRef = useCallback(
		( month: string, element: HTMLDivElement | null ) => {
			monthRefs.current[ month ] = element;
		},
		[]
	);

	const scrolledMonthRef = useRef< string | null >( null );

	// In the list, show the start date's month at the top of the pane when the
	// panel opens, and when the rail or the month select changes the range. The
	// new range can start in the same month, which the user may have scrolled
	// away from. A custom range only scrolls the list if it changes the month.
	useEffect( () => {
		if ( layout !== 'list' ) {
			scrolledMonthRef.current = null;
			return;
		}

		if (
			scrolledMonthRef.current === visibleMonth &&
			selection?.type === 'custom'
		) {
			return;
		}

		scrolledMonthRef.current = visibleMonth;
		monthRefs.current[ visibleMonth ]?.scrollIntoView( {
			block: 'start',
		} );
	}, [ layout, visibleMonth, selection ] );

	// Every month is displayed in the list, so moving the focus scrolls instead
	// of changing the displayed months.
	const onFocusMove = useCallback(
		( date: string ) => {
			if ( layout === 'list' ) {
				monthRefs.current[ date.slice( 0, 7 ) ]?.scrollIntoView( {
					block: 'nearest',
				} );
			}
		},
		[ layout ]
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
		firstDisplayedMonth,
		lastDisplayedMonth,
		setVisibleMonth,
		earliestSelectableDate,
		latestSelectableDate,
		startOfWeek: startOfWeek ?? 0,
		dayRefs,
		onFocusMove,
	} );

	const previousNavigation: CalendarMonthNavigation = {
		direction: 'previous',
		isDisabled: ! selectableMonths.includes(
			shiftMonth( firstDisplayedMonth, -1 )
		),
		label: __( 'Previous month', 'google-site-kit' ),
		onClick: onClickPrevious,
	};

	const nextNavigation: CalendarMonthNavigation = {
		direction: 'next',
		isDisabled: ! selectableMonths.includes(
			shiftMonth( lastDisplayedMonth, 1 )
		),
		label: __( 'Next month', 'google-site-kit' ),
		onClick: onClickNext,
	};

	function getNavigation( month: string ) {
		if ( layout === 'list' ) {
			return [];
		}

		return [
			...( month === firstDisplayedMonth ? [ previousNavigation ] : [] ),
			...( month === lastDisplayedMonth ? [ nextNavigation ] : [] ),
		];
	}

	const sharedProps = {
		dayRef: setDayRef,
		earliestSelectableDate,
		focusedDate: activeDate,
		latestSelectableDate,
		monthRef: setMonthRef,
		onKeyDown,
		referenceDate,
		startOfWeek: startOfWeek ?? 0,
	};

	return (
		<div
			className={ `googlesitekit-calendar googlesitekit-calendar--${ layout }` }
		>
			{ displayedMonths.map( ( month ) => (
				<CalendarMonth
					{ ...sharedProps }
					key={ month }
					month={ month }
					navigation={ getNavigation( month ) }
				/>
			) ) }
		</div>
	);
};

export default Calendar;
