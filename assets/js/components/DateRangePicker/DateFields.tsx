/**
 * DateFields component.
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
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { resolveDateRangeSelection } from '@/js/util/dates';
import { FOCUS_TARGET_END_DATE, FOCUS_TARGET_START_DATE } from './constants';
import DateField from './DateField';
import { useDraftDates } from './useDraftDates';

const DateFields: FC = () => {
	const { selection } = useDraftDates();

	const referenceDate = useSelect(
		( select: Select ) => select( CORE_USER ).getReferenceDate(),
		[]
	) as string;

	const { startDate, endDate } = selection
		? resolveDateRangeSelection( selection, referenceDate )
		: { startDate: '', endDate: '' };

	return (
		<div className="googlesitekit-date-range-picker__date-fields">
			<DateField
				label={ __( 'Start date', 'google-site-kit' ) }
				value={ startDate }
				endpoint={ FOCUS_TARGET_START_DATE }
			/>
			<span
				className="googlesitekit-date-range-picker__date-fields-separator"
				aria-hidden="true"
			>
				–
			</span>
			<DateField
				label={ __( 'End date', 'google-site-kit' ) }
				value={ endDate }
				endpoint={ FOCUS_TARGET_END_DATE }
			/>
		</div>
	);
};

export default DateFields;
