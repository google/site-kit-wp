/**
 * Feature Discovery constants.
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
import { MODULE_SLUG_ADS } from '@/js/modules/ads/constants';
import { MODULE_SLUG_ADSENSE } from '@/js/modules/adsense/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULE_SLUG_PAGESPEED_INSIGHTS } from '@/js/modules/pagespeed-insights/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import { MODULE_SLUG_SIGN_IN_WITH_GOOGLE } from '@/js/modules/sign-in-with-google/constants';
import { MODULE_SLUG_TAGMANAGER } from '@/js/modules/tagmanager/constants';

export const ALL_SERVICES_TAB_PATH = '/all-services';
export const WHATS_NEW_TAB_PATH = '/whats-new';

export const DEFAULT_TAB_PATH = WHATS_NEW_TAB_PATH;
export const FIRST_VISIT_TAB_PATH = ALL_SERVICES_TAB_PATH;
export const FEATURE_DISCOVERY_VISITED_ITEM_SLUG = 'feature-discovery-visited';
export const FDH_NOT_OPENED_SURVEY_TRIGGER_ID = 'fdh_not_opened';
export const FDH_OPENED_NO_INTERACTION_SURVEY_TRIGGER_ID =
	'fdh_opened_no_interaction';
export const FDH_OPENED_WITH_INTERACTION_SURVEY_TRIGGER_ID =
	'fdh_opened_with_interaction';
export const HUB_LAUNCH_VERSION = '1.188.0'; // Will be updated in issue #13422

export const FEATURE_DETAIL_PANEL_FEATURE_SLUG_KEY =
	'feature-detail-panel-feature-slug';

// Holds the slug of a feature whose setup was requested from the detail panel,
// for the feature's own setup component in the list to pick up.
export const FEATURE_DISCOVERY_SETUP_REQUEST_KEY =
	'feature-discovery-setup-request';

// Maps each module to the one feature whose setup is a plain activation of it,
// so that a module's setup completion can tell whether it was started from the
// hub for that feature. This fixed one-to-one lookup is a deliberate choice: a
// module can back several features (e.g. Analytics also backs Key Metrics), so
// finding the feature by scanning the catalog for the module could match a
// stale record left by a different, abandoned setup and wrongly send the user
// back to the hub. It also keeps `useFinishSetup` free of any need for the
// feature catalog. Features with their own completion handling are covered by
// their own issues.
export const MODULE_SLUG_TO_FEATURE_SLUG: Record< string, string > = {
	[ MODULE_SLUG_ANALYTICS_4 ]: 'analytics',
	[ MODULE_SLUG_ADS ]: 'ads',
	[ MODULE_SLUG_ADSENSE ]: 'adsense',
	[ MODULE_SLUG_PAGESPEED_INSIGHTS ]: 'pagespeed-insights',
	[ MODULE_SLUG_SIGN_IN_WITH_GOOGLE ]: 'sign-in-with-google',
	[ MODULE_SLUG_READER_REVENUE_MANAGER ]: 'reader-revenue-manager',
	[ MODULE_SLUG_TAGMANAGER ]: 'tagmanager',
};

export const FEATURE_SETUP_ERROR_NOTIFICATION_EVENT_ID = 'feature-setup';

export const FEATURE_SETUP_SUCCESS_NOTIFICATION_EVENT_ID =
	'feature-setup-success-notification';

export const INCOMPLETE_SETUP_REMINDER_NOTIFICATION_EVENT_ID =
	'feature-discovery-incomplete-setup-notification';
