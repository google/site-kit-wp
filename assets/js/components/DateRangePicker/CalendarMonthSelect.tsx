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
import { useCallback, useState } from '@wordpress/element';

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
	);
};

export default CalendarMonthSelect;
