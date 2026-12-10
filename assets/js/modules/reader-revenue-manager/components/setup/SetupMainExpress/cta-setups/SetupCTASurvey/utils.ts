/**
 * Reader Revenue Manager survey CTA setup utilities.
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
 * External dependencies
 */
import { isEqual, uniqueId } from 'lodash';

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import {
	type CustomQuestion,
	type IdentifiedSurveyQuestion,
	type SurveyConfig,
	type SurveyConfigResponse,
	type SurveyQuestion,
	type SurveyQuestionResponse,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { type SurveyQuestion as CatalogQuestion } from '@/js/modules/reader-revenue-manager/datastore/types';
import { MAX_PRESET_ANSWERS } from './constants';
import { type CustomSurveyQuestion } from './CustomQuestionSideSheet/types';
import { type SurveyQuestionAnswer } from './SurveyQuestionRow/types';

/**
 * Gets the local ID of a predefined question.
 *
 * @since 1.194.0
 *
 * @param  questionID ID of the question in the catalog.
 * @return {string} Local ID of the question.
 */
export function getPresetQuestionID( questionID: number ): string {
	return `preset-${ questionID }`;
}

/**
 * Creates a new local ID for a custom question.
 *
 * @since 1.194.0
 *
 * @return {string} Local ID of the question.
 */
export function createCustomQuestionID(): string {
	return uniqueId( 'custom-question-' );
}

/**
 * Converts a custom question in the API's shape to the shape the custom
 * question side sheet takes.
 *
 * @since 1.194.0
 *
 * @param  customQuestion Custom question in the API's shape.
 * @return {Object} Custom question for the side sheet.
 */
export function toSideSheetQuestion(
	customQuestion: CustomQuestion
): CustomSurveyQuestion {
	return {
		question: customQuestion.displayText || '',
		answers: customQuestion.answerChoices.map(
			( { displayText } ) => displayText
		),
		category: customQuestion.categoryLabel || '',
	};
}

/**
 * Converts a custom question from the custom question side sheet to the API's
 * shape.
 *
 * @since 1.194.0
 *
 * @param  question Custom question from the side sheet.
 * @return {Object} Custom question in the API's shape.
 */
export function fromSideSheetQuestion(
	question: CustomSurveyQuestion
): CustomQuestion {
	const categoryLabel = question.category?.trim();

	return {
		displayText: question.question,
		answerChoices: question.answers.map( ( displayText ) => ( {
			displayText,
		} ) ),
		...( categoryLabel && { categoryLabel } ),
	};
}

/**
 * Gets the question text of a survey form entry.
 *
 * A predefined question that the catalog does not have has no text. Such
 * entries can reach a render before they are removed from the form.
 *
 * @since 1.194.0
 *
 * @param  entry   Survey form entry.
 * @param  catalog Survey question catalog.
 * @return {(string|undefined)} Question text; `undefined` if it is not known.
 */
export function getQuestionText(
	entry: IdentifiedSurveyQuestion,
	catalog: CatalogQuestion[] = []
): string | undefined {
	const { customQuestion, presetQuestion } = entry.question;

	if ( customQuestion ) {
		return customQuestion.displayText;
	}

	return catalog.find( ( { id } ) => id === presetQuestion?.questionId )
		?.label;
}

/**
 * Gets the answers of a custom question as `SurveyQuestionRow` answers.
 *
 * Custom answers have no API ID, so their index is used.
 *
 * @since 1.194.0
 *
 * @param  customQuestion Custom question in the API's shape.
 * @return {Array.<Object>} Answers for `SurveyQuestionRow`.
 */
export function getCustomQuestionAnswers(
	customQuestion: CustomQuestion
): SurveyQuestionAnswer[] {
	return customQuestion.answerChoices.map( ( { displayText }, index ) => ( {
		id: String( index ),
		label: displayText,
	} ) );
}

/**
 * Gets the answers of a catalog question as `SurveyQuestionRow` answers.
 *
 * @since 1.194.0
 *
 * @param  catalogQuestion Catalog question.
 * @return {Array.<Object>} Answers for `SurveyQuestionRow`.
 */
export function getCatalogQuestionAnswers(
	catalogQuestion: CatalogQuestion
): SurveyQuestionAnswer[] {
	return catalogQuestion.answers.map( ( { id, label } ) => ( {
		id: String( id ),
		label,
	} ) );
}

/**
 * Gets the answers a catalog question offers by default: the first five.
 *
 * @since 1.194.0
 *
 * @param  catalogQuestion Catalog question.
 * @return {Array.<string>} IDs of the default answers, as strings.
 */
export function getDefaultPresetAnswerIDs(
	catalogQuestion: CatalogQuestion
): string[] {
	return catalogQuestion.answers
		.slice( 0, MAX_PRESET_ANSWERS )
		.map( ( { id } ) => String( id ) );
}

/**
 * Creates a survey form entry for a predefined question.
 *
 * The chosen answers are kept only when the publisher chooses the answers of
 * the question.
 *
 * @since 1.194.0
 *
 * @param  catalogQuestion Catalog question.
 * @param  answerIDs       IDs of the chosen answers, as strings.
 * @return {Object} Survey form entry.
 */
export function createPresetQuestionEntry(
	catalogQuestion: CatalogQuestion,
	answerIDs: string[] = []
): IdentifiedSurveyQuestion {
	return {
		id: getPresetQuestionID( catalogQuestion.id ),
		question: {
			presetQuestion: {
				questionId: catalogQuestion.id,
				...( catalogQuestion.hasConfigurableAnswers && {
					answerIds: answerIDs.map( Number ),
				} ),
			},
		},
	};
}

/**
 * Converts a survey question as the API returns it to a survey form entry.
 *
 * A custom question gets a new local ID, and its server-assigned `id` is
 * left out.
 *
 * @since n.e.x.t
 *
 * @param  question Survey question as the API returns it.
 * @return {Object} Survey form entry.
 */
export function toSurveyFormEntry(
	question: SurveyQuestionResponse
): IdentifiedSurveyQuestion {
	if ( question.customQuestion ) {
		const { displayText, categoryLabel, answerChoices } =
			question.customQuestion;

		return {
			id: createCustomQuestionID(),
			question: {
				customQuestion: {
					...( displayText !== undefined && { displayText } ),
					...( categoryLabel !== undefined && { categoryLabel } ),
					answerChoices: ( answerChoices || [] ).map(
						( { displayText: answerText } ) => ( {
							displayText: answerText,
						} )
					),
				},
			},
		};
	}

	const { questionId, answerIds } = question.presetQuestion;

	return {
		id: getPresetQuestionID( questionId ),
		question: {
			presetQuestion: {
				questionId,
				...( answerIds?.length ? { answerIds: [ ...answerIds ] } : {} ),
			},
		},
	};
}

/**
 * Removes the predefined questions and answers that the catalog no longer has.
 *
 * @since n.e.x.t
 *
 * @param  entries Survey form entries.
 * @param  catalog Survey question catalog.
 * @return {Array.<Object>} Survey form entries the catalog has.
 */
export function filterSurveyFormEntriesByCatalog(
	entries: IdentifiedSurveyQuestion[],
	catalog: CatalogQuestion[]
): IdentifiedSurveyQuestion[] {
	return entries.reduce< IdentifiedSurveyQuestion[] >( ( result, entry ) => {
		const { presetQuestion } = entry.question;

		if ( ! presetQuestion ) {
			result.push( entry );
			return result;
		}

		const catalogQuestion = catalog.find(
			( { id } ) => id === presetQuestion.questionId
		);

		if ( ! catalogQuestion ) {
			return result;
		}

		if ( ! presetQuestion.answerIds ) {
			result.push( entry );
			return result;
		}

		const answerIds = presetQuestion.answerIds.filter( ( answerID ) =>
			catalogQuestion.answers.some( ( { id } ) => id === answerID )
		);

		result.push( {
			...entry,
			question: { presetQuestion: { ...presetQuestion, answerIds } },
		} );

		return result;
	}, [] );
}

/**
 * Gets the default survey text, shown above the survey questions.
 *
 * @since 1.194.0
 *
 * @return {string} Default survey text.
 */
export function getDefaultSurveyText(): string {
	return __(
		'Help us learn more about you by answering a few questions',
		'google-site-kit'
	);
}

/**
 * Gets the answer labels of a survey form entry.
 *
 * A predefined question with chosen answers shows only those answers.
 *
 * @since 1.194.0
 *
 * @param  entry   Survey form entry.
 * @param  catalog Survey question catalog.
 * @return {Array.<string>} Answer labels.
 */
export function getQuestionAnswerLabels(
	entry: IdentifiedSurveyQuestion,
	catalog: CatalogQuestion[] = []
): string[] {
	const { customQuestion, presetQuestion } = entry.question;

	if ( customQuestion ) {
		return getCustomQuestionAnswers( customQuestion ).map(
			( { label } ) => label
		);
	}

	const catalogQuestion = catalog.find(
		( { id } ) => id === presetQuestion?.questionId
	);

	if ( ! catalogQuestion ) {
		return [];
	}

	const answerIDs = presetQuestion?.answerIds?.map( String );

	return getCatalogQuestionAnswers( catalogQuestion )
		.filter( ( { id } ) => ! answerIDs || answerIDs.includes( id ) )
		.map( ( { label } ) => label );
}

/**
 * Gets the survey configuration of the selected questions and survey text.
 *
 * @since 1.194.0
 *
 * @param  selectedQuestions Selected survey form entries, in order.
 * @param  surveyText        Optional. Survey text; the default survey text is
 *                           used when it is empty or only spaces.
 * @return {Object} Survey configuration.
 */
export function getSurveyConfig(
	selectedQuestions: IdentifiedSurveyQuestion[],
	surveyText?: string
): SurveyConfig {
	return {
		questions: selectedQuestions.map( ( { question } ) => question ),
		customMessage: surveyText?.trim() || getDefaultSurveyText(),
	};
}

/**
 * Normalizes a survey question for comparison.
 *
 * The `id` the API sets on a custom question is left out, as are empty
 * optional fields, which the API and the survey form leave out alike.
 *
 * @since n.e.x.t
 *
 * @param  question Survey question, as the API returns it or as it is sent.
 * @return {Object} Normalized survey question.
 */
function normalizeSurveyQuestion(
	question: SurveyQuestionResponse
): SurveyQuestion {
	if ( question.customQuestion ) {
		const { displayText, categoryLabel, answerChoices } =
			question.customQuestion;

		return {
			customQuestion: {
				...( displayText ? { displayText } : {} ),
				...( categoryLabel ? { categoryLabel } : {} ),
				answerChoices: ( answerChoices || [] ).map(
					( { displayText: answerText } ) => ( {
						displayText: answerText,
					} )
				),
			},
		};
	}

	const { questionId, answerIds } = question.presetQuestion;

	return {
		presetQuestion: {
			questionId,
			...( answerIds?.length ? { answerIds } : {} ),
		},
	};
}

/**
 * Checks whether a survey configuration differs from the one last saved.
 *
 * The survey text and the questions, in order, are compared. The `id` the API
 * sets on each custom question is left out of the comparison.
 *
 * @since n.e.x.t
 *
 * @param  savedConfig Survey configuration as the API returns it.
 * @param  config      Survey configuration to compare.
 * @return {boolean} Whether the configuration differs from the saved one.
 */
export function hasSurveyConfigChanged(
	savedConfig: SurveyConfigResponse | undefined,
	config: SurveyConfig
): boolean {
	if (
		( savedConfig?.customMessage || '' ) !== ( config.customMessage || '' )
	) {
		return true;
	}

	return ! isEqual(
		( savedConfig?.questions || [] ).map( normalizeSurveyQuestion ),
		config.questions.map( normalizeSurveyQuestion )
	);
}
