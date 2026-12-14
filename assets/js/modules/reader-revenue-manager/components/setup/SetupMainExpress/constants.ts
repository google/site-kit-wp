/**
 * Reader Revenue Manager express setup constants.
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
import { EDIT_SCOPE } from '@/js/modules/analytics-4/datastore/constants';
import {
	EXPRESS_SETUP_CTAS,
	type ExpressSetupCTAType,
	MANAGE_SCOPE,
	READONLY_SCOPE,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_TYPES,
	CallToActionType,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';

export const EXPRESS_SETUP_SCOPES = [ READONLY_SCOPE, MANAGE_SCOPE ];

// The scopes each express setup asks for up front, beyond
// `EXPRESS_SETUP_SCOPES`. The survey records its responses in Analytics, so
// it may need to edit the property's custom dimensions.
export const EXPRESS_SETUP_ADDITIONAL_SCOPES: Record<
	ExpressSetupCTAType,
	string[]
> = {
	[ EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP ]: [],
	[ EXPRESS_SETUP_CTAS.SURVEY ]: [ EDIT_SCOPE ],
};

export const EXPRESS_SETUP_STEP_UI_KEY = 'express-setup-step';

export const EXPRESS_SETUP_CTA_ID_UI_KEY = 'express-setup-cta-id';

// The Site Kit support forum, linked from the setup complete step.
export const SUPPORT_URL =
	'https://wordpress.org/support/plugin/google-site-kit/';

// Used by the publication setup step while its create form is shown.
export const CREATE_PUBLICATION_EVENT_LABEL = 'create-publication';

// The `start_setup` labels, for how the setup started: resuming a CTA from
// its `ctaID`, with a publication already connected, or with none.
export const RESUME_DRAFT_EVENT_LABEL = 'resume-draft';
export const CONNECTED_PUBLICATION_EVENT_LABEL = 'connected-publication';
export const NO_PUBLICATION_EVENT_LABEL = 'no-publication';

// The CTA type each express setup creates.
export const EXPRESS_SETUP_CTA_TO_CTA_TYPE: Partial<
	Record< string, CallToActionType >
> = {
	[ EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP ]: CTA_TYPES.NEWSLETTER_SIGNUP,
	[ EXPRESS_SETUP_CTAS.SURVEY ]: CTA_TYPES.SURVEY,
};
