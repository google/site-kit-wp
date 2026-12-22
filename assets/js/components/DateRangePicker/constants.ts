/**
 * DateRangePicker constants.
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

export const FORM_DATE_RANGE_PICKER = 'dateRangePicker';

export const FORM_KEY_FOCUS_TARGET = 'focusTarget';
export const FORM_KEY_SELECTION = 'selection';
export const FORM_KEY_VISIBLE_MONTH = 'visibleMonth';
export const FORM_KEY_START_DATE_INVALID = 'startDateInvalid';
export const FORM_KEY_END_DATE_INVALID = 'endDateInvalid';

export const FOCUS_TARGET_START_DATE = 'startDate';
export const FOCUS_TARGET_END_DATE = 'endDate';

export const DATE_RANGE_PICKER_PANEL_ID = 'date-range-picker-panel';

// Wide enough for the preset rail and two month grids side by side.
export const DATE_RANGE_PICKER_PANEL_WIDTH = 754;

// Tall enough for the Figma panel; the content added in #13612 and #13613 fills it.
export const DATE_RANGE_PICKER_PANEL_MIN_HEIGHT = 460;

// Space between the trigger and the panel opening beneath it.
export const DATE_RANGE_PICKER_PANEL_GAP = 16;

// Minimum gap kept between the panel and the edge of the viewport.
export const DATE_RANGE_PICKER_PANEL_VIEWPORT_MARGIN = 16;

// The presets the rail offers, in order.
export const DATE_PICKER_PRESET_SLUGS = [
	'last-7-days',
	'last-28-days',
	'last-90-days',
] as const;

// Marks the month select's options, so the panel can find the select's menu.
// The menu is rendered at the end of the document, outside the panel.
export const DATE_RANGE_PICKER_MONTH_OPTION_CLASS =
	'googlesitekit-date-range-picker__month-option';
