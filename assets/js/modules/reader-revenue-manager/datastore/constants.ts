/**
 * `modules/reader-revenue-manager` data store constants.
 *
 * Site Kit by Google, Copyright 2024 Google LLC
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

export const ERROR_CODE_NON_HTTPS_SITE = 'non_https_site';

export const MODULES_READER_REVENUE_MANAGER = 'modules/reader-revenue-manager';

export const PUBLICATION_ONBOARDING_STATES = {
	ONBOARDING_COMPLETE: 'ONBOARDING_COMPLETE',
	ONBOARDING_ACTION_REQUIRED: 'ONBOARDING_ACTION_REQUIRED',
	PENDING_VERIFICATION: 'PENDING_VERIFICATION',
	UNSPECIFIED: 'ONBOARDING_STATE_UNSPECIFIED',
};

export const CONTENT_POLICY_STATES = {
	CONTENT_POLICY_STATE_OK: 'CONTENT_POLICY_STATE_OK',
	CONTENT_POLICY_VIOLATION_GRACE_PERIOD:
		'CONTENT_POLICY_VIOLATION_GRACE_PERIOD',
	CONTENT_POLICY_ORGANIZATION_VIOLATION_GRACE_PERIOD:
		'CONTENT_POLICY_ORGANIZATION_VIOLATION_GRACE_PERIOD',
	CONTENT_POLICY_VIOLATION_ACTIVE: 'CONTENT_POLICY_VIOLATION_ACTIVE',
	CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE:
		'CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE',
	CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE_IMMEDIATE:
		'CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE_IMMEDIATE',
	CONTENT_POLICY_STATE_UNSPECIFIED: 'CONTENT_POLICY_STATE_UNSPECIFIED',
};

export const PENDING_POLICY_VIOLATION_STATES = [
	CONTENT_POLICY_STATES.CONTENT_POLICY_VIOLATION_GRACE_PERIOD,
	CONTENT_POLICY_STATES.CONTENT_POLICY_ORGANIZATION_VIOLATION_GRACE_PERIOD,
];

export const ACTIVE_POLICY_VIOLATION_STATES = [
	CONTENT_POLICY_STATES.CONTENT_POLICY_VIOLATION_ACTIVE,
	CONTENT_POLICY_STATES.CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE,
	CONTENT_POLICY_STATES.CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE_IMMEDIATE,
];

export const EXTREME_POLICY_VIOLATION_STATES = [
	CONTENT_POLICY_STATES.CONTENT_POLICY_ORGANIZATION_VIOLATION_ACTIVE_IMMEDIATE,
];

export const POLICY_VIOLATION_STATES = [
	...PENDING_POLICY_VIOLATION_STATES,
	...ACTIVE_POLICY_VIOLATION_STATES,
];

export const LEGACY_RRM_SETUP_BANNER_DISMISSED_KEY =
	'rrm_module_setup_banner_dismissed_key';

export const READER_REVENUE_MANAGER_SETUP_FORM =
	'readerRevenueManagerSetupForm';

export const READER_REVENUE_MANAGER_NOTICES_FORM =
	'readerRevenueManagerNoticesForm';

export const SHOW_PUBLICATION_CREATE = 'showPublicationCreate';

export const RESET_PUBLICATIONS = 'resetPublications';

export const SYNC_PUBLICATION = 'syncPublication';

export const EXPRESS_SETUP_CTAS = {
	NEWSLETTER_SIGNUP: 'newsletter-signup',
	SURVEY: 'survey',
} as const;

export type ExpressSetupCTAType =
	typeof EXPRESS_SETUP_CTAS[ keyof typeof EXPRESS_SETUP_CTAS ];

export const EXPRESS_SETUP_CTA_FORMS = {
	NEWSLETTER_SIGNUP: 'expressSetupCtaForm-newsletter-signup',
	SURVEY: 'expressSetupCtaForm-survey',
};

export const enum EXPRESS_SETUP_STEPS {
	CONNECT_PUBLICATION = 'connect-publication',
	TERMS_OF_SERVICE = 'terms-of-service',
	PUBLICATION_POLICIES = 'publication-policies',
	NEWSLETTER_SIGNUP_FORM = 'newsletter-signup-form',
	SURVEY_QUESTIONS = 'survey-questions',
	SURVEY_CTA = 'survey-cta',
	SETUP_COMPLETE = 'setup-complete',
	EXISTING_CTA = 'existing-cta',
}

export const enum PUBLICATION_POLICIES_FORM {
	TERMS_OF_SERVICE_URL = 'publicationTosUrl',
	PRIVACY_POLICY_URL = 'publicationPrivacyPolicyUrl',
}

export const enum TERMS_OF_SERVICE_FORM {
	PUBLICATION_TYPE = 'publicationType',
	EMAIL_OPT_IN = 'emailOptIn',
}

export const enum PUBLICATION_TYPES {
	FOR_PROFIT = 'FOR_PROFIT',
	NON_PROFIT = 'NON_PROFIT',
}

export const enum CREATE_PUBLICATION_FORM {
	CERTIFY_REGION = 'certify',
	DISPLAY_NAME = 'name',
	LANGUAGE_CODE = 'languageCode',
	REGION_CODE = 'regionCode',
}

export const READONLY_SCOPE =
	'https://www.googleapis.com/auth/webcontentpublisher.publications.readonly';

export const MANAGE_SCOPE =
	'https://www.googleapis.com/auth/webcontentpublisher.publications.manage';

// The common scopes every express setup flow needs.
export const EXPRESS_SETUP_SCOPES = [ READONLY_SCOPE, MANAGE_SCOPE ];

// Event-scoped custom dimensions that Reader Revenue Manager records survey
// responses with. They are created only for the survey setup, so they are not
// part of the Analytics module's `CUSTOM_DIMENSION_DEFINITIONS`.
export const SURVEY_CUSTOM_DIMENSION_DEFINITIONS = {
	survey_question: {
		parameterName: 'survey_question',
		displayName: 'Survey question',
		description:
			'Created by Site Kit: Reader Revenue Manager survey question',
		scope: 'EVENT',
	},
	survey_question_category: {
		parameterName: 'survey_question_category',
		displayName: 'Survey question category',
		description:
			'Created by Site Kit: Reader Revenue Manager survey question category',
		scope: 'EVENT',
	},
	survey_answer: {
		parameterName: 'survey_answer',
		displayName: 'Survey answer',
		description:
			'Created by Site Kit: Reader Revenue Manager survey answer',
		scope: 'EVENT',
	},
	survey_answer_category: {
		parameterName: 'survey_answer_category',
		displayName: 'Survey answer category',
		description:
			'Created by Site Kit: Reader Revenue Manager survey answer category',
		scope: 'EVENT',
	},
} as const;

export const SURVEY_CUSTOM_DIMENSIONS = Object.keys(
	SURVEY_CUSTOM_DIMENSION_DEFINITIONS
) as ( keyof typeof SURVEY_CUSTOM_DIMENSION_DEFINITIONS )[];
