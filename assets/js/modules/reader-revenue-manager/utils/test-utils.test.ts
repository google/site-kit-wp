/**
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

/**
 * Internal dependencies
 */
import { Registry } from '@/js/googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { SURVEY_FORM } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import {
	publications,
	surveyQuestionCatalog,
} from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	EXPRESS_SETUP_CTA_FORMS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { createTestRegistry } from '@tests/js/utils';
import {
	providePublication,
	providePublications,
	provideSelectedSurveyQuestions,
} from './test-utils';

const TEST_PUBLICATION = publications[ 3 ];

describe( 'test utilities', () => {
	describe( 'providePublications', () => {
		let registry: Registry;

		beforeEach( () => {
			registry = createTestRegistry() as Registry;
		} );

		it( 'should provide publications', () => {
			expect(
				registry
					.select( MODULES_READER_REVENUE_MANAGER )
					.getPublications()
			).toBeUndefined();

			providePublications( registry, publications );

			expect(
				registry
					.select( MODULES_READER_REVENUE_MANAGER )
					.hasFinishedResolution( 'getPublications' )
			).toBe( true );

			expect(
				registry
					.select( MODULES_READER_REVENUE_MANAGER )
					.getPublications().length
			).toBe( publications.length );
		} );
	} );

	describe( 'providePublication', () => {
		let registry: Registry;

		beforeEach( () => {
			registry = createTestRegistry() as Registry;
		} );

		it( 'should provide a publication', () => {
			expect(
				registry
					.select( MODULES_READER_REVENUE_MANAGER )
					.getPublication()
			).toBeUndefined();

			providePublication( registry, TEST_PUBLICATION );

			expect(
				registry
					.select( MODULES_READER_REVENUE_MANAGER )
					.hasFinishedResolution( 'getPublicationByID', [
						// eslint-disable-next-line sitekit/acronym-case
						TEST_PUBLICATION.organizationId,
						// eslint-disable-next-line sitekit/acronym-case
						TEST_PUBLICATION.publicationId,
					] )
			).toBe( true );

			expect(
				registry
					.select( MODULES_READER_REVENUE_MANAGER )
					.getPublicationID()
			).toEqual( TEST_PUBLICATION.publicationId ); // eslint-disable-line sitekit/acronym-case

			expect(
				registry
					.select( MODULES_READER_REVENUE_MANAGER )
					.getPublication()
			).toEqual( TEST_PUBLICATION );
		} );
	} );

	describe( 'provideSelectedSurveyQuestions', () => {
		let registry: Registry;

		function getSelectedQuestions() {
			return registry
				.select( CORE_FORMS )
				.getValue(
					EXPRESS_SETUP_CTA_FORMS.SURVEY,
					SURVEY_FORM.SELECTED_QUESTIONS
				);
		}

		beforeEach( () => {
			registry = createTestRegistry() as Registry;
		} );

		it( 'should select the first catalog question by default', () => {
			provideSelectedSurveyQuestions( registry );

			expect( getSelectedQuestions() ).toEqual( [
				{
					id: `preset-${ surveyQuestionCatalog[ 0 ].id }`,
					question: {
						presetQuestion: {
							questionId: surveyQuestionCatalog[ 0 ].id, // eslint-disable-line sitekit/acronym-case
							answerIds: [ 1, 2 ], // eslint-disable-line sitekit/acronym-case
						},
					},
				},
			] );
		} );

		it( 'should select the given questions', () => {
			const selectedQuestions = [
				{
					id: 'preset-7',
					question: { presetQuestion: { questionId: 7 } }, // eslint-disable-line sitekit/acronym-case
				},
			];

			provideSelectedSurveyQuestions( registry, selectedQuestions );

			expect( getSelectedQuestions() ).toEqual( selectedQuestions );
		} );
	} );
} );
