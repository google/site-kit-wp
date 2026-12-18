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
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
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
	draftSurveyCTA,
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

// The published survey CTA, with a report URL, identified by `ctaID`.
const SURVEY_CTA = {
	...draftSurveyCTA,
	name: `organizations/${ ORGANIZATION_ID }/publications/${ PUBLICATION_ID }/ctas/${ SURVEY_CTA_ID }`,
	state: CTA_STATES.ACTIVE,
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

	registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

	providePublications( registry, publications );

	registry.dispatch( MODULES_READER_REVENUE_MANAGER ).receiveGetSettings( {
		organizationID: ORGANIZATION_ID,
		publicationID: PUBLICATION_ID,
		snippetMode: 'sitewide',
		postTypes: [],
	} );

	// The publication has no CTAs yet, so the setup steps are shown rather
	// than the existing CTA step.
	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.receiveGetPublicationCTAs( [], {
			organizationID: ORGANIZATION_ID,
			publicationID: PUBLICATION_ID,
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

// Provides the survey CTA identified by `ctaID`, which the setup created, and
// the publication's other CTAs. The survey CTA is left out of the list, as a
// survey in the list is taken for one that existed before the setup.
function provideSurveyCTA( registry: WPDataRegistry, otherCTAs: object[] ) {
	const params = {
		organizationID: ORGANIZATION_ID,
		publicationID: PUBLICATION_ID,
	};

	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.receiveGetPublicationCTAs( otherCTAs, params );

	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.receiveGetPublicationCTA( SURVEY_CTA, {
			...params,
			ctaID: SURVEY_CTA_ID,
		} );

	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.receiveGetPublicationSurveyQuestionCatalog(
			surveyQuestionCatalog,
			params
		);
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
	features: [ 'rrmSurveyCTA' ],
};
SetupComplete.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		connectPublication( registry, COMPLETE_PUBLICATION );
		provideSurveyCTA( registry, [] );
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
	features: [ 'rrmSurveyCTA' ],
};
SetupCompleteWithPreExistingCTAs.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		connectPublication( registry, COMPLETE_PUBLICATION );
		provideSurveyCTA( registry, [ PRE_EXISTING_CTA ] );
	},
};
SetupCompleteWithPreExistingCTAs.scenario = {};

export const ExistingSurvey = Template.bind( {} ) as Story;
ExistingSurvey.storyName = 'Existing Survey';
ExistingSurvey.parameters = {
	query: {
		...BASE_QUERY,
		step: termsOfServiceStep.slug,
	},
};
ExistingSurvey.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		connectPublication( registry, PUBLICATION_WITHOUT_TERMS );

		// The publication already has a survey, and the URL has no `ctaID`
		// to identify it as the one being edited.
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTAs( [ draftSurveyCTA ], {
				organizationID: ORGANIZATION_ID,
				publicationID: PUBLICATION_ID,
			} );
	},
};
ExistingSurvey.scenario = {};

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
		connectPublication( registry, COMPLETE_PUBLICATION );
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
		connectPublication( registry, COMPLETE_PUBLICATION );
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
