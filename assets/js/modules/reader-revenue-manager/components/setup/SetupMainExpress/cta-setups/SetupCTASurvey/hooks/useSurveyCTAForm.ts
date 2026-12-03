/**
 * Reader Revenue Manager survey CTA `useSurveyCTAForm` hook.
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
 * WordPress dependencies
 */
import { useCallback, useEffect, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import {
	Registry,
	Select,
	useDispatch,
	useRegistry,
	useSelect,
} from 'googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import {
	SURVEY_FORM,
	type SurveyFormValues,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import {
	filterSurveyFormEntriesByCatalog,
	toSurveyFormEntry,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/utils';
import {
	EXPRESS_SETUP_CTA_FORMS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	type CTA,
	CTA_TYPES,
	type IdentifiedSurveyQuestion,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { type SurveyQuestion as CatalogQuestion } from '@/js/modules/reader-revenue-manager/datastore/types';

/**
 * Gets a callback that fills the survey form from a survey CTA, for
 * `useEditedCTA()`.
 *
 * Once the survey question catalog loads, the predefined questions and
 * answers that it no longer has are removed from the filled form.
 *
 * @since n.e.x.t
 *
 * @return {Function} Callback that fills the survey form from a CTA.
 */
export default function useSurveyCTAForm(): ( cta: CTA ) => void {
	const registry = useRegistry() as unknown as Registry;
	const { setValues } = useDispatch( CORE_FORMS );

	const [ isCatalogCheckPending, setIsCatalogCheckPending ] =
		useState( false );

	const catalog: CatalogQuestion[] | undefined = useSelect(
		( select: Select ) =>
			isCatalogCheckPending
				? select(
						MODULES_READER_REVENUE_MANAGER
				  ).getSurveyQuestionCatalog()
				: undefined,
		[ isCatalogCheckPending ]
	);

	const fillForm = useCallback(
		( cta: CTA ) => {
			if ( cta.type !== CTA_TYPES.SURVEY ) {
				return;
			}

			const selectedQuestions = ( cta.surveyConfig?.questions || [] ).map(
				toSurveyFormEntry
			);

			const values: SurveyFormValues = {
				[ SURVEY_FORM.SELECTED_QUESTIONS ]: selectedQuestions,
				[ SURVEY_FORM.CUSTOM_QUESTIONS ]: selectedQuestions.filter(
					( { question } ) => !! question.customQuestion
				),
			};

			if ( cta.displayName ) {
				values[ SURVEY_FORM.DISPLAY_NAME ] = cta.displayName;
			}

			if ( cta.surveyConfig?.customMessage ) {
				values[ SURVEY_FORM.SURVEY_TEXT ] =
					cta.surveyConfig.customMessage;
			}

			setValues( EXPRESS_SETUP_CTA_FORMS.SURVEY, values );
			setIsCatalogCheckPending( true );
		},
		[ setValues ]
	);

	useEffect( () => {
		if ( ! isCatalogCheckPending || ! Array.isArray( catalog ) ) {
			return;
		}

		const selectedQuestions = registry
			.select( CORE_FORMS )
			.getValue(
				EXPRESS_SETUP_CTA_FORMS.SURVEY,
				SURVEY_FORM.SELECTED_QUESTIONS
			) as IdentifiedSurveyQuestion[] | undefined;

		setValues( EXPRESS_SETUP_CTA_FORMS.SURVEY, {
			[ SURVEY_FORM.SELECTED_QUESTIONS ]:
				filterSurveyFormEntriesByCatalog(
					selectedQuestions || [],
					catalog
				),
		} );

		setIsCatalogCheckPending( false );
	}, [ catalog, isCatalogCheckPending, registry, setValues ] );

	return fillForm;
}
