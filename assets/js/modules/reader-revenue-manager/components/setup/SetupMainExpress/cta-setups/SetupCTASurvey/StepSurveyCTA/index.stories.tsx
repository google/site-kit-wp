/**
 * StepSurveyCTA Storybook stories.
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
import { cloneDeep } from 'lodash';
import { ElementType, ReactNode } from 'react';

/**
 * Internal dependencies
 */
import { Registry } from '@/js/googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { EXPRESS_SETUP_CTA_ID_UI_KEY } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import { SURVEY_FORM } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import { createPresetQuestionEntry } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/utils';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import { surveyQuestionCatalog } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	EXPRESS_SETUP_CTA_FORMS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { type IdentifiedSurveyQuestion } from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { providePublication } from '@/js/modules/reader-revenue-manager/utils/test-utils';
import { Story } from '@/js/types/Story';
import {
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
} from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import StepSurveyCTA from './index';

type StoryArgs = {
	formValues?: Record< string, unknown >;
	setupRegistry?: ( registry: Registry ) => void;
};

type StepSurveyCTAStory = Story & {
	args?: StoryArgs;
};

type Decorator = {
	( StoryComponent: ElementType, { args }: { args?: StoryArgs } ): ReactNode;
};

const validSettings = {
	publicationID: 'ABCDEFGH',
	organizationID: 'ABCD1234',
	publicationOnboardingState: 'ONBOARDING_ACTION_REQUIRED',
	publicationOnboardingStateChanged: false,
	contentPolicyState: '',
	policyInfoLink: '',
	snippetMode: 'post_types',
	postTypes: [ 'post' ],
	productID: 'valid-id',
	productIDs: [ 'valid' ],
	paymentOption: 'valid-option',
};

const publicationWithDisplayName = {
	organizationId: validSettings.organizationID,
	publicationId: validSettings.publicationID,
	displayName: 'Example Publication',
	onboardingState: validSettings.publicationOnboardingState,
};

const [ topicsQuestion, ageQuestion ] = surveyQuestionCatalog;

const customQuestionEntry: IdentifiedSurveyQuestion = {
	id: 'custom-question-1',
	question: {
		customQuestion: {
			displayText: 'How did you hear about us?',
			answerChoices: [
				{ displayText: 'Search engine' },
				{ displayText: 'Social media' },
				{ displayText: 'A friend' },
			],
		},
	},
};

const defaultFormValues = {
	[ SURVEY_FORM.SELECTED_QUESTIONS ]: [
		createPresetQuestionEntry( ageQuestion ),
	],
};

const filledFormValues = {
	[ SURVEY_FORM.DISPLAY_NAME ]: 'Reader survey',
	[ SURVEY_FORM.SURVEY_TEXT ]: 'Tell us a little about yourself',
	[ SURVEY_FORM.SELECTED_QUESTIONS ]: [
		createPresetQuestionEntry( topicsQuestion, [ '1', '2', '4', '6' ] ),
		customQuestionEntry,
		createPresetQuestionEntry( ageQuestion ),
	],
};

function Template() {
	return <StepSurveyCTA onComplete={ () => {} } onGoBack={ () => {} } />;
}

export const Default = Template.bind( {} ) as StepSurveyCTAStory;
Default.storyName = 'Default';
Default.args = {
	formValues: defaultFormValues,
};
Default.scenario = {};

export const Filled = Template.bind( {} ) as StepSurveyCTAStory;
Filled.storyName = 'Filled';
Filled.args = {
	formValues: filledFormValues,
};
Filled.scenario = {};

export const Error = Template.bind( {} ) as StepSurveyCTAStory;
Error.storyName = 'Error';
Error.args = {
	formValues: defaultFormValues,
	setupRegistry: ( registry ) => {
		registry.dispatch( MODULES_READER_REVENUE_MANAGER ).setErrorForAction(
			{
				code: 'internal_server_error',
				message: 'Internal server error',
				data: { status: 500 },
			},
			'submitChanges',
			[]
		);
	},
};
Error.scenario = {};

export default {
	title: 'Modules/ReaderRevenueManager/Setup/SetupMainExpress/SetupCTASurvey/StepSurveyCTA',
	component: StepSurveyCTA,
	parameters: {
		layout: 'fullscreen',
		features: [ 'rrmExpressSetup', 'rrmSurveyCTA' ],
	},
	decorators: [
		( ( StoryComponent, { args } ) => {
			function setupRegistry( registry: Registry ) {
				const moduleData = [
					{
						slug: MODULE_SLUG_READER_REVENUE_MANAGER,
						active: true,
						connected: true,
					},
				];

				provideSiteInfo( registry );
				provideModules( registry, moduleData );
				provideModuleRegistrations( registry, moduleData );
				providePublication( registry, publicationWithDisplayName );

				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( validSettings );

				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.finishResolution( 'getSettings', [] );

				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetPublicationSurveyQuestionCatalog(
						surveyQuestionCatalog,
						{
							organizationID: validSettings.organizationID,
							publicationID: validSettings.publicationID,
						}
					);

				// The draft CTA that the step publishes.
				registry
					.dispatch( CORE_UI )
					.setValue( EXPRESS_SETUP_CTA_ID_UI_KEY, '123' );

				// The store freezes the values it is given, so it gets a copy:
				// Storybook writes to the args again when a story re-renders.
				registry
					.dispatch( CORE_FORMS )
					.setValues(
						EXPRESS_SETUP_CTA_FORMS.SURVEY,
						cloneDeep( args?.formValues || {} )
					);

				args?.setupRegistry?.( registry );
			}

			return (
				<WithRegistrySetup func={ setupRegistry }>
					<StoryComponent />
				</WithRegistrySetup>
			);
		} ) as Decorator,
	],
};
