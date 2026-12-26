/**
 * DateRangePickerPanel stories.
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
import { ReactElement, ReactNode } from 'react';

/**
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';
import { useEffect, useRef } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { DateRangeSelection, resolveDateRangeSelection } from '@/js/util/dates';
import { provideSiteInfo } from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import {
	FOCUS_TARGET_START_DATE,
	FORM_DATE_RANGE_PICKER,
	FORM_KEY_FOCUS_TARGET,
	FORM_KEY_SELECTION,
	FORM_KEY_VISIBLE_MONTH,
} from './constants';
import DateRangePickerPanel from './DateRangePickerPanel';

// The selectable window for this reference date runs from 1 August 2025 to
// 7 September 2026.
const REFERENCE_DATE = '2026-09-07';

// The focus trap focuses the panel's first control when it opens, which would
// put its focus ring in every screenshot. Move focus to the panel itself, which
// has no focus ring, once the focus trap has placed it.
function WithoutInitialFocusRing( { children }: { children: ReactNode } ) {
	const wrapperRef = useRef< HTMLDivElement >( null );

	useEffect( () => {
		const timeout = setTimeout( () => {
			wrapperRef.current
				?.querySelector< HTMLElement >( '[role="dialog"]' ) // eslint-disable-line sitekit/acronym-case
				?.focus();
		} );

		return () => clearTimeout( timeout );
	}, [] );

	return <div ref={ wrapperRef }>{ children }</div>;
}

interface StoryArgs {
	referenceDate?: string;
	selection: DateRangeSelection;
}

function Template( { referenceDate = REFERENCE_DATE, selection }: StoryArgs ) {
	function setupRegistry( registry: WPDataRegistry ) {
		provideSiteInfo( registry, { startOfWeek: 0 } );
		registry.dispatch( CORE_USER ).setReferenceDate( referenceDate );

		// Open on the start date's month, as the panel does.
		const { startDate } = resolveDateRangeSelection(
			selection,
			referenceDate
		);

		registry.dispatch( CORE_FORMS ).setValues( FORM_DATE_RANGE_PICKER, {
			[ FORM_KEY_SELECTION ]: selection,
			[ FORM_KEY_FOCUS_TARGET ]: FOCUS_TARGET_START_DATE,
			[ FORM_KEY_VISIBLE_MONTH ]: startDate.slice( 0, 7 ),
		} );
	}

	return (
		<WithRegistrySetup func={ setupRegistry }>
			<WithoutInitialFocusRing>
				<DateRangePickerPanel
					anchorTop={ 0 }
					anchorLeft={ 0 }
					triggerWrapperRef={ { current: null } }
					onApply={ () => {} }
					onClose={ () => {} }
				/>
			</WithoutInitialFocusRing>
		</WithRegistrySetup>
	);
}

export const Last7Days = Template.bind( {} );
Last7Days.storyName = 'Last 7 days';
Last7Days.args = {
	selection: { type: 'preset', slug: 'last-7-days' },
};
Last7Days.scenario = {
	// Capture once focus has moved to the panel.
	readySelector: '.googlesitekit-date-range-picker__panel:focus',
};

export const Last28Days = Template.bind( {} );
Last28Days.storyName = 'Last 28 days';
Last28Days.args = {
	selection: { type: 'preset', slug: 'last-28-days' },
};
Last28Days.scenario = {
	// Capture once focus has moved to the panel.
	readySelector: '.googlesitekit-date-range-picker__panel:focus',
};

export const Last90Days = Template.bind( {} );
Last90Days.storyName = 'Last 90 days';
Last90Days.args = {
	selection: { type: 'preset', slug: 'last-90-days' },
};
Last90Days.scenario = {
	// Capture once focus has moved to the panel.
	readySelector: '.googlesitekit-date-range-picker__panel:focus',
};

export const CurrentCalendarMonth = Template.bind( {} );
CurrentCalendarMonth.storyName = 'Current calendar month';
CurrentCalendarMonth.args = {
	// On 7 September the month so far is also the last 7 days, which the rail
	// would highlight instead of the calendar month.
	referenceDate: '2026-09-16',
	// The month after the current one is shown, with every day unavailable.
	selection: { type: 'calendarMonth', month: '2026-09' },
};
CurrentCalendarMonth.scenario = {
	// Capture once focus has moved to the panel.
	readySelector: '.googlesitekit-date-range-picker__panel:focus',
};

export const MiddleOfRange = Template.bind( {} );
MiddleOfRange.storyName = 'Custom range in the middle of the selectable months';
MiddleOfRange.args = {
	selection: {
		type: 'custom',
		startDate: '2026-01-05',
		endDate: '2026-02-12',
	},
};
MiddleOfRange.scenario = {
	// Capture once focus has moved to the panel.
	readySelector: '.googlesitekit-date-range-picker__panel:focus',
};

export const StartOfRange = Template.bind( {} );
StartOfRange.storyName = 'Custom range in the first selectable month';
StartOfRange.args = {
	// The month before the first selectable one cannot be shown.
	selection: {
		type: 'custom',
		startDate: '2025-08-04',
		endDate: '2025-08-20',
	},
};
StartOfRange.scenario = {
	// Capture once focus has moved to the panel.
	readySelector: '.googlesitekit-date-range-picker__panel:focus',
};

export default {
	title: 'Components/DateRangePicker/DateRangePickerPanel',
	component: DateRangePickerPanel,
	decorators: [
		( Story: () => ReactElement ) => (
			<div
				className="googlesitekit-plugin"
				// The panel is positioned within its trigger's wrapper.
				style={ { minHeight: 560, position: 'relative' } }
			>
				<Story />
			</div>
		),
	],
};
