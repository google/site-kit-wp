/**
 * Reader Revenue Manager feature discovery constants.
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
	EXPRESS_SETUP_CTAS,
	type ExpressSetupCTAType,
} from '@/js/modules/reader-revenue-manager/datastore/constants';

// The Feature Discovery catalog's slugs for the CTA features. These are the
// feature catalog entry slugs, not the CTAs' slugs for express setup, even
// though the values are the same.
export const FEATURE_SLUG_NEWSLETTER_SIGNUP = 'newsletter-signup';
export const FEATURE_SLUG_SURVEY = 'survey';

// Maps each express setup CTA that has a Feature Discovery catalog entry to
// that feature's slug, so that setup completion can find the feature a CTA's
// setup was started for. CTAs without a catalog entry are left out.
export const EXPRESS_SETUP_CTA_TO_FEATURE_SLUG: Record< string, string > = {
	[ EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP ]: FEATURE_SLUG_NEWSLETTER_SIGNUP,
	[ EXPRESS_SETUP_CTAS.SURVEY ]: FEATURE_SLUG_SURVEY,
};

// The Google support page that documents each express setup's CTA.
export const EXPRESS_SETUP_CTA_TO_DOCUMENTATION_PATH: Record<
	ExpressSetupCTAType,
	string
> = {
	[ EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP ]:
		'/news/publisher-center/answer/12813936',
	[ EXPRESS_SETUP_CTAS.SURVEY ]: '/news/publisher-center/answer/12813936',
};

// The hash that opens each CTA's section of its support page. The anchor text
// only exists in the English page.
export const EXPRESS_SETUP_CTA_TO_DOCUMENTATION_HASH: Record<
	ExpressSetupCTAType,
	string
> = {
	[ EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP ]:
		'zippy=%2Ccreate-a-newsletter-sign-up-form:~:text=Create%20a%20newsletter%20sign%2Dup%20form',
	[ EXPRESS_SETUP_CTAS.SURVEY ]:
		'zippy=%2Ccollect-first-party-data-using-surveys:~:text=Collect%20first%2Dparty%20data%20using%20surveys',
};
