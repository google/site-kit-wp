/**
 * Reader Revenue Manager constants.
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

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { EXPRESS_SETUP_CTAS } from '@/js/modules/reader-revenue-manager/datastore/constants';

export const SNIPPET_MODES = {
	post_types: __( 'Specific content types', 'google-site-kit' ),
	per_post: __( 'Specified pages', 'google-site-kit' ),
	sitewide: __( 'Site wide', 'google-site-kit' ),
};

export const CTA_TYPE_LABELS = {
	[ EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP ]: __(
		'Newsletter sign-up form',
		'google-site-kit'
	),
	[ EXPRESS_SETUP_CTAS.SURVEY ]: __( 'Survey', 'google-site-kit' ),
};

export const RRM_PRODUCT_ID_OPEN_ACCESS_NOTICE_SLUG =
	'rrm-product-id-open-access-notice';
export const RRM_PRODUCT_ID_INFO_NOTICE_SLUG = 'rrm-product-id-info-notice';
export const RRM_SETUP_NOTIFICATION_ID = 'rrm-setup-notification';
export const RRM_EXPRESS_SETUP_NOTIFICATION_IDS = {
	[ EXPRESS_SETUP_CTAS.SURVEY ]: 'rrm-express-setup-notification_survey',
};
export const RRM_EXPRESS_SETUP_TRAFFIC_CTA_WIDGET_SLUG =
	'rrmExpressSetupTrafficCTA';
export const RRM_EXPRESS_SETUP_TRAFFIC_CTA_DISMISSED_KEY =
	'rrm-express-setup-traffic-cta';
export const RRM_SURVEY_DRAFT_SAVED_NOTICE_DISMISSED_KEY =
	'rrm-survey-draft-saved-notice';
export const RRM_SETUP_SUCCESS_NOTIFICATION_ID =
	'setup-success-notification-rrm';
export const RRM_PRODUCT_ID_CONTRIBUTIONS_NOTIFICATION_ID =
	'rrm-product-id-contributions-notification';
export const RRM_PRODUCT_ID_SUBSCRIPTIONS_NOTIFICATION_ID =
	'rrm-product-id-subscriptions-notification';
export const RRM_POLICY_VIOLATION_MODERATE_HIGH_NOTIFICATION_ID =
	'rrm-policy-violation-moderate-high-notification';
export const RRM_POLICY_VIOLATION_EXTREME_NOTIFICATION_ID =
	'rrm-policy-violation-extreme-notification';
export const MODULE_SLUG_READER_REVENUE_MANAGER = 'reader-revenue-manager';

export const RRM_POLICY_VIOLATION_NOTIFICATION_ID =
	'rrm-policy-violation-notification';

// Hub-specific registrations for the Reader Revenue Manager (full setup)
// feature's own setup success surfaces, shown in place of the Feature
// Discovery Hub's generic success notice. These use their own IDs rather
// than the dashboard ones above, since re-registering an existing ID is
// skipped.
export const RRM_FEATURE_DISCOVERY_SETUP_SUCCESS_WHATS_NEW_NOTIFICATION_ID =
	'feature-discovery-setup-success-whats-new-rrm';
export const RRM_FEATURE_DISCOVERY_SETUP_SUCCESS_ALL_SERVICES_NOTIFICATION_ID =
	'feature-discovery-setup-success-all-services-rrm';
export const RRM_FEATURE_DISCOVERY_PUBLICATION_APPROVED_OVERLAY_NOTIFICATION_ID =
	'feature-discovery-rrm-publication-approved-overlay';
