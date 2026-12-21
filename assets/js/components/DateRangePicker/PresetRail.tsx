/**
 * PresetRail component.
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
import { useInstanceId } from '@wordpress/compose';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	getAvailableDateRanges,
	resolveDateRangeSelection,
} from '@/js/util/dates';
import CalendarMonthSelect from './CalendarMonthSelect';
import { DATE_PICKER_PRESET_SLUGS, FOCUS_TARGET_START_DATE } from './constants';
import PresetRailItem from './PresetRailItem';
import { useDraftDates } from './useDraftDates';
import { getActiveRailSection } from './utils';

const PresetRail: FC = () => {
	const { selection, setSelection, setFocusTarget, setVisibleMonth } =
		useDraftDates();

	const referenceDate = useSelect(
		( select: Select ) => select( CORE_USER ).getReferenceDate(),
		[]
	) as string;

	const calendarMonthLabelID = `googlesitekit-date-range-picker-calendar-month-${ useInstanceId(
		PresetRail
	) }`;

	const activeSection = getActiveRailSection( selection, referenceDate );
	const dateRanges = getAvailableDateRanges();

	function selectPreset( slug: typeof DATE_PICKER_PRESET_SLUGS[ number ] ) {
		const { startDate } = resolveDateRangeSelection(
			{ type: 'preset', slug },
			referenceDate
		);

		setSelection( { type: 'preset', slug } );
		setFocusTarget( FOCUS_TARGET_START_DATE );
		setVisibleMonth( startDate.slice( 0, 7 ) );
	}

	return (
		<div className="googlesitekit-date-range-picker__rail-sections">
			<div className="googlesitekit-date-range-picker__rail-section">
				{ DATE_PICKER_PRESET_SLUGS.map( ( slug ) => (
					<PresetRailItem
						key={ slug }
						label={ dateRanges[ slug ].label }
						isActive={ activeSection === slug }
						onClick={ () => selectPreset( slug ) }
					/>
				) ) }
			</div>
			<div className="googlesitekit-date-range-picker__rail-section">
				<PresetRailItem
					id={ calendarMonthLabelID }
					label={ __( 'Calendar month', 'google-site-kit' ) }
					isActive={ activeSection === 'calendarMonth' }
				/>
				<div
					className="googlesitekit-date-range-picker__month-select-wrapper"
					role="group"
					aria-labelledby={ calendarMonthLabelID }
				>
					<CalendarMonthSelect />
				</div>
			</div>
			<div className="googlesitekit-date-range-picker__rail-section">
				<PresetRailItem
					label={ __( 'Custom', 'google-site-kit' ) }
					isActive={ activeSection === 'custom' }
				/>
			</div>
		</div>
	);
};

export default PresetRail;
