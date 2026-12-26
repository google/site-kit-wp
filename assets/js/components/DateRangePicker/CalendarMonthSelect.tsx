/**
 * CalendarMonthSelect component.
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

/**
 * Internal dependencies
 */
import { Option, Select } from 'googlesitekit-components';
import { Select as DataSelect, useSelect } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { formatDate } from '@/js/util/dates';
import {
	DATE_RANGE_PICKER_MONTH_OPTION_CLASS,
	FOCUS_TARGET_START_DATE,
} from './constants';
import { useDraftDates } from './useDraftDates';
import { getOpenMonthMenu } from './utils';

const SELECT_TRIGGER_SELECTOR = '.mdc-select__selected-text';

function getMonthLabel( month: string ) {
	return formatDate( `${ month }-01`, { month: 'long', day: undefined } );
}

const CalendarMonthSelect: FC = () => {
	const { selection, setSelection, setFocusTarget, setVisibleMonth } =
		useDraftDates();

	const months = useSelect(
		( select: DataSelect ) =>
			select( CORE_USER ).getSelectableCalendarMonths(),
		[]
	) as string[];

	// The shown month only changes when the user chooses one, so the select
	// keeps showing it when the draft later becomes a preset or custom range.
	const [ shownMonth, setShownMonth ] = useState< string >( () =>
		selection?.type === 'calendarMonth' ? selection.month : months[ 0 ]
	);

	const wrapperRef = useRef< HTMLDivElement >( null );

	// The select opens its menu when it is pressed, and the menu closes on a
	// click outside it once it has finished opening. A long press ends with
	// its click after that, so keep that click from reaching the menu, which
	// listens on the window.
	useEffect( () => {
		const wrapper = wrapperRef.current;
		let isOpeningPress = false;

		function onPointerDown( event: Event ) {
			isOpeningPress =
				!! ( event.target as Element ).closest(
					SELECT_TRIGGER_SELECTOR
				) && ! getOpenMonthMenu();
		}

		function onClick( event: Event ) {
			if ( isOpeningPress ) {
				isOpeningPress = false;
				event.stopPropagation();
			}
		}

		wrapper?.addEventListener( 'pointerdown', onPointerDown );
		wrapper?.addEventListener( 'click', onClick );

		return () => {
			wrapper?.removeEventListener( 'pointerdown', onPointerDown );
			wrapper?.removeEventListener( 'click', onClick );
		};
	}, [] );

	// The menu does not move with the panel when the page scrolls or the
	// window is resized, so close it instead. Scrolling the menu's own list
	// keeps it open.
	useEffect( () => {
		function closeMenu( event: Event ) {
			const menu = getOpenMonthMenu();

			if (
				! menu ||
				( event.target instanceof Node &&
					menu.contains( event.target ) )
			) {
				return;
			}

			// Move focus out of the menu first, so the panel's focus trap
			// does not send it to the first preset.
			if ( menu.contains( menu.ownerDocument.activeElement ) ) {
				wrapperRef.current
					?.querySelector< HTMLDivElement >( SELECT_TRIGGER_SELECTOR )
					?.focus();
			}

			// The menu closes on a click outside it.
			document.body.click();
		}

		global.addEventListener( 'scroll', closeMenu, true );
		global.addEventListener( 'resize', closeMenu );

		return () => {
			global.removeEventListener( 'scroll', closeMenu, true );
			global.removeEventListener( 'resize', closeMenu );
		};
	}, [] );

	const onEnhancedChange = useCallback(
		// eslint-disable-next-line sitekit/acronym-case -- Native DOM type name.
		( _index: number, item: HTMLElement ) => {
			const month = item.dataset.value;

			if ( ! month ) {
				return;
			}

			setShownMonth( month );
			setSelection( { type: 'calendarMonth', month } );
			setFocusTarget( FOCUS_TARGET_START_DATE );
			setVisibleMonth( month );
		},
		[ setSelection, setFocusTarget, setVisibleMonth ]
	);

	return (
		<div
			ref={ wrapperRef }
			className="googlesitekit-date-range-picker__month-select-sizer"
			// The menu is rendered outside the panel, so give the styles every
			// label, one per line, to size the select to the widest.
			data-month-labels={ months.map( getMonthLabel ).join( '\n' ) }
		>
			<Select
				id="googlesitekit-date-range-picker-month-select"
				className="googlesitekit-date-range-picker__month-select"
				helperText={ null }
				value={ shownMonth }
				onEnhancedChange={ onEnhancedChange }
				enhanced
				outlined
			>
				{ months.map( ( month ) => (
					<Option
						key={ month }
						value={ month }
						className={ DATE_RANGE_PICKER_MONTH_OPTION_CLASS }
					>
						{ getMonthLabel( month ) }
					</Option>
				) ) }
			</Select>
		</div>
	);
};

export default CalendarMonthSelect;
