/**
 * Reader Revenue Manager survey CTA setup utility tests.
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
import { surveyQuestionCatalog } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	type CustomQuestion,
	type IdentifiedSurveyQuestion,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import {
	createCustomQuestionID,
	createPresetQuestionEntry,
	filterSurveyFormEntriesByCatalog,
	fromSideSheetQuestion,
	getCatalogQuestionAnswers,
	getCustomQuestionAnswers,
	getDefaultPresetAnswerIDs,
	getDefaultSurveyText,
	getPresetQuestionID,
	getQuestionAnswerLabels,
	getQuestionText,
	getSurveyConfig,
	hasSurveyConfigChanged,
	toSideSheetQuestion,
	toSurveyFormEntry,
} from './utils';

describe( 'SetupCTASurvey utils', () => {
	const configurableQuestion = surveyQuestionCatalog.find(
		( { hasConfigurableAnswers, answers } ) =>
			hasConfigurableAnswers && answers.length > 5
	)!;
	const demographicQuestion = surveyQuestionCatalog.find(
		( { hasConfigurableAnswers } ) => ! hasConfigurableAnswers
	)!;

	const customQuestion: CustomQuestion = {
		displayText: 'How did you find us?',
		categoryLabel: 'Acquisition',
		answerChoices: [
			{ displayText: 'Search' },
			{ displayText: 'Social media' },
		],
	};

	describe( 'getPresetQuestionID', () => {
		it( 'returns the local ID of a predefined question', () => {
			expect( getPresetQuestionID( 12 ) ).toBe( 'preset-12' );
		} );
	} );

	describe( 'createCustomQuestionID', () => {
		it( 'returns a new custom question ID on each call', () => {
			const first = createCustomQuestionID();
			const second = createCustomQuestionID();

			expect( first ).toMatch( /^custom-question-\d+$/ );
			expect( second ).toMatch( /^custom-question-\d+$/ );
			expect( first ).not.toBe( second );
		} );
	} );

	describe( 'toSideSheetQuestion', () => {
		it( 'converts a custom question to the side sheet shape', () => {
			expect( toSideSheetQuestion( customQuestion ) ).toEqual( {
				question: 'How did you find us?',
				answers: [ 'Search', 'Social media' ],
				category: 'Acquisition',
			} );
		} );

		it( 'uses empty strings for a missing question text and category', () => {
			expect(
				toSideSheetQuestion( {
					answerChoices: [ { displayText: 'Yes' } ],
				} )
			).toEqual( {
				question: '',
				answers: [ 'Yes' ],
				category: '',
			} );
		} );
	} );

	describe( 'fromSideSheetQuestion', () => {
		it( 'converts a side sheet question to the API shape', () => {
			expect(
				fromSideSheetQuestion( {
					question: 'How did you find us?',
					answers: [ 'Search', 'Social media' ],
					category: 'Acquisition',
				} )
			).toEqual( customQuestion );
		} );

		it.each( [
			[ 'empty', '' ],
			[ 'blank', '   ' ],
			[ 'missing', undefined ],
		] )( 'leaves out the category when it is %s', ( _, category ) => {
			const question = fromSideSheetQuestion( {
				question: 'Question',
				answers: [ 'A', 'B' ],
				category,
			} );

			expect( question ).toEqual( {
				displayText: 'Question',
				answerChoices: [ { displayText: 'A' }, { displayText: 'B' } ],
			} );
			expect( question ).not.toHaveProperty( 'categoryLabel' );
		} );
	} );

	describe( 'getQuestionText', () => {
		it( 'returns the text of a custom question', () => {
			expect(
				getQuestionText(
					{ id: 'custom-question-1', question: { customQuestion } },
					surveyQuestionCatalog
				)
			).toBe( 'How did you find us?' );
		} );

		it( 'returns the catalog label of a predefined question', () => {
			expect(
				getQuestionText(
					createPresetQuestionEntry( demographicQuestion ),
					surveyQuestionCatalog
				)
			).toBe( demographicQuestion.label );
		} );

		it( 'returns `undefined` for a predefined question that is not in the catalog', () => {
			expect(
				getQuestionText(
					{
						id: 'preset-9999',
						question: { presetQuestion: { questionId: 9999 } },
					},
					surveyQuestionCatalog
				)
			).toBeUndefined();
		} );
	} );

	describe( 'getCustomQuestionAnswers', () => {
		it( 'uses the index of each answer as its ID', () => {
			expect( getCustomQuestionAnswers( customQuestion ) ).toEqual( [
				{ id: '0', label: 'Search' },
				{ id: '1', label: 'Social media' },
			] );
		} );
	} );

	describe( 'getCatalogQuestionAnswers', () => {
		it( 'turns the numeric answer IDs into strings', () => {
			const answers = getCatalogQuestionAnswers( configurableQuestion );

			expect( answers ).toEqual(
				configurableQuestion.answers.map( ( { id, label } ) => ( {
					id: String( id ),
					label,
				} ) )
			);
		} );
	} );

	describe( 'getDefaultPresetAnswerIDs', () => {
		it( 'returns the first five answers of a longer list', () => {
			expect( getDefaultPresetAnswerIDs( configurableQuestion ) ).toEqual(
				configurableQuestion.answers
					.slice( 0, 5 )
					.map( ( { id } ) => String( id ) )
			);
		} );

		it( 'returns every answer of a shorter list', () => {
			expect(
				getDefaultPresetAnswerIDs( {
					id: 1,
					label: 'Question',
					answers: [
						{ id: 3, label: 'A' },
						{ id: 4, label: 'B' },
					],
					hasConfigurableAnswers: true,
				} )
			).toEqual( [ '3', '4' ] );
		} );
	} );

	describe( 'createPresetQuestionEntry', () => {
		it( 'saves the chosen answers as numbers for a question with configurable answers', () => {
			expect(
				createPresetQuestionEntry( configurableQuestion, [ '3', '7' ] )
			).toEqual( {
				id: `preset-${ configurableQuestion.id }`,
				question: {
					presetQuestion: {
						questionId: configurableQuestion.id,
						answerIds: [ 3, 7 ],
					},
				},
			} );
		} );

		it( 'leaves out the answers for a question without configurable answers', () => {
			const entry = createPresetQuestionEntry( demographicQuestion, [
				'1',
				'2',
			] );

			expect( entry ).toEqual( {
				id: `preset-${ demographicQuestion.id }`,
				question: {
					presetQuestion: { questionId: demographicQuestion.id },
				},
			} );
			expect( entry.question.presetQuestion ).not.toHaveProperty(
				'answerIds'
			);
		} );
	} );

	describe( 'toSurveyFormEntry', () => {
		it( 'should give a predefined question its local ID, with its chosen answers', () => {
			expect(
				toSurveyFormEntry( {
					presetQuestion: { questionId: 4, answerIds: [ 3, 1 ] },
				} )
			).toEqual( {
				id: 'preset-4',
				question: {
					presetQuestion: { questionId: 4, answerIds: [ 3, 1 ] },
				},
			} );
		} );

		it.each( [
			[ 'no chosen answers', undefined ],
			[ 'an empty list of chosen answers', [] ],
		] )(
			'should leave out the answers of a predefined question with %s',
			( _, answerIds ) => {
				expect(
					toSurveyFormEntry( {
						presetQuestion: { questionId: 1, answerIds },
					} )
				).toEqual( {
					id: 'preset-1',
					question: { presetQuestion: { questionId: 1 } },
				} );
			}
		);

		it( 'should give a custom question a new local ID, without its API `id`', () => {
			const entry = toSurveyFormEntry( {
				customQuestion: { ...customQuestion, id: '1a2b3c4d' },
			} );

			expect( entry ).toEqual( {
				id: expect.stringMatching( /^custom-question-/ ),
				question: { customQuestion },
			} );
			expect( entry.question.customQuestion ).not.toHaveProperty( 'id' );
		} );

		it( 'should give each custom question a different local ID', () => {
			const question = { customQuestion };

			expect( toSurveyFormEntry( question ).id ).not.toBe(
				toSurveyFormEntry( question ).id
			);
		} );

		it( 'should leave out the text and category of a custom question that has none', () => {
			expect(
				toSurveyFormEntry( {
					customQuestion: {
						answerChoices: customQuestion.answerChoices,
					},
				} ).question
			).toEqual( {
				customQuestion: { answerChoices: customQuestion.answerChoices },
			} );
		} );
	} );

	describe( 'filterSurveyFormEntriesByCatalog', () => {
		const customEntry: IdentifiedSurveyQuestion = {
			id: 'custom-question-1',
			question: { customQuestion },
		};

		it( 'should remove a predefined question that the catalog no longer has, keeping the order of the others', () => {
			const entries: IdentifiedSurveyQuestion[] = [
				{
					id: 'preset-99',
					question: { presetQuestion: { questionId: 99 } },
				},
				customEntry,
				{
					id: 'preset-1',
					question: { presetQuestion: { questionId: 1 } },
				},
			];

			expect(
				filterSurveyFormEntriesByCatalog(
					entries,
					surveyQuestionCatalog
				)
			).toEqual( [ entries[ 1 ], entries[ 2 ] ] );
		} );

		it( 'should remove the chosen answers that the catalog question no longer offers', () => {
			expect(
				filterSurveyFormEntriesByCatalog(
					[
						{
							id: 'preset-4',
							question: {
								presetQuestion: {
									questionId: 4,
									answerIds: [ 3, 99, 1 ],
								},
							},
						},
					],
					surveyQuestionCatalog
				)
			).toEqual( [
				{
					id: 'preset-4',
					question: {
						presetQuestion: { questionId: 4, answerIds: [ 3, 1 ] },
					},
				},
			] );
		} );

		it( 'should keep custom questions, and predefined questions without chosen answers, unchanged', () => {
			const presetEntry: IdentifiedSurveyQuestion = {
				id: 'preset-1',
				question: { presetQuestion: { questionId: 1 } },
			};

			const result = filterSurveyFormEntriesByCatalog(
				[ customEntry, presetEntry ],
				surveyQuestionCatalog
			);

			expect( result[ 0 ] ).toBe( customEntry );
			expect( result[ 1 ] ).toBe( presetEntry );
		} );

		it( 'should remove every predefined question when the catalog is empty', () => {
			expect(
				filterSurveyFormEntriesByCatalog(
					[
						customEntry,
						{
							id: 'preset-1',
							question: { presetQuestion: { questionId: 1 } },
						},
					],
					[]
				)
			).toEqual( [ customEntry ] );
		} );
	} );

	describe( 'getDefaultSurveyText', () => {
		it( 'should return the default survey text', () => {
			expect( getDefaultSurveyText() ).toBe(
				'Help us learn more about you by answering a few questions'
			);
		} );
	} );

	describe( 'getQuestionAnswerLabels', () => {
		const [ topicsQuestion, ageQuestion ] = surveyQuestionCatalog;

		it( 'should return the answers of a custom question', () => {
			expect(
				getQuestionAnswerLabels( {
					id: 'custom-question-1',
					question: {
						customQuestion: {
							displayText: 'What is your favorite color?',
							answerChoices: [
								{ displayText: 'Red' },
								{ displayText: 'Blue' },
							],
						},
					},
				} )
			).toEqual( [ 'Red', 'Blue' ] );
		} );

		it( 'should return only the chosen answers of a predefined question, in catalog order', () => {
			expect(
				getQuestionAnswerLabels(
					{
						id: 'preset-4',
						question: {
							presetQuestion: {
								questionId: topicsQuestion.id,
								answerIds: [ 4, 2 ],
							},
						},
					},
					surveyQuestionCatalog
				)
			).toEqual( [ 'Business', 'Technology' ] );
		} );

		it( 'should return every answer of a predefined question without chosen answers', () => {
			expect(
				getQuestionAnswerLabels(
					{
						id: 'preset-1',
						question: {
							presetQuestion: { questionId: ageQuestion.id },
						},
					},
					surveyQuestionCatalog
				)
			).toEqual( ageQuestion.answers.map( ( { label } ) => label ) );
		} );

		it( 'should return no answers for a predefined question that is not in the catalog', () => {
			expect(
				getQuestionAnswerLabels(
					{
						id: 'preset-999',
						question: { presetQuestion: { questionId: 999 } },
					},
					surveyQuestionCatalog
				)
			).toEqual( [] );
		} );
	} );

	describe( 'getSurveyConfig', () => {
		const selectedQuestions: IdentifiedSurveyQuestion[] = [
			{
				id: 'custom-question-1',
				question: {
					customQuestion: {
						displayText: 'How did you find us?',
						answerChoices: [
							{ displayText: 'Search' },
							{ displayText: 'Social media' },
						],
						categoryLabel: 'Interests',
					},
				},
			},
			{
				id: 'preset-2',
				question: { presetQuestion: { questionId: 2 } },
			},
			{
				id: 'preset-1',
				question: {
					presetQuestion: { questionId: 1, answerIds: [ 3, 1 ] },
				},
			},
		];

		it( 'returns the questions in the order of the selection', () => {
			expect(
				getSurveyConfig( selectedQuestions, 'Tell us about you' )
					.questions
			).toEqual( [
				selectedQuestions[ 0 ].question,
				selectedQuestions[ 1 ].question,
				selectedQuestions[ 2 ].question,
			] );
		} );

		it( 'returns the survey text from the form, trimmed', () => {
			expect(
				getSurveyConfig( selectedQuestions, '  Tell us about you  ' )
					.customMessage
			).toBe( 'Tell us about you' );
		} );

		it.each( [
			[ 'undefined', undefined ],
			[ 'empty', '' ],
			[ 'only spaces', '   ' ],
		] )(
			'returns the default survey text when the survey text is %s',
			( _description, surveyText ) => {
				expect(
					getSurveyConfig( selectedQuestions, surveyText )
						.customMessage
				).toBe(
					'Help us learn more about you by answering a few questions'
				);
			}
		);
	} );

	describe( 'hasSurveyConfigChanged', () => {
		const config = {
			customMessage: 'Tell us about yourself',
			questions: [
				{ customQuestion },
				{ presetQuestion: { questionId: 4, answerIds: [ 3, 1 ] } },
				{ presetQuestion: { questionId: 1 } },
			],
		};

		// The configuration as the API returns it once saved.
		const savedConfig = {
			...config,
			questions: [
				{ customQuestion: { ...customQuestion, id: '1a2b3c4d' } },
				...config.questions.slice( 1 ),
			],
			reportUrl: 'https://lookerstudio.google.com/reporting/1',
		};

		it( 'should not count the custom question IDs the API sets as a change', () => {
			expect( hasSurveyConfigChanged( savedConfig, config ) ).toBe(
				false
			);
		} );

		it.each( [
			[
				'survey text',
				{ ...config, customMessage: 'Tell us more about yourself' },
			],
			[
				'question order',
				{ ...config, questions: [ ...config.questions ].reverse() },
			],
			[
				'chosen answer',
				{
					...config,
					questions: [
						config.questions[ 0 ],
						{
							presetQuestion: {
								questionId: 4,
								answerIds: [ 3, 2 ],
							},
						},
						config.questions[ 2 ],
					],
				},
			],
			[
				'custom question text',
				{
					...config,
					questions: [
						{
							customQuestion: {
								...customQuestion,
								displayText: 'Where did you hear about us?',
							},
						},
						...config.questions.slice( 1 ),
					],
				},
			],
		] )(
			'should count a different %s as a change',
			( _, changedConfig ) => {
				expect(
					hasSurveyConfigChanged( savedConfig, changedConfig )
				).toBe( true );
			}
		);

		it( 'should not count an empty category the API returns for a custom question without one as a change', () => {
			const questionWithoutCategory = fromSideSheetQuestion( {
				question: 'How did you find us?',
				answers: [ 'Search', 'A friend' ],
				category: '',
			} );

			expect(
				hasSurveyConfigChanged(
					{
						questions: [
							{
								customQuestion: {
									...questionWithoutCategory,
									id: '1a2b3c4d',
									categoryLabel: '',
								},
							},
						],
					},
					{
						questions: [
							{ customQuestion: questionWithoutCategory },
						],
					}
				)
			).toBe( false );
		} );

		it( 'should match a saved configuration with no questions to an empty list', () => {
			expect(
				hasSurveyConfigChanged(
					{ customMessage: 'Tell us about yourself' },
					{ customMessage: 'Tell us about yourself', questions: [] }
				)
			).toBe( false );
		} );

		it( 'should count a configuration that has not been saved as a change', () => {
			expect( hasSurveyConfigChanged( undefined, config ) ).toBe( true );
		} );
	} );
} );
