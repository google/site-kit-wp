/**
 * Email Reporting constants
 *
 * Site Kit by Google, Copyright 2025 Google LLC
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

export const USER_SETTINGS_SELECTION_PANEL_OPENED_KEY =
	'emailReportingUserSettingsSelectionPanelOpened';

export const USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY =
	'emailReportingUserSettingsSelectionPanelNotice';

/**
 * Class name on the header button that opens the email reports panel.
 *
 * The setup overlay anchors to this button, so the class is shared rather than
 * repeated as a selector string.
 *
 * @since 1.186.0
 */
export const MANAGE_EMAIL_REPORTS_BUTTON_CLASS =
	'googlesitekit-manage-email-reports__button';

/**
 * Minimum user count before a list shows its search input.
 *
 * Shared by the invite and subscribed-users tabs so the two lists switch to
 * search mode at the same size.
 */
export const SEARCH_THRESHOLD = 6;
