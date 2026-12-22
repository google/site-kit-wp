/**
 * DateFields stories.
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
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { DateRangeSelection } from '@/js/util/dates';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import {
	FOCUS_TARGET_START_DATE,
	FORM_DATE_RANGE_PICKER,
	FORM_KEY_FOCUS_TARGET,
	FORM_KEY_SELECTION,
	FORM_KEY_START_DATE_INVALID,
	FORM_KEY_VISIBLE_MONTH,
} from './constants';
import DateFields from './DateFields';

interface StoryArgs {
	selection: DateRangeSelection;
	isStartDateInvalid?: boolean;
}

function Template( { selection, isStartDateInvalid = false }: StoryArgs ) {
	function setupRegistry( registry: WPDataRegistry ) {
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-08-20' );
		registry.dispatch( CORE_FORMS ).setValues( FORM_DATE_RANGE_PICKER, {
			[ FORM_KEY_SELECTION ]: selection,
			[ FORM_KEY_FOCUS_TARGET ]: FOCUS_TARGET_START_DATE,
			[ FORM_KEY_VISIBLE_MONTH ]: '2026-08',
			[ FORM_KEY_START_DATE_INVALID ]: isStartDateInvalid,
		} );
	}

	return (
		<WithRegistrySetup func={ setupRegistry }>
			<div
				style={ { width: 544 } }
				className="googlesitekit-date-range-picker__calendar-pane"
			>
				<DateFields />
			</div>
		</WithRegistrySetup>
	);
}

// Focuses the field in Storybook; the VRT scenario clicks it instead.
function focusStartDate() {
	document
		.querySelector< HTMLInputElement >(
			'.googlesitekit-date-range-picker__date-field input'
		)
		?.focus();
	return Promise.resolve();
}

export const Default = Template.bind( {} );
Default.storyName = 'Default';
Default.args = {
	selection: {
		type: 'custom',
		startDate: '2026-07-03',
		endDate: '2026-07-19',
	},
};
Default.scenario = {};

export const StartDateFocused = Template.bind( {} );
StartDateFocused.storyName = 'Start date, focused';
StartDateFocused.args = Default.args;
StartDateFocused.play = focusStartDate;
StartDateFocused.scenario = {
	clickSelector: '.googlesitekit-date-range-picker__date-field input',
};

export const EmptyStartDate = Template.bind( {} );
EmptyStartDate.storyName = 'Empty start date';
EmptyStartDate.args = {
	selection: {
		type: 'custom',
		startDate: '',
		endDate: '2026-07-19',
	},
};
EmptyStartDate.scenario = {};

export const InvalidStartDate = Template.bind( {} );
InvalidStartDate.storyName = 'Invalid start date';
InvalidStartDate.args = {
	...Default.args,
	isStartDateInvalid: true,
};
InvalidStartDate.scenario = {};

export default {
	title: 'Components/DateRangePicker/DateFields',
	component: DateFields,
};
