/**
 * Traffic Overview constants.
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
	BenchmarkingInsightPart,
	BenchmarkingKeyFactorKind,
} from '@/js/modules/analytics-4/utils/benchmarking/types';
import { WEEK_IN_SECONDS } from '@/js/util/dates';

/**
 * The DOM `id` of the Traffic Overview tab. The panel points its
 * `aria-labelledby` at this `id`, so the tab names the panel.
 */
export const TRAFFIC_OVERVIEW_TAB_ID = 'googlesitekit-traffic-overview-tab';

/**
 * The DOM `id` of the Recent activity tab. The Recent activity panel points
 * its `aria-labelledby` at the tab's `id`, so the tab names the panel.
 */
export const RECENT_ACTIVITY_TAB_ID = 'googlesitekit-recent-activity-tab';

/** The dismissed item slug of the Analytics setup CTA in the Recent activity tab. */
export const RECENT_ACTIVITY_ANALYTICS_SETUP_CTA_SLUG =
	'analytics-setup-cta-recent-activity';

/**
 * The dismissed item slug of the warning that the site has too little traffic
 * for the typical traffic range and the key factors.
 *
 * @since n.e.x.t
 */
export const TYPICAL_TRAFFIC_LOW_TRAFFIC_NOTICE_SLUG =
	'typical-traffic-low-traffic-notice';

/**
 * The namespace used when sending Recent activity tab feedback to the
 * `core/user` `sendFeedback()` feedback endpoint.
 */
export const FRESH_DATA_FEEDBACK_NAMESPACE = 'fresh_data';

/** The feedback group of the feedback thumbs in the Recent activity tab. */
export const FRESH_DATA_FEEDBACK_GROUP_RECENT_ACTIVITY =
	'recent_activity_widget';

/**
 * The namespace used when sending typical traffic feedback to the `core/user`
 * `sendFeedback()` feedback endpoint.
 *
 * @since n.e.x.t
 */
export const TYPICAL_TRAFFIC_FEEDBACK_NAMESPACE = 'typical_traffic';

/**
 * The feedback group of a key factor card's thumbs, by the kind of the card's
 * driver. No card shows a `SEARCH_KEYWORD` driver anymore, but the kind still
 * has a group, because the map's type asks for a group for every kind the
 * response can carry.
 *
 * @since n.e.x.t
 */
export const KEY_FACTOR_CARD_FEEDBACK_GROUPS_BY_KIND: Record<
	BenchmarkingKeyFactorKind,
	string
> = {
	CHANNEL: 'key_factor_card_channel',
	CONTENT: 'key_factor_card_content',
	SEARCH_KEYWORD: 'key_factor_card_search_keyword',
	REFERRING_SITE: 'key_factor_card_referring_site',
	CAMPAIGN: 'key_factor_card_campaign',
	CHANNEL_GROUP: 'key_factor_card_channel_group',
};

/**
 * The reasons a user can give after a thumbs down on a key factor card, sent
 * as the `vote_reason` feedback value.
 *
 * @since n.e.x.t
 */
export const KEY_FACTOR_CARD_DOWNVOTE_REASONS = {
	NOT_A_DRIVER: 'not_a_driver',
	MISSING_PAGE_OR_SOURCE: 'missing_page_or_source',
	CONFUSING_NUMBERS: 'confusing_numbers',
} as const;

/**
 * The feedback group of the thumbs on each part of the generated traffic
 * insight.
 *
 * @since n.e.x.t
 */
export const TRAFFIC_INSIGHT_FEEDBACK_GROUPS_BY_PART: Record<
	BenchmarkingInsightPart,
	string
> = {
	analysis: 'traffic_insight_analysis',
	driver: 'traffic_insight_driver',
};

/**
 * The reasons a user can give after a thumbs down on a part of the generated
 * traffic insight, sent as the `vote_reason` feedback value. The Site Kit
 * service's code of a reason is its value in capitals.
 *
 * @since n.e.x.t
 */
export const TRAFFIC_INSIGHT_DOWNVOTE_REASONS = {
	INACCURATE_DATA: 'inaccurate_data',
	HARD_TO_UNDERSTAND: 'hard_to_understand',
	TOO_OBVIOUS: 'too_obvious',
	MISSING_DRIVER: 'missing_driver',
} as const;

/**
 * How long the Recent activity tab stays shown, in milliseconds, before the
 * `view_all_recent_posts` event fires.
 *
 * @since 1.192.0
 */
export const RECENT_ACTIVITY_MINIMUM_VIEW_TIME_MILLISECONDS = 3000;

/** The slug the Traffic Overview widget registers under. */
export const TRAFFIC_OVERVIEW_WIDGET_SLUG = 'analyticsTrafficOverview';

/** The most rows a breakdown column shows, counting the trailing "Others" row. */
export const TRAFFIC_BREAKDOWN_MAX_ROWS = 5;

/**
 * The most rows a breakdown column shows after "Show more" is clicked,
 * counting the trailing "Others" row.
 *
 * @since n.e.x.t
 */
export const TRAFFIC_BREAKDOWN_EXPANDED_MAX_ROWS = 9;

/**
 * The most key factor cards the benchmarking response gives, and so the
 * number of placeholder cards the key factors show while they load.
 *
 * @since n.e.x.t
 */
export const KEY_FACTORS_MAX_CARDS = 3;

/** The most rows a column of the Recent activity tab's traffic breakdown shows. */
export const RECENT_TRAFFIC_BREAKDOWN_MAX_ROWS = 3;

/** The `getRecentContent` options that select the most recently published post. */
export const LATEST_POST_RECENT_CONTENT_OPTIONS = { count: 1 };

/** A `CORE_USER` expirable item timer, as `setExpirableItemTimers()` takes it. */
export interface ExpirableItemTimer {
	/** The expirable item slug. */
	slug: string;
	/** How long the timer runs, in seconds. */
	expiresInSeconds: number;
}

/**
 * The survey trigger ID for users who have never opened the Recent activity
 * tab.
 *
 * @since 1.192.0
 */
export const RECENT_ACTIVITY_SURVEY_TRIGGER_ZERO_INTERACTION =
	'view_fresh_data_recent_activity_zero_interaction';

/**
 * The survey trigger ID for users who opened the Recent activity tab, but did
 * not interact with it.
 *
 * @since 1.192.0
 */
export const RECENT_ACTIVITY_SURVEY_TRIGGER_OPENED_BUT_NOT_INTERACTED =
	'view_fresh_data_recent_activity_opened_but_not_interacted';

/**
 * The survey trigger ID for users who opened the Recent activity tab and
 * interacted with it.
 *
 * @since 1.192.0
 */
export const RECENT_ACTIVITY_SURVEY_TRIGGER_OPENED_AND_INTERACTED =
	'view_fresh_data_recent_activity_opened_and_interacted';

/**
 * The timer that starts when the user first opens the Recent activity tab.
 *
 * @since 1.192.0
 */
export const RECENT_ACTIVITY_TAB_OPENED_TIMER: ExpirableItemTimer = {
	slug: 'fresh-data-recent-activity-tab-opened',
	expiresInSeconds: WEEK_IN_SECONDS,
};

/**
 * The timer that starts at the user's first meaningful interaction with the
 * Recent activity tab.
 *
 * @since 1.192.0
 */
export const RECENT_ACTIVITY_INTERACTION_TIMER: ExpirableItemTimer = {
	slug: 'fresh-data-recent-activity-interaction',
	expiresInSeconds: WEEK_IN_SECONDS,
};

/**
 * The prompt slug whose dismiss count counts the page loads in which the
 * Traffic card was in view.
 *
 * @since 1.192.0
 */
export const TRAFFIC_CARD_VISIT_COUNT_PROMPT_SLUG =
	'fresh-data-traffic-card-visit';

/**
 * The number of Traffic card visits after which a user who never opened the
 * Recent activity tab can get the zero interaction survey.
 *
 * @since 1.192.0
 */
export const RECENT_ACTIVITY_ZERO_INTERACTION_VISIT_COUNT = 3;
