/**
 * Reader Revenue Manager survey CTA `useSurveyCTAForm` hook tests.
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

// The survey configuration uses the field names of the `webcontentpublisher` API.
/* eslint-disable sitekit/acronym-case */

/**
 * Internal dependencies
 */
import { Registry } from '@/js/googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { SURVEY_FORM } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import {
	draftSurveyCTA,
	publications,
	surveyQuestionCatalog,
} from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	EXPRESS_SETUP_CTA_FORMS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	type IdentifiedSurveyQuestion,
	type SurveyCTA,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import {
	actHook as act,
	createTestRegistry,
	freezeFetch,
	renderHook,
	untilResolved,
	waitFor,
} from '@tests/js/test-utils';
import useSurveyCTAForm from './useSurveyCTAForm';

const PUBLICATION_PARAMS = {
	organizationID: publications[ 0 ].organizationId,
	publicationID: publications[ 0 ].publicationId,
};

const catalogEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/survey-question-catalog'
);

describe( 'useSurveyCTAForm', () => {
	let registry: Registry;

	function getFormValue( key: string ) {
		return registry
			.select( CORE_FORMS )
			.getValue( EXPRESS_SETUP_CTA_FORMS.SURVEY, key );
	}

	function provideCatalog() {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationSurveyQuestionCatalog(
				surveyQuestionCatalog,
				PUBLICATION_PARAMS
			);
	}

	function fillForm( cta: SurveyCTA ) {
		const { result } = renderHook( () => useSurveyCTAForm(), {
			registry,
		} );

		act( () => {
			result.current( cta );
		} );

		return result;
	}

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( PUBLICATION_PARAMS );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );
	} );

	describe( 'filling the form', () => {
		beforeEach( () => {
			provideCatalog();
		} );

		it( 'should return a stable callback', () => {
			const { result, rerender } = renderHook( () => useSurveyCTAForm(), {
				registry,
			} );

			const callback = result.current;

			rerender();

			expect( result.current ).toBe( callback );
		} );

		it( 'should fill the predefined and custom questions in order, with the same local IDs in both question keys', () => {
			fillForm( draftSurveyCTA );

			const selectedQuestions = getFormValue(
				SURVEY_FORM.SELECTED_QUESTIONS
			) as IdentifiedSurveyQuestion[];
			const customQuestions = getFormValue(
				SURVEY_FORM.CUSTOM_QUESTIONS
			) as IdentifiedSurveyQuestion[];

			expect( selectedQuestions ).toEqual( [
				{
					id: 'preset-4',
					question: {
						presetQuestion: {
							questionId: 4,
							answerIds: [ 3, 1, 2 ],
						},
					},
				},
				{
					id: expect.stringMatching( /^custom-question-/ ),
					question: {
						customQuestion: {
							displayText: 'Which section do you read most?',
							categoryLabel: 'Sections',
							answerChoices: [
								{ displayText: 'News' },
								{ displayText: 'Sport' },
							],
						},
					},
				},
				{
					id: 'preset-1',
					question: { presetQuestion: { questionId: 1 } },
				},
			] );

			// The `id` the API returns is not copied.
			expect( selectedQuestions[ 1 ].id ).not.toBe( '1a2b3c4d' );
			expect(
				selectedQuestions[ 1 ].question.customQuestion
			).not.toHaveProperty( 'id' );

			expect( customQuestions ).toEqual( [ selectedQuestions[ 1 ] ] );
		} );

		it( 'should fill the display name and survey text', () => {
			fillForm( draftSurveyCTA );

			expect( getFormValue( SURVEY_FORM.DISPLAY_NAME ) ).toBe(
				'Reader survey'
			);
			expect( getFormValue( SURVEY_FORM.SURVEY_TEXT ) ).toBe(
				'Tell us a little about yourself'
			);
		} );

		it( 'should leave out the keys the CTA has no value for, and fill empty question lists', () => {
			fillForm( {
				name: draftSurveyCTA.name,
				type: 'SURVEY',
				state: 'DRAFT',
			} );

			expect( getFormValue( SURVEY_FORM.DISPLAY_NAME ) ).toBeUndefined();
			expect( getFormValue( SURVEY_FORM.SURVEY_TEXT ) ).toBeUndefined();
			expect( getFormValue( SURVEY_FORM.SELECTED_QUESTIONS ) ).toEqual(
				[]
			);
			expect( getFormValue( SURVEY_FORM.CUSTOM_QUESTIONS ) ).toEqual(
				[]
			);
		} );
	} );

	describe( 'checking the form against the catalog', () => {
		const ctaWithRemovedQuestions: SurveyCTA = {
			...draftSurveyCTA,
			surveyConfig: {
				questions: [
					// Answer 99 is no longer offered.
					{
						presetQuestion: {
							questionId: 4,
							answerIds: [ 3, 99, 1 ],
						},
					},
					// Question 99 is no longer in the catalog.
					{ presetQuestion: { questionId: 99 } },
					...( draftSurveyCTA.surveyConfig?.questions || [] ).slice(
						1
					),
				],
			},
		};

		it( 'should remove the predefined questions and answers the catalog no longer has, once it loads', async () => {
			provideCatalog();

			fillForm( ctaWithRemovedQuestions );

			await waitFor( () => {
				expect(
					getFormValue( SURVEY_FORM.SELECTED_QUESTIONS )
				).toHaveLength( 3 );
			} );

			const selectedQuestions = getFormValue(
				SURVEY_FORM.SELECTED_QUESTIONS
			) as IdentifiedSurveyQuestion[];

			expect( selectedQuestions[ 0 ] ).toEqual( {
				id: 'preset-4',
				question: {
					presetQuestion: { questionId: 4, answerIds: [ 3, 1 ] },
				},
			} );
			expect(
				selectedQuestions[ 1 ].question.customQuestion?.displayText
			).toBe( 'Which section do you read most?' );
			expect( selectedQuestions[ 2 ].id ).toBe( 'preset-1' );
			expect( getFormValue( SURVEY_FORM.CUSTOM_QUESTIONS ) ).toEqual( [
				selectedQuestions[ 1 ],
			] );
		} );

		it( 'should not change the form while the catalog loads', () => {
			freezeFetch( catalogEndpoint );

			fillForm( ctaWithRemovedQuestions );

			expect(
				getFormValue( SURVEY_FORM.SELECTED_QUESTIONS )
			).toHaveLength( 4 );
		} );

		it( 'should not change the form after the catalog fails to load', async () => {
			fetchMock.getOnce( catalogEndpoint, {
				body: {
					code: 500,
					message: 'Internal error',
					data: { status: 500 },
				},
				status: 500,
			} );

			fillForm( ctaWithRemovedQuestions );

			await act( async () => {
				await untilResolved(
					registry,
					MODULES_READER_REVENUE_MANAGER
				).getPublicationSurveyQuestionCatalog(
					PUBLICATION_PARAMS.organizationID,
					PUBLICATION_PARAMS.publicationID
				);
			} );

			expect( console ).toHaveErrored();
			expect(
				getFormValue( SURVEY_FORM.SELECTED_QUESTIONS )
			).toHaveLength( 4 );
		} );

		it( 'should not change the form again once checked', async () => {
			provideCatalog();

			fillForm( ctaWithRemovedQuestions );

			await waitFor( () => {
				expect(
					getFormValue( SURVEY_FORM.SELECTED_QUESTIONS )
				).toHaveLength( 3 );
			} );

			const changedQuestions = [
				{
					id: 'preset-99',
					question: { presetQuestion: { questionId: 99 } },
				},
			];

			act( () => {
				registry
					.dispatch( CORE_FORMS )
					.setValues( EXPRESS_SETUP_CTA_FORMS.SURVEY, {
						[ SURVEY_FORM.SELECTED_QUESTIONS ]: changedQuestions,
					} );
			} );

			expect( getFormValue( SURVEY_FORM.SELECTED_QUESTIONS ) ).toEqual(
				changedQuestions
			);
		} );
	} );
} );
