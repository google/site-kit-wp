/**
 * Reader Revenue Manager survey CTA `useSaveSurveyQuestions` hook.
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
 * WordPress dependencies
 */
import { useCallback } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Registry, useRegistry } from 'googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { SURVEY_FORM } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import { getSurveyConfig } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/utils';
import {
	useCTAID,
	useCreateExpressSetupCTA,
	useUpdateExpressSetupCTA,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks';
import { EXPRESS_SETUP_CTA_FORMS } from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_STATES,
	CTA_TYPES,
	type IdentifiedSurveyQuestion,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';

interface SaveSurveyQuestionsResult {
	response?: unknown;
	error?: unknown;
}

/**
 * Gets a callback that saves the selected survey questions to the survey CTA.
 *
 * Without a `ctaID` query arg, it creates the survey CTA as a draft, which sets
 * the `ctaID` query arg. With one, it updates that CTA's survey configuration,
 * leaving its state and display name unchanged.
 *
 * @since 1.194.0
 *
 * @return {Function} Callback that resolves to the request's result.
 */
export default function useSaveSurveyQuestions(): () => Promise< SaveSurveyQuestionsResult > {
	const registry = useRegistry() as unknown as Registry;

	const [ ctaID ] = useCTAID();

	const createExpressSetupCTA = useCreateExpressSetupCTA();
	const updateExpressSetupCTA = useUpdateExpressSetupCTA();

	return useCallback( () => {
		const { getValue } = registry.select( CORE_FORMS );

		const selectedQuestions = getValue(
			EXPRESS_SETUP_CTA_FORMS.SURVEY,
			SURVEY_FORM.SELECTED_QUESTIONS
		) as IdentifiedSurveyQuestion[] | undefined;

		const surveyText = getValue(
			EXPRESS_SETUP_CTA_FORMS.SURVEY,
			SURVEY_FORM.SURVEY_TEXT
		) as string | undefined;

		const config = getSurveyConfig( selectedQuestions || [], surveyText );

		if ( ! ctaID ) {
			return createExpressSetupCTA( {
				data: {
					type: CTA_TYPES.SURVEY,
					state: CTA_STATES.DRAFT,
					config,
				},
			} );
		}

		return updateExpressSetupCTA( {
			ctaID,
			data: {
				type: CTA_TYPES.SURVEY,
				config,
			},
		} );
	}, [ createExpressSetupCTA, ctaID, registry, updateExpressSetupCTA ] );
}
