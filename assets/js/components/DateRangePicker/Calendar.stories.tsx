/**
 * Calendar stories.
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
import { ReactElement } from 'react';

/**
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { provideSiteInfo } from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import Calendar from './Calendar';
import {
	FOCUS_TARGET_START_DATE,
	FORM_DATE_RANGE_PICKER,
	FORM_KEY_FOCUS_TARGET,
	FORM_KEY_SELECTION,
	FORM_KEY_VISIBLE_MONTH,
} from './constants';

interface CalendarStoryArgs {
	setupRegistry?: ( registry: WPDataRegistry ) => void;
}

function Template( { setupRegistry = () => {} }: CalendarStoryArgs ) {
	function setupBaseRegistry( registry: WPDataRegistry ) {
		provideSiteInfo( registry, { startOfWeek: 0 } );

		registry.dispatch( CORE_USER ).setReferenceDate( '2026-09-07' );

		registry.dispatch( CORE_FORMS ).setValues( FORM_DATE_RANGE_PICKER, {
			[ FORM_KEY_SELECTION ]: {
				type: 'custom',
				startDate: '2026-08-04',
				endDate: '2026-08-20',
			},
			[ FORM_KEY_FOCUS_TARGET ]: FOCUS_TARGET_START_DATE,
			[ FORM_KEY_VISIBLE_MONTH ]: '2026-08',
		} );

		setupRegistry( registry );
	}

	return (
		<WithRegistrySetup func={ setupBaseRegistry }>
			<div
				style={ {
					maxInlineSize: '496px',
				} }
			>
				<div className="googlesitekit-date-range-picker__calendar-pane">
					<Calendar />
				</div>
			</div>
		</WithRegistrySetup>
	);
}

export const Default = Template.bind( {} );
Default.storyName = 'Default';

export const EarliestMonths = Template.bind( {} );
EarliestMonths.storyName = 'Earliest Selectable Months';
EarliestMonths.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		registry.dispatch( CORE_FORMS ).setValues( FORM_DATE_RANGE_PICKER, {
			[ FORM_KEY_VISIBLE_MONTH ]: '2025-08',
		} );
	},
};

export const WeekStartsOnMonday = Template.bind( {} );
WeekStartsOnMonday.storyName = 'Week Starts On Monday';
WeekStartsOnMonday.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideSiteInfo( registry, { startOfWeek: 1 } );
	},
};

export default {
	title: 'Components/DateRangePicker/Calendar',
	component: Calendar,
	decorators: [
		( Story: () => ReactElement ) => (
			<div className="googlesitekit-plugin">
				<Story />
			</div>
		),
	],
};
