/**
 * DateRangePicker utility functions.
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
 * Internal dependencies
 */
import {
	DateRangeSelection,
	getMonthEnd,
	getMonthStart,
	resolveDateRangeSelection,
} from '@/js/util/dates';
import {
	DATE_PICKER_PRESET_SLUGS,
	DATE_RANGE_PICKER_MONTH_OPTION_CLASS,
} from './constants';

export type RailSection =
	| typeof DATE_PICKER_PRESET_SLUGS[ number ]
	| 'calendarMonth'
	| 'custom';

/**
 * Gets the rail section that describes a selection's dates.
 *
 * @since n.e.x.t
 *
 * @param {DateRangeSelection|undefined} selection     Date range selection, or `undefined` before the draft is seeded.
 * @param {string}                       referenceDate Reference date in YYYY-MM-DD format.
 * @return {RailSection} The matching preset slug, `calendarMonth`, or `custom`.
 */
export function getActiveRailSection(
	selection: DateRangeSelection | undefined,
	referenceDate: string
): RailSection {
	if ( ! selection ) {
		return 'custom';
	}

	const { startDate, endDate } = resolveDateRangeSelection(
		selection,
		referenceDate
	);

	if ( ! startDate || ! endDate ) {
		return 'custom';
	}

	const matchingPreset = DATE_PICKER_PRESET_SLUGS.find( ( slug ) => {
		const preset = resolveDateRangeSelection(
			{ type: 'preset', slug },
			referenceDate
		);

		return preset.startDate === startDate && preset.endDate === endDate;
	} );

	if ( matchingPreset ) {
		return matchingPreset;
	}

	const monthEnd = getMonthEnd( startDate );

	if (
		startDate === getMonthStart( startDate ) &&
		endDate === ( monthEnd < referenceDate ? monthEnd : referenceDate )
	) {
		return 'calendarMonth';
	}

	return 'custom';
}

/**
 * Gets the month select's menu, which is rendered at the end of the document,
 * outside the panel.
 *
 * @since n.e.x.t
 *
 * @return {HTMLElement|null|undefined} The menu element, or nothing when the menu is not mounted.
 */
// eslint-disable-next-line sitekit/acronym-case -- Native DOM type name.
export function getMonthMenu(): HTMLElement | null | undefined {
	return (
		document
			.querySelector( `.${ DATE_RANGE_PICKER_MONTH_OPTION_CLASS }` )
			// eslint-disable-next-line sitekit/acronym-case -- Native DOM type name.
			?.closest< HTMLElement >( '.mdc-select__menu' )
	);
}

/**
 * Gets the month select's menu if it is open.
 *
 * @since n.e.x.t
 *
 * @return {HTMLElement|null} The menu element, or null when the menu is closed or not mounted.
 */
// eslint-disable-next-line sitekit/acronym-case -- Native DOM type name.
export function getOpenMonthMenu(): HTMLElement | null {
	const menu = getMonthMenu();

	return menu?.classList.contains( 'mdc-menu-surface--open' ) ? menu : null;
}
