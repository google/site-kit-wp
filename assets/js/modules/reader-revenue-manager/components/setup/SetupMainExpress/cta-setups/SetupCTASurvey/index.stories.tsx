/**
 * Reader Revenue Manager SetupCTASurvey component stories.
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
 * External dependencies
 */
import { withQuery } from '@storybook/addon-queryparams';
import fetchMock from 'fetch-mock';
import { ElementType } from 'react';

/**
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import {
	EDIT_SCOPE,
	MODULES_ANALYTICS_4,
} from '@/js/modules/analytics-4/datastore/constants';
import {
	publicationPoliciesStep,
	publicationSetupStep,
	setupCompleteStep,
	termsOfServiceStep,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/common-steps';
import { EXPRESS_SETUP_SCOPES } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import {
	publications,
	surveyQuestionCatalog,
} from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	EXPRESS_SETUP_CTAS,
	MODULES_READER_REVENUE_MANAGER,
	SURVEY_CUSTOM_DIMENSIONS,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_STATES,
	CTA_TYPES,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { Publication } from '@/js/modules/reader-revenue-manager/datastore/publications';
import {
	providePublications,
	provideSelectedSurveyQuestions,
} from '@/js/modules/reader-revenue-manager/utils/test-utils';
import { Story } from '@/js/types/Story';
import {
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	provideUserInfo,
} from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import SetupCTASurvey from './index';
import { surveyCTAStep } from './StepSurveyCTA';
import { surveyQuestionsStep } from './StepSurveyQuestions';

const ORGANIZATION_ID = 'ABCD1234';
const PROPERTY_ID = '123456';

const createCustomDimensionEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/create-custom-dimension'
);
const PUBLICATION_ID = 'ABCD_123-4';
const CTA_ID = '5c3027196-gh6d';

/* eslint-disable sitekit/acronym-case -- `Id` and `Url` are the identifiers used by the API. */
const PUBLICATION_WITHOUT_TERMS = {
	...publications[ 2 ],
	organizationId: ORGANIZATION_ID,
	publicationId: PUBLICATION_ID,
} as Publication;

const PUBLICATION_WITHOUT_POLICIES = {
	...publications[ 0 ],
	organizationId: ORGANIZATION_ID,
	publicationId: PUBLICATION_ID,
} as Publication;

const COMPLETE_PUBLICATION = {
	...PUBLICATION_WITHOUT_POLICIES,
	publicationTosUrl: 'https://example.com/terms',
	publicationPrivacyPolicyUrl: 'https://example.com/privacy',
} as Publication;
/* eslint-enable sitekit/acronym-case */

const BASE_QUERY = {
	cta: EXPRESS_SETUP_CTAS.SURVEY,
};

const SURVEY_CTA_ID = 'a1b2c3';

const SURVEY_CTA = {
	name: `organizations/${ ORGANIZATION_ID }/publications/${ PUBLICATION_ID }/ctas/${ SURVEY_CTA_ID }`,
	type: CTA_TYPES.SURVEY,
	state: CTA_STATES.ACTIVE,
	surveyConfig: {
		questions: [],
		// eslint-disable-next-line sitekit/acronym-case -- `Url` is the identifier used by the API.
		reportUrl: 'https://lookerstudio.google.com/reporting/1',
	},
};

const PRE_EXISTING_CTA = {
	name: `organizations/${ ORGANIZATION_ID }/publications/${ PUBLICATION_ID }/ctas/1`,
	type: CTA_TYPES.NEWSLETTER_SIGNUP,
	state: CTA_STATES.ACTIVE,
};

function provideAnalyticsModule(
	registry: WPDataRegistry,
	{ active, connected }: { active: boolean; connected: boolean }
) {
	provideModules( registry, [
		{
			slug: MODULE_SLUG_READER_REVENUE_MANAGER,
			active: true,
			connected: true,
		},
		{
			slug: MODULE_SLUG_ANALYTICS_4,
			active,
			connected,
		},
	] );
}

function setupBaseRegistry( registry: WPDataRegistry ) {
	// The setup is shown once Analytics is connected and the user has access
	// to its property.
	provideAnalyticsModule( registry, { active: true, connected: true } );
	registry
		.dispatch( CORE_MODULES )
		.receiveCheckModuleAccess(
			{ access: true },
			{ slug: MODULE_SLUG_ANALYTICS_4 }
		);
	provideModuleRegistrations( registry );
	provideSiteInfo( registry );
	provideUserInfo( registry );
	// The edit scope is granted, so a missing survey dimension is created
	// without a request for it.
	provideUserAuthentication( registry, {
		grantedScopes: [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
	} );
	providePublications( registry, publications );

	registry.dispatch( MODULES_READER_REVENUE_MANAGER ).receiveGetSettings( {
		organizationID: ORGANIZATION_ID,
		publicationID: PUBLICATION_ID,
		snippetMode: 'sitewide',
		postTypes: [],
	} );

	registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
		propertyID: PROPERTY_ID,
		availableCustomDimensions: [],
	} );

	providePropertyDimensions( registry, SURVEY_CUSTOM_DIMENSIONS );
}

function providePropertyDimensions(
	registry: WPDataRegistry,
	dimensions: string[]
) {
	registry
		.dispatch( MODULES_ANALYTICS_4 )
		.receiveGetCustomDimensions( dimensions, { propertyID: PROPERTY_ID } );
}

function connectPublication(
	registry: WPDataRegistry,
	publication: Publication
) {
	providePublications( registry, [ ...publications, publication ] );
}

function provideCTAs( registry: WPDataRegistry, ctas: object[] ) {
	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.receiveGetPublicationCTAs( ctas, {
			organizationID: ORGANIZATION_ID,
			publicationID: PUBLICATION_ID,
		} );
}

function Template() {
	return <SetupCTASurvey />;
}

export const ConnectPublication = Template.bind( {} ) as Story;
ConnectPublication.storyName = '1. Connect Publication';
ConnectPublication.parameters = {
	query: {
		...BASE_QUERY,
		step: publicationSetupStep.slug,
	},
};
ConnectPublication.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setPublicationID( '' );
	},
};
ConnectPublication.scenario = {};

export const TermsOfService = Template.bind( {} ) as Story;
TermsOfService.storyName = '2. Terms of Service';
TermsOfService.parameters = {
	query: {
		...BASE_QUERY,
		step: termsOfServiceStep.slug,
	},
};
TermsOfService.args = {
	setupRegistry: ( registry: WPDataRegistry ) =>
		connectPublication( registry, PUBLICATION_WITHOUT_TERMS ),
};
TermsOfService.scenario = {};

export const PublicationPolicies = Template.bind( {} ) as Story;
PublicationPolicies.storyName = '3. Publication Policies';
PublicationPolicies.parameters = {
	query: {
		...BASE_QUERY,
		step: publicationPoliciesStep.slug,
	},
};
PublicationPolicies.args = {
	setupRegistry: ( registry: WPDataRegistry ) =>
		connectPublication( registry, PUBLICATION_WITHOUT_POLICIES ),
};
PublicationPolicies.scenario = {};

export const SurveyQuestions = Template.bind( {} ) as Story;
SurveyQuestions.storyName = '4. Survey Questions';
SurveyQuestions.parameters = {
	query: {
		...BASE_QUERY,
		step: surveyQuestionsStep.slug,
	},
};
SurveyQuestions.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		connectPublication( registry, COMPLETE_PUBLICATION );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationSurveyQuestionCatalog(
				surveyQuestionCatalog,
				{
					organizationID: ORGANIZATION_ID,
					publicationID: PUBLICATION_ID,
				}
			);
	},
};
SurveyQuestions.scenario = {};

export const SurveyCTA = Template.bind( {} ) as Story;
SurveyCTA.storyName = '5. Survey CTA';
SurveyCTA.parameters = {
	query: {
		...BASE_QUERY,
		step: surveyCTAStep.slug,
	},
};
SurveyCTA.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		connectPublication( registry, COMPLETE_PUBLICATION );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationSurveyQuestionCatalog(
				surveyQuestionCatalog,
				{
					organizationID: ORGANIZATION_ID,
					publicationID: PUBLICATION_ID,
				}
			);

		provideSelectedSurveyQuestions( registry );
	},
};
SurveyCTA.scenario = {};

export const SetupComplete = Template.bind( {} ) as Story;
SetupComplete.storyName = '6. Setup Complete';
SetupComplete.parameters = {
	query: {
		...BASE_QUERY,
		step: setupCompleteStep.slug,
		ctaID: SURVEY_CTA_ID,
	},
};
SetupComplete.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		connectPublication( registry, COMPLETE_PUBLICATION );
		provideCTAs( registry, [ SURVEY_CTA ] );
		provideSelectedSurveyQuestions( registry );
	},
};
SetupComplete.scenario = {};

export const SetupCompleteWithPreExistingCTAs = Template.bind( {} ) as Story;
SetupCompleteWithPreExistingCTAs.storyName =
	'7. Setup Complete - With Pre-existing CTAs';
SetupCompleteWithPreExistingCTAs.parameters = {
	query: {
		...BASE_QUERY,
		step: setupCompleteStep.slug,
		ctaID: SURVEY_CTA_ID,
	},
};
SetupCompleteWithPreExistingCTAs.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		connectPublication( registry, COMPLETE_PUBLICATION );
		provideCTAs( registry, [ PRE_EXISTING_CTA, SURVEY_CTA ] );
	},
};
SetupCompleteWithPreExistingCTAs.scenario = {};

export const CreatingDimensions = Template.bind( {} ) as Story;
CreatingDimensions.storyName = 'Creating Dimensions';
CreatingDimensions.parameters = {
	query: {
		...BASE_QUERY,
		step: publicationSetupStep.slug,
	},
};
CreatingDimensions.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		providePropertyDimensions( registry, [] );

		// Holds the creation open, so the progress bar stays.
		fetchMock.post(
			createCustomDimensionEndpoint,
			new Promise( () => {} ),
			{
				overwriteRoutes: true,
			}
		);
	},
};
CreatingDimensions.decorators = [
	( StoryComponent: ElementType ) => (
		// Pauses the progress bar animation, so VRT captures a stable frame.
		<div className="googlesitekit-vrt-animation-paused">
			<StoryComponent />
		</div>
	),
];
CreatingDimensions.scenario = {};

export const InsufficientPermissionsError = Template.bind( {} ) as Story;
InsufficientPermissionsError.storyName = 'Insufficient Permissions Error';
InsufficientPermissionsError.parameters = {
	query: {
		...BASE_QUERY,
		step: publicationSetupStep.slug,
	},
};
InsufficientPermissionsError.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		providePropertyDimensions( registry, [] );
		fetchMock.post(
			createCustomDimensionEndpoint,
			{
				body: {
					code: 403,
					message: 'The caller does not have permission',
					data: { status: 403, reason: 'insufficientPermissions' },
				},
				status: 403,
			},
			{ overwriteRoutes: true }
		);
	},
};
InsufficientPermissionsError.scenario = {
	readySelector: '.googlesitekit-rrm-express-setup__error',
};

export const AnalyticsNotConnected = Template.bind( {} ) as Story;
AnalyticsNotConnected.storyName = 'Analytics Not Connected';
AnalyticsNotConnected.parameters = {
	query: {
		...BASE_QUERY,
		step: publicationSetupStep.slug,
	},
};
AnalyticsNotConnected.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideUserCapabilities( registry );
		provideAnalyticsModule( registry, { active: false, connected: false } );
	},
};
AnalyticsNotConnected.scenario = {
	readySelector: '.googlesitekit-rrm-express-setup__error',
};

export const ErrorReadingCTA = Template.bind( {} ) as Story;
ErrorReadingCTA.storyName = 'Error reading CTA';
ErrorReadingCTA.parameters = {
	query: {
		...BASE_QUERY,
		ctaID: CTA_ID,
		step: surveyCTAStep.slug,
	},
};
ErrorReadingCTA.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		connectPublication( registry, COMPLETE_PUBLICATION );

		const params = {
			organizationID: ORGANIZATION_ID,
			publicationID: PUBLICATION_ID,
		};

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTAs( [], params );

		const args = [ ORGANIZATION_ID, PUBLICATION_ID, CTA_ID ];

		registry.dispatch( MODULES_READER_REVENUE_MANAGER ).setErrorForSelector(
			{
				code: 'internal_server_error',
				message: 'Internal server error',
				data: { status: 500 },
			},
			'getPublicationCTA',
			args
		);

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getPublicationCTA', args );
	},
};
ErrorReadingCTA.scenario = {
	readySelector: '.googlesitekit-rrm-express-setup__error',
};

export default {
	title: 'Modules/ReaderRevenueManager/Setup/SetupMainExpress/SetupCTASurvey',
	component: SetupCTASurvey,
	decorators: [
		withQuery,
		(
			StoryComponent: ElementType,
			{ args }: { args: Story[ 'args' ] }
		) => {
			function setupRegistry( registry: WPDataRegistry ) {
				setupBaseRegistry( registry );
				args?.setupRegistry?.( registry );
			}

			return (
				<WithRegistrySetup func={ setupRegistry }>
					<StoryComponent />
				</WithRegistrySetup>
			);
		},
	],
	parameters: {
		padding: 0,
	},
};
