/**
 * CalendarMonth component.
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
import classNames from 'classnames';
import { chunk } from 'lodash';
import { FC, KeyboardEvent } from 'react';

/**
 * WordPress dependencies
 */
import { useInstanceId } from '@wordpress/compose';

/**
 * Internal dependencies
 */
import Typography from '@/js/components/Typography';
import {
	SIZE_MEDIUM,
	SIZE_SMALL,
	TYPE_BODY,
	TYPE_LABEL,
} from '@/js/components/Typography/constants';
import { Button } from '@/js/googlesitekit-components';
import { formatDate, getCalendarDays, getWeekdayLabels } from '@/js/util/dates';
import CalendarChevron from '@/svg/icons/calendar-chevron.svg';
import CalendarDay from './CalendarDay';

export interface CalendarMonthNavigation {
	direction: 'previous' | 'next';
	label: string;
	isDisabled: boolean;
	onClick: () => void;
}

export interface CalendarMonthProps {
	month: string;
	referenceDate: string;
	earliestSelectableDate: string;
	latestSelectableDate: string;
	focusedDate: string;
	startOfWeek: number;
	navigation?: CalendarMonthNavigation[];
	dayRef: ( date: string, element: HTMLButtonElement | null ) => void;
	monthRef?: ( month: string, element: HTMLDivElement | null ) => void;
	onKeyDown: ( event: KeyboardEvent< Element > ) => void;
}

const CalendarMonth: FC< CalendarMonthProps > = ( {
	month,
	referenceDate,
	earliestSelectableDate,
	latestSelectableDate,
	focusedDate,
	startOfWeek,
	navigation = [],
	dayRef,
	monthRef,
	onKeyDown,
} ) => {
	const titleID = `googlesitekit-calendar-month-${ useInstanceId(
		CalendarMonth
	) }`;

	const weeks = chunk( getCalendarDays( month, startOfWeek ), 7 );

	function renderNavigation(
		direction: CalendarMonthNavigation[ 'direction' ]
	) {
		const control = navigation.find(
			( { direction: controlDirection } ) =>
				controlDirection === direction
		);

		if ( ! control ) {
			return null;
		}

		return (
			<Button
				aria-label={ control.label }
				// @ts-expect-error - The `Button` component is not typed yet.
				className={ classNames(
					'googlesitekit-calendar__month-nav',
					`googlesitekit-calendar__month-nav--${ control.direction }`
				) }
				disabled={ control.isDisabled }
				icon={ <CalendarChevron height="20" width="20" /> }
				onClick={ control.onClick }
				hideTooltipTitle
				text
			/>
		);
	}

	return (
		<div
			className="googlesitekit-calendar__month"
			ref={ ( element ) => monthRef?.( month, element ) }
		>
			<div className="googlesitekit-calendar__month-header">
				{ renderNavigation( 'previous' ) }
				<Typography
					as="h3"
					className="googlesitekit-calendar__month-title"
					id={ titleID }
					size={ SIZE_MEDIUM }
					type={ TYPE_LABEL }
				>
					{ formatDate( `${ month }-01`, {
						month: 'long',
						day: undefined,
					} ) }
				</Typography>
				{ renderNavigation( 'next' ) }
			</div>
			<div
				aria-labelledby={ titleID }
				className="googlesitekit-calendar__day-grid"
				onKeyDown={ onKeyDown }
				role="grid"
				tabIndex={ -1 }
			>
				<div className="googlesitekit-calendar__weekday-row" role="row">
					{ getWeekdayLabels( referenceDate, startOfWeek ).map(
						( { short, long } ) => (
							<Typography
								aria-label={ long }
								as="div"
								className="googlesitekit-calendar__weekday"
								key={ long }
								role="columnheader"
								size={ SIZE_SMALL }
								type={ TYPE_BODY }
							>
								{ short }
							</Typography>
						)
					) }
				</div>
				{ weeks.map( ( week ) => (
					<div
						className="googlesitekit-calendar__week"
						key={ week.find( Boolean ) }
						role="row"
					>
						{ week.map( ( date, index ) =>
							date ? (
								<CalendarDay
									key={ date }
									date={ date }
									isDisabled={
										date < earliestSelectableDate ||
										date > latestSelectableDate
									}
									isToday={ date === referenceDate }
									isFocused={ date === focusedDate }
									dayRef={ dayRef }
								/>
							) : (
								<div
									key={ `empty-${ index }` }
									className="googlesitekit-calendar__day-cell"
									role="gridcell"
								/>
							)
						) }
					</div>
				) ) }
			</div>
		</div>
	);
};

export default CalendarMonth;
