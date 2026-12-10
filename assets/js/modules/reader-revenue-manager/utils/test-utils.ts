/**
 * Reader Revenue Manager test utilities.
 *
 * Site Kit by Google, Copyright 2025 Google LLC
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
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { Registry } from '@/js/googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { SURVEY_FORM } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import { createPresetQuestionEntry } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/utils';
import { surveyQuestionCatalog } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	EXPRESS_SETUP_CTA_FORMS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { type IdentifiedSurveyQuestion } from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { Publication } from '@/js/modules/reader-revenue-manager/datastore/publications';

/**
 * Provides publications to the given registry.
 *
 * @since 1.187.0
 * @private
 *
 * @param {Registry|WPDataRegistry} registry     Data registry.
 * @param {Publication[]}           publications Publications list.
 * @return {void}
 */
export function providePublications(
	registry: Registry | WPDataRegistry,
	publications: Publication[]
) {
	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.receiveGetPublications( publications );

	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.finishResolution( 'getPublications', [] );
}

export function providePublication(
	registry: Registry | WPDataRegistry,
	publication: Publication
) {
	registry.dispatch( MODULES_READER_REVENUE_MANAGER ).receiveGetSettings( {
		/* eslint-disable sitekit/acronym-case */
		organizationID: publication.organizationId,
		publicationID: publication.publicationId,
		/* eslint-enable sitekit/acronym-case */
	} );

	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.finishResolution( 'getSettings', [] );

	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.receiveGetPublicationByID( publication, {
			/* eslint-disable sitekit/acronym-case */
			organizationID: publication.organizationId,
			publicationID: publication.publicationId,
			/* eslint-enable sitekit/acronym-case */
		} );

	registry.dispatch( MODULES_READER_REVENUE_MANAGER ).finishResolution(
		'getPublicationByID',
		/* eslint-disable sitekit/acronym-case -- `Id` is the identifier used by the API. */
		[ publication.organizationId, publication.publicationId ]
		/* eslint-enable sitekit/acronym-case */
	);
}

/**
 * Provides the selected questions of the survey express setup form.
 *
 * A selected question completes the survey questions step, so the steps after
 * it can open.
 *
 * @since 1.194.0
 * @private
 *
 * @param {Registry|WPDataRegistry} registry            Data registry.
 * @param {Array.<Object>}          [selectedQuestions] Optional. Selected questions. Defaults to the first question of the survey question catalog fixture.
 * @return {void}
 */
export function provideSelectedSurveyQuestions(
	registry: Registry | WPDataRegistry,
	selectedQuestions: IdentifiedSurveyQuestion[] = [
		createPresetQuestionEntry( surveyQuestionCatalog[ 0 ], [ '1', '2' ] ),
	]
) {
	registry.dispatch( CORE_FORMS ).setValues( EXPRESS_SETUP_CTA_FORMS.SURVEY, {
		[ SURVEY_FORM.SELECTED_QUESTIONS ]: selectedQuestions,
	} );
}

/**
 * Clicks "Save draft" once it is enabled, for a story's `play` function.
 *
 * "Save draft" is disabled until the step has loaded the CTA it compares the
 * form values with, so this waits for it, up to 5 seconds.
 *
 * @since n.e.x.t
 *
 * @return {Promise} Resolves once "Save draft" is clicked, or after 5 seconds.
 */
export async function clickSaveDraft() {
	for ( let attempt = 0; attempt < 50; attempt++ ) {
		const button = Array.from(
			document.querySelectorAll< HTMLButtonElement >( 'button' )
		).find( ( { textContent } ) => textContent === 'Save draft' );

		if ( button && ! button.disabled ) {
			button.click();
			return;
		}

		await new Promise( ( resolve ) => setTimeout( resolve, 100 ) );
	}
}
