/**
 * Site Goals selection panel constants.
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
import { mapValues } from 'lodash';

/**
 * Internal dependencies
 */
import {
	CONVERSION_REPORTING_ECOMMERCE_EVENTS,
	ENUM_CONVERSION_EVENTS,
} from '@/js/modules/analytics-4/datastore/constants';
import { GOAL_DRIVER_IDS, GOAL_TYPES } from './goal-drivers/constants';
import { GoalType, SiteGoalsBreakdownConfig } from './goal-drivers/types';

export const SITE_GOALS_SELECTION_PANEL_OPENED_KEY =
	'googlesitekit-site-goals-selection-panel-opened';

export const SITE_GOALS_SELECTION_FORM = 'site-goals-selection-form';
export const SITE_GOALS_SELECTED_DRIVERS = 'site-goals-selected-drivers';
export const SITE_GOALS_SELECTED_VISITOR_ENGAGEMENT =
	'site-goals-selected-visitor-engagement';

export const SITE_GOALS_MIN_SELECTED_DRIVERS = 1;
export const SITE_GOALS_MAX_SELECTED_DRIVERS = 6;

export const SITE_GOALS_BREAKDOWN_NOTICE = 'site-goals-breakdown-notice';

export const SITE_GOALS_BREAKDOWN_ECOMMERCE_PROVIDER_LABELS: Record<
	string,
	string
> = {
	woocommerce: 'WooCommerce',
	'easy-digital-downloads': 'Easy Digital Downloads',
};

export const SITE_GOALS_BREAKDOWN_ECOMMERCE_PROVIDERS = Object.keys(
	SITE_GOALS_BREAKDOWN_ECOMMERCE_PROVIDER_LABELS
);

// Each goal type's breakdown: the custom dimension its tabs come from, the
// events its values are read from (none means every event), and the values
// that get a tab (none means every value).
export const SITE_GOALS_BREAKDOWN_CONFIG_BY_GOAL_TYPE: Record<
	GoalType,
	SiteGoalsBreakdownConfig
> = {
	// Discovery is scoped to the known ecommerce events. The accepted values
	// then restrict the tabs to supported ecommerce plugins.
	[ GOAL_TYPES.ECOMMERCE ]: {
		customDimension: 'googlesitekit_event_provider',
		eventNames: CONVERSION_REPORTING_ECOMMERCE_EVENTS,
		acceptedValues: SITE_GOALS_BREAKDOWN_ECOMMERCE_PROVIDERS,
	},
	// The form ID dimension is set only on form events, so discovery needs no
	// event scoping.
	[ GOAL_TYPES.LEAD ]: {
		customDimension: 'googlesitekit_form_id',
		eventNames: [],
	},
};

export const SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE: Record<
	string,
	string
> = mapValues(
	SITE_GOALS_BREAKDOWN_CONFIG_BY_GOAL_TYPE,
	( { customDimension } ) => customDimension
);

export const SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSIONS = Object.values(
	SITE_GOALS_BREAKDOWN_CUSTOM_DIMENSION_BY_GOAL_TYPE
);

export const SITE_GOALS_BREAKDOWN_STATES = {
	/** The widget doesn't render or shows the removal notice, so it has no breakdown. */
	UNAVAILABLE: 'unavailable',
	/** The breakdown is not enabled and has no tab values. */
	NOT_ENABLED: 'not_enabled',
	/** The breakdown is enabled and its dimension is still gathering data. */
	GATHERING_DATA: 'gathering_data',
	/** The breakdown is enabled and has finished gathering data, but has no tab values yet. */
	NO_VALUES: 'no_values',
	/** The breakdown is enabled and has tab values. */
	ACTIVE: 'active',
	/** Plugin conversion tracking is off, but the tab values from before are kept. */
	PAUSED: 'paused',
} as const;

export const SITE_GOALS_BREAKDOWN_OTHER_SOURCES_TAB_ID = 'other-sources';

export const SITE_GOALS_BREAKDOWN_LEAD_PROVIDER_LABELS: Record<
	string,
	string
> = {
	'contact-form-7': 'Contact Form 7',
	'ninja-forms': 'Ninja Forms',
	wpforms: 'WPForms',
	mailchimp: 'Mailchimp for WordPress',
	'popup-maker': 'Popup Maker',
	'optin-monster': 'OptinMonster',
};

export const SITE_GOALS_BREAKDOWN_NOTIFICATION = 'site_goals_breakdown';

export const BREAKDOWN_ORIGIN_WIDGET = 'widget';
export const BREAKDOWN_ORIGIN_PANEL = 'panel';

export const BREAKDOWN_ORIGIN_FORM_KEY = 'breakdownOrigin';
export const BREAKDOWN_SCOPE_FORM_KEY = 'breakdownScope';
export const BREAKDOWN_DISMISSED_FORM_KEY = 'breakdownDismissed';

export const BREAKDOWN_SCOPE_BOTH = 'both';

export const SITE_GOALS_DEFAULT_SELECTED_DRIVERS = {
	[ GOAL_TYPES.ECOMMERCE ]: [
		GOAL_DRIVER_IDS.TOP_TRAFFIC_CHANNELS,
		GOAL_DRIVER_IDS.TOP_TRAFFIC_CHANNELS_RATE,
		GOAL_DRIVER_IDS.VISITOR_TYPE,
	],
	[ GOAL_TYPES.LEAD ]: [
		GOAL_DRIVER_IDS.TOP_TRAFFIC_CHANNELS,
		GOAL_DRIVER_IDS.TOP_TRAFFIC_CHANNELS_RATE,
		GOAL_DRIVER_IDS.VISITOR_TYPE,
	],
};

export const SITE_GOALS_DEFAULT_SELECTED_VISITOR_ENGAGEMENT = {
	[ GOAL_TYPES.ECOMMERCE ]: [ ENUM_CONVERSION_EVENTS.ADD_TO_CART ],
	[ GOAL_TYPES.LEAD ]: [],
};

export const SITE_GOALS_SURVEY_TRIGGER_NOT_INTERACTED =
	'view_site_goals_not_interacted';
export const SITE_GOALS_SURVEY_TRIGGER_NO_BREAKDOWN =
	'view_site_goals_no_breakdown';
export const SITE_GOALS_SURVEY_TRIGGER_BREAKDOWN_ENABLED =
	'view_site_goals_breakdown_enabled';

// The namespace used when sending Site Goals feedback to the `core/user`
// `sendFeedback()` feedback endpoint.
export const SITE_GOALS_FEEDBACK_NAMESPACE = 'analytics';

export const SITE_GOALS_FEEDBACK_GROUP_WIDGET_ONLINE_STORE =
	'site_goals_widget_online_store';
export const SITE_GOALS_FEEDBACK_GROUP_WIDGET_LEAD_GENERATION =
	'site_goals_widget_lead_generation';
export const SITE_GOALS_FEEDBACK_GROUP_PANEL_ONLINE_STORE =
	'site_goals_primary_action_panel_online_store';
export const SITE_GOALS_FEEDBACK_GROUP_PANEL_LEAD_GENERATION =
	'site_goals_primary_action_panel_lead_generation';

export const SITE_GOALS_WIDGET_FEEDBACK_GROUPS_BY_GOAL_TYPE = {
	[ GOAL_TYPES.ECOMMERCE ]: SITE_GOALS_FEEDBACK_GROUP_WIDGET_ONLINE_STORE,
	[ GOAL_TYPES.LEAD ]: SITE_GOALS_FEEDBACK_GROUP_WIDGET_LEAD_GENERATION,
};

export const SITE_GOALS_PANEL_FEEDBACK_GROUPS_BY_GOAL_TYPE = {
	[ GOAL_TYPES.ECOMMERCE ]: SITE_GOALS_FEEDBACK_GROUP_PANEL_ONLINE_STORE,
	[ GOAL_TYPES.LEAD ]: SITE_GOALS_FEEDBACK_GROUP_PANEL_LEAD_GENERATION,
};

export const SITE_GOALS_FEEDBACK_GROUP_INSIGHT_ONLINE_STORE =
	'site_goals_insight_online_store';
export const SITE_GOALS_FEEDBACK_GROUP_INSIGHT_LEAD_GENERATION =
	'site_goals_insight_lead_generation';

export const SITE_GOALS_INSIGHT_FEEDBACK_GROUPS_BY_GOAL_TYPE = {
	[ GOAL_TYPES.ECOMMERCE ]: SITE_GOALS_FEEDBACK_GROUP_INSIGHT_ONLINE_STORE,
	[ GOAL_TYPES.LEAD ]: SITE_GOALS_FEEDBACK_GROUP_INSIGHT_LEAD_GENERATION,
};

// The reasons a user can give after voting on a Site Goals thumbs control,
// sent as the `vote_reason` feedback value.
export const SITE_GOALS_WIDGET_UPVOTE_REASONS = {
	SHOWS_WHAT_DRIVES_RESULTS: 'shows_what_drives_results',
	CLEAR_CHANNEL_VISIBILITY: 'clear_channel_visibility',
	EASY_TO_UNDERSTAND: 'easy_to_understand',
} as const;

export const SITE_GOALS_WIDGET_DOWNVOTE_REASONS = {
	MISSING_METRICS: 'missing_metrics',
	NUMBERS_WRONG: 'numbers_wrong',
	METRIC_UNCLEAR: 'metric_unclear',
} as const;

export const SITE_GOALS_PANEL_UPVOTE_REASONS = {
	MATTERS_MOST: 'matters_most',
	ONLY_SOME_MATTER: 'only_some_matter',
	OTHER_ACTIONS_MATTER: 'other_actions_matter',
} as const;

export const SITE_GOALS_PANEL_DOWNVOTE_REASONS = {
	MISSING_OR_WRONG: 'missing_or_wrong',
	CALL_OR_EMAIL_INSTEAD: 'call_or_email_instead',
	SOMETHING_ELSE_MATTERS_MORE: 'something_else_matters_more',
} as const;

export const SITE_GOALS_INSIGHT_UPVOTE_REASONS = {
	SAVED_TIME: 'saved_time',
	FOUND_NEW_TREND: 'found_new_trend',
	CLEAR_EXPLANATION: 'clear_explanation',
} as const;

export const SITE_GOALS_INSIGHT_DOWNVOTE_REASONS = {
	INACCURATE_DATA: 'inaccurate_data',
	TOO_OBVIOUS: 'too_obvious',
	TOO_VAGUE: 'too_vague',
} as const;
