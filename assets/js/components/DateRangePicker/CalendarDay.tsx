/**
 * CalendarDay component.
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
import classnames from 'classnames';
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import Typography from '@/js/components/Typography';
import { SIZE_SMALL, TYPE_BODY } from '@/js/components/Typography/constants';
import { formatDate, stringToDate } from '@/js/util/dates';
import { dayFormat } from '@/js/util/i18n';

export interface CalendarDayProps {
	date: string;
	dayRef: ( date: string, element: HTMLButtonElement | null ) => void;
	isDisabled: boolean;
	isFocused: boolean;
	isToday: boolean;
}

const CalendarDay: FC< CalendarDayProps > = ( {
	date,
	dayRef,
	isDisabled,
	isFocused,
	isToday,
} ) => {
	let label = formatDate( date, {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
		year: 'numeric',
	} );

	if ( isToday ) {
		label = sprintf(
			/* translators: %s: full date of the current day, e.g. "Monday, September 7, 2026". */
			__( '%s, Today', 'google-site-kit' ),
			label
		);
	}

	if ( isDisabled ) {
		label = sprintf(
			/* translators: %s: full date of a day that cannot be selected, e.g. "Monday, September 7, 2026". */
			__( '%s, Unavailable', 'google-site-kit' ),
			label
		);
	}

	const day = dayFormat( stringToDate( date ), 'numeric' );

	return (
		<div className="googlesitekit-calendar__day-cell" role="gridcell">
			<button
				aria-current={ isToday ? 'date' : undefined }
				aria-label={ label }
				className={ classnames( 'googlesitekit-calendar__day', {
					'googlesitekit-calendar__day--today': isToday,
				} ) }
				disabled={ isDisabled }
				ref={ ( element ) => dayRef( date, element ) }
				tabIndex={ isFocused ? 0 : -1 }
				type="button"
			>
				<Typography size={ SIZE_SMALL } type={ TYPE_BODY }>
					{ day }
				</Typography>
			</button>
		</div>
	);
};

export default CalendarDay;
