/**
 * Reader Revenue Manager draft survey CTA fixture.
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

// The CTA uses the field names of the `webcontentpublisher` API.
/* eslint-disable sitekit/acronym-case */

/**
 * Internal dependencies
 */
import { type SurveyCTA } from '@/js/modules/reader-revenue-manager/datastore/cta-types/survey';

// A draft survey CTA of the first fixture publication, as `getCTA()` returns
// it. Its predefined questions are in the survey question catalog fixture, and
// its custom question has the `id` the API assigns.
const draftSurveyCTA: SurveyCTA = {
	name: 'organizations/ORGANIZATION-1/publications/ABCDEFGH/ctas/5c3027196-gh6d',
	type: 'SURVEY',
	state: 'DRAFT',
	displayName: 'Reader survey',
	surveyConfig: {
		customMessage: 'Tell us a little about yourself',
		questions: [
			{ presetQuestion: { questionId: 4, answerIds: [ 3, 1, 2 ] } },
			{
				customQuestion: {
					id: '1a2b3c4d',
					displayText: 'Which section do you read most?',
					categoryLabel: 'Sections',
					answerChoices: [
						{ displayText: 'News' },
						{ displayText: 'Sport' },
					],
				},
			},
			{ presetQuestion: { questionId: 1 } },
		],
		reportUrl: 'https://lookerstudio.google.com/reporting/1',
	},
};

export default draftSurveyCTA;
