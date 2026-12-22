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
import {
	Select as DataSelect,
	useDispatch,
	useSelect,
} from 'googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { formatDate } from '@/js/util/dates';
import {
	DATE_RANGE_PICKER_MONTH_OPTION_CLASS,
	FOCUS_TARGET_START_DATE,
	FORM_DATE_RANGE_PICKER,
	FORM_KEY_END_DATE_INVALID,
	FORM_KEY_FOCUS_TARGET,
	FORM_KEY_SELECTION,
	FORM_KEY_START_DATE_INVALID,
	FORM_KEY_VISIBLE_MONTH,
} from './constants';
import { useDraftDates } from './useDraftDates';
import { getMonthMenu } from './utils';

const CalendarMonthSelect: FC = () => {
	const { selection } = useDraftDates();
	const { setValues } = useDispatch( CORE_FORMS );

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
					'.mdc-select__selected-text'
				) &&
				! getMonthMenu()?.classList.contains(
					'mdc-menu-surface--open'
				);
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
			const menu = getMonthMenu();

			if (
				! menu?.classList.contains( 'mdc-menu-surface--open' ) ||
				( event.target instanceof Node &&
					menu.contains( event.target ) )
			) {
				return;
			}

			// Move focus out of the menu first, so the panel's focus trap
			// does not send it to the first preset.
			if ( menu.contains( menu.ownerDocument.activeElement ) ) {
				(
					wrapperRef.current?.querySelector(
						'.mdc-select__selected-text'
					) as HTMLDivElement | null
				 )?.focus();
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
			setValues( FORM_DATE_RANGE_PICKER, {
				[ FORM_KEY_SELECTION ]: { type: 'calendarMonth', month },
				[ FORM_KEY_FOCUS_TARGET ]: FOCUS_TARGET_START_DATE,
				[ FORM_KEY_VISIBLE_MONTH ]: month,
				[ FORM_KEY_START_DATE_INVALID ]: false,
				[ FORM_KEY_END_DATE_INVALID ]: false,
			} );
		},
		[ setValues ]
	);

	return (
		<div ref={ wrapperRef }>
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
						{ formatDate( `${ month }-01`, {
							month: 'long',
							day: undefined,
						} ) }
					</Option>
				) ) }
			</Select>
		</div>
	);
};

export default CalendarMonthSelect;
