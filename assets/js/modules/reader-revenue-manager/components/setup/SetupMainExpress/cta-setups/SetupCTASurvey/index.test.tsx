/**
 * Reader Revenue Manager SetupCTASurvey component tests.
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
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import { VIEW_CONTEXT_MODULE_SETUP } from '@/js/googlesitekit/constants';
import { CORE_FEATURE_DISCOVERY } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import {
	EDIT_SCOPE,
	MODULES_ANALYTICS_4,
} from '@/js/modules/analytics-4/datastore/constants';
import { EXPRESS_SETUP_SCOPES } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import {
	draftSurveyCTA,
	publications,
	surveyQuestionCatalog,
} from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	MODULES_READER_REVENUE_MANAGER,
	SURVEY_CUSTOM_DIMENSIONS,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA,
	CTA_STATES,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { Publication } from '@/js/modules/reader-revenue-manager/datastore/publications';
import {
	providePublications,
	provideSelectedSurveyQuestions,
} from '@/js/modules/reader-revenue-manager/utils/test-utils';
import * as tracking from '@/js/util/tracking';
import {
	mockBrowserScrolling,
	mockIntersectionObserver,
	mockLocation,
} from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	fireEvent,
	freezeFetch,
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	render,
	waitFor,
} from '@tests/js/test-utils';
import SetupCTASurvey from './index';

jest.mock(
	'@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/PoweredBy',
	() => () => null
);

// Renders the real publication setup step alongside a button that completes
// it, so that navigation can be tested without submitting the step's form.
jest.mock(
	'@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/common-steps/StepPublicationSetup',
	() => {
		const { createElement, Fragment } =
			jest.requireActual( '@wordpress/element' );
		const actual = jest.requireActual(
			'@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/common-steps/StepPublicationSetup'
		);

		return {
			...actual,
			publicationSetupStep: {
				...actual.publicationSetupStep,
				Component: ( props: { onComplete: () => void } ) =>
					createElement(
						Fragment,
						null,
						createElement( actual.default, props ),
						createElement(
							'button',
							{ onClick: props.onComplete, type: 'button' },
							'Test: complete step'
						)
					),
			},
		};
	}
);

const STEP_CONTENT = {
	'connect-publication':
		'To set up a survey using Reader Revenue Manager, you will need to create a publication.',
	'terms-of-service':
		'To create a publication, you need to accept the Reader Revenue Manager Terms of Service.',
	'publication-policies':
		'To set up a survey using Reader Revenue Manager, you will need to add URLs to your publication’s policies.',
	'survey-questions': 'Select up to 3 questions for your survey',
	'survey-cta': 'Set up your survey CTA',
	'setup-complete': 'Your survey is published!',
};

const PROPERTY_ID = '123456';

const createCustomDimensionEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/create-custom-dimension'
);
const customDimensionsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/custom-dimensions'
);
const checkAccessEndpoint = new RegExp(
	'^/google-site-kit/v1/core/modules/data/check-access'
);

const ctaEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/cta\\b'
);

const publicationCTAsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
);

const userSettingsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/user-settings'
);

const CTA_ID = '5c3027196-gh6d';

const dashboardURL =
	'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard';

// Has accepted the terms of service and set both policy URLs.
const completePublication = publications[ 3 ] as Publication;

// Has not accepted the terms of service.
const publicationWithoutTerms = publications[ 2 ] as Publication;

/**
 * Connects the given publication with the given CTAs.
 *
 * @since 1.191.0
 * @since n.e.x.t Added the `ctas` parameter.
 * @private
 *
 * @param {Object}     registry    Registry to seed.
 * @param {Object}     publication Publication to connect.
 * @param {Array|null} [ctas]      Optional. The publication's CTAs, or `null` to leave them unloaded so the test can mock the request. Default no CTAs.
 * @return {void}
 */
function connectPublication(
	registry: Registry,
	publication: Publication,
	ctas: CTA[] | null = []
) {
	providePublications( registry, [ publication ] );

	const params = {
		/* eslint-disable sitekit/acronym-case -- `Id` is the identifier used by the API. */
		organizationID: publication.organizationId,
		publicationID: publication.publicationId,
		/* eslint-enable sitekit/acronym-case */
	};

	registry.dispatch( MODULES_READER_REVENUE_MANAGER ).setSettings( params );

	if ( ctas ) {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTAs( ctas, params );
	}

	registry
		.dispatch( MODULES_READER_REVENUE_MANAGER )
		.receiveGetPublicationSurveyQuestionCatalog(
			surveyQuestionCatalog,
			params
		);
}

// The steps after the survey questions step open only once a question is
// selected.
const STEPS_AFTER_SURVEY_QUESTIONS = [ 'survey-cta', 'setup-complete' ];

describe( 'SetupCTASurvey', () => {
	mockLocation();

	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

		provideUserAuthentication( registry, {
			grantedScopes: [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
		} );

		const moduleData = [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active: true,
				connected: false,
			},
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: true,
				connected: true,
			},
		];

		provideModules( registry, moduleData );
		provideModuleRegistrations( registry, moduleData );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( { publicationID: '' } );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );

		providePublications( registry, [] );

		provideSiteInfo( registry );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			propertyID: PROPERTY_ID,
			availableCustomDimensions: [],
		} );

		// The setup is shown once the user has access to the Analytics
		// property and the survey custom dimensions exist.
		providePropertyAccess( true );
		providePropertyDimensions( SURVEY_CUSTOM_DIMENSIONS );

		// The setup records its progress in the user settings.
		fetchMock.post( userSettingsEndpoint, {
			body: { lastActionedExpressSetups: {} },
			status: 200,
		} );
	} );

	function providePropertyAccess( access: boolean ) {
		registry
			.dispatch( CORE_MODULES )
			.receiveCheckModuleAccess(
				{ access },
				{ slug: MODULE_SLUG_ANALYTICS_4 }
			);
	}

	function providePropertyDimensions( dimensions: string[] ) {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetCustomDimensions( dimensions, {
				propertyID: PROPERTY_ID,
			} );
	}

	function expectOnlyProgressBar( container: Element ) {
		expect(
			container.querySelector( '.mdc-linear-progress' )
		).toBeInTheDocument();
		expect(
			container.querySelector( '.googlesitekit-stepper' )
		).not.toBeInTheDocument();
		expect(
			container.querySelector( '.googlesitekit-rrm-express-setup__error' )
		).not.toBeInTheDocument();
	}

	function expectErrorScreen( container: Element ) {
		expect(
			container.querySelector( '.googlesitekit-rrm-express-setup__error' )
		).toBeInTheDocument();
		expect(
			container.querySelector( '.googlesitekit-stepper' )
		).not.toBeInTheDocument();
		expect(
			container.querySelector( '.mdc-linear-progress' )
		).not.toBeInTheDocument();
	}

	describe( 'Analytics gate', () => {
		beforeEach( () => {
			global.location.href =
				'http://example.com/?cta=survey&step=connect-publication';
		} );

		function provideAnalyticsModule( active: boolean, connected: boolean ) {
			provideModules( registry, [
				{
					slug: MODULE_SLUG_READER_REVENUE_MANAGER,
					active: true,
					connected: false,
				},
				{ slug: MODULE_SLUG_ANALYTICS_4, active, connected },
			] );
		}

		it( 'should show the Analytics required screen when Analytics is not connected, without checking access or requesting scopes', async () => {
			provideAnalyticsModule( false, false );
			provideUserAuthentication( registry, { grantedScopes: [] } );
			provideUserCapabilities( registry );

			const { container, getByRole, getByText, waitForRegistry } = render(
				<SetupCTASurvey />,
				{ registry }
			);

			await waitForRegistry();

			expectErrorScreen( container );
			expect(
				getByText( 'We couldn’t set up your survey' )
			).toBeInTheDocument();
			expect(
				getByText( 'Google Analytics is required to set up a survey' )
			).toBeInTheDocument();
			expect(
				getByText(
					'Survey responses are recorded in Google Analytics. Connect Google Analytics to continue.'
				)
			).toBeInTheDocument();
			expect(
				getByRole( 'button', { name: 'Connect Analytics' } )
			).toBeInTheDocument();

			expect( fetchMock ).not.toHaveFetched( checkAccessEndpoint );
			expect( fetchMock ).not.toHaveFetched( customDimensionsEndpoint );
			expect(
				registry.select( CORE_USER ).getPermissionScopeError()
			).toBeNull();
		} );

		it( 'should start Analytics activation from the "Connect Analytics" button', async () => {
			provideAnalyticsModule( false, false );
			provideUserCapabilities( registry );

			const moduleActivationEndpoint = new RegExp(
				'^/google-site-kit/v1/core/modules/data/activation'
			);

			fetchMock.postOnce(
				moduleActivationEndpoint,
				new Promise( () => {} )
			);

			const { getByRole, waitForRegistry } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitForRegistry();

			fireEvent.click(
				getByRole( 'button', { name: 'Connect Analytics' } )
			);

			await waitFor( () => {
				expect( fetchMock ).toHaveFetched( moduleActivationEndpoint );
			} );
		} );

		it( 'should show the insufficient permissions screen when the user has no access to the property, without requesting scopes', async () => {
			providePropertyAccess( false );
			providePropertyDimensions( [] );
			provideUserAuthentication( registry, { grantedScopes: [] } );

			const { container, getByRole, getByText, waitForRegistry } = render(
				<SetupCTASurvey />,
				{ registry }
			);

			await waitForRegistry();

			expectErrorScreen( container );
			expect(
				getByText( 'We couldn’t set up your survey' )
			).toBeInTheDocument();
			expect(
				getByText(
					'We were unable to configure your Google Analytics account settings for your survey due to insufficient permissions'
				)
			).toBeInTheDocument();

			fireEvent.click(
				getByRole( 'button', { name: 'Return to dashboard' } )
			);

			expect( global.location.assign ).toHaveBeenCalledWith(
				dashboardURL
			);
			expect(
				registry.select( CORE_USER ).getPermissionScopeError()
			).toBeNull();
			expect( fetchMock ).not.toHaveFetched(
				createCustomDimensionEndpoint
			);
		} );

		it( 'should show the error screen when the access check fails', async () => {
			// Clears the access provided in the outer `beforeEach()`, so the
			// check is requested.
			registry
				.dispatch( CORE_MODULES )
				.receiveCheckModuleAccess(
					{ access: undefined },
					{ slug: MODULE_SLUG_ANALYTICS_4 }
				);

			fetchMock.post( checkAccessEndpoint, {
				body: {
					code: 'internal_server_error',
					message: 'Internal server error',
					data: { status: 500 },
				},
				status: 500,
			} );

			const { container, getByText } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitFor( () => {
				expect(
					getByText( /Internal server error/ )
				).toBeInTheDocument();
			} );

			expect( console ).toHaveErrored();
			expectErrorScreen( container );
			expect(
				registry.select( CORE_USER ).getPermissionScopeError()
			).toBeNull();
		} );

		it( 'should request the edit scope with the express setup scopes when a dimension is missing', async () => {
			provideUserAuthentication( registry, { grantedScopes: [] } );
			providePropertyDimensions( [ 'survey_question' ] );

			const { container, waitForRegistry } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitForRegistry();

			expectOnlyProgressBar( container );
			expect(
				registry.select( CORE_USER ).getPermissionScopeError()?.data
					?.scopes
			).toEqual( [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ] );
		} );

		it( 'should not request the edit scope when all the survey dimensions exist', async () => {
			provideUserAuthentication( registry, { grantedScopes: [] } );

			const { waitForRegistry } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitForRegistry();

			expect(
				registry.select( CORE_USER ).getPermissionScopeError()?.data
					?.scopes
			).toEqual( EXPRESS_SETUP_SCOPES );
		} );

		it( 'should not request any scope when the edit scope is already granted', async () => {
			providePropertyDimensions( [ 'survey_question' ] );

			// Holds the creation open, so the progress bar stays.
			fetchMock.post(
				createCustomDimensionEndpoint,
				new Promise( () => {} )
			);

			const { waitForRegistry } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitForRegistry();

			expect(
				registry.select( CORE_USER ).getPermissionScopeError()
			).toBeNull();
			expect( fetchMock ).toHaveFetched( createCustomDimensionEndpoint );
		} );
	} );

	describe( 'survey custom dimensions', () => {
		beforeEach( () => {
			global.location.href =
				'http://example.com/?cta=survey&step=connect-publication';
		} );

		it( 'should show only a progress bar while a required scope is missing', () => {
			provideUserAuthentication( registry, { grantedScopes: [] } );

			const { container } = render( <SetupCTASurvey />, { registry } );

			expectOnlyProgressBar( container );
			expect( fetchMock ).not.toHaveFetched(
				createCustomDimensionEndpoint
			);
		} );

		it( 'should show only a progress bar while the survey dimensions are created', async () => {
			providePropertyDimensions( [] );

			// Holds the creation open, so the progress bar stays.
			fetchMock.post(
				createCustomDimensionEndpoint,
				new Promise( () => {} )
			);

			const { container, waitForRegistry } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitForRegistry();

			expect( fetchMock ).toHaveFetched( createCustomDimensionEndpoint );
			expectOnlyProgressBar( container );
		} );

		it( 'should show the stepper and the first step once all the survey dimensions exist', async () => {
			providePropertyDimensions( [] );

			fetchMock.post(
				createCustomDimensionEndpoint,
				( _url: string, { body }: { body: string } ) => ( {
					body: JSON.parse( body ).data.customDimension,
					status: 200,
				} )
			);

			const { container, getByText } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'connect-publication' ] )
				).toBeInTheDocument();
			} );

			expect( fetchMock ).toHaveFetchedTimes(
				SURVEY_CUSTOM_DIMENSIONS.length,
				createCustomDimensionEndpoint
			);
			expect(
				container.querySelector( '.googlesitekit-stepper' )
			).toBeInTheDocument();
		} );

		it.each( [
			[
				'an insufficient permissions error',
				{
					code: 403,
					message: 'The caller does not have permission',
					data: { status: 403, reason: 'insufficientPermissions' },
				},
				'We were unable to configure your Google Analytics account settings for your survey due to insufficient permissions',
			],
			[
				'any other error',
				{
					code: 500,
					message: 'Internal error',
					data: { status: 500, reason: 'internalError' },
				},
				/Internal error/,
			],
		] )(
			'should show the error screen for %s, with a button that returns to the dashboard',
			async ( _, error, noticeText ) => {
				providePropertyDimensions( [] );

				fetchMock.post( createCustomDimensionEndpoint, {
					body: error,
					status: error.data.status,
				} );

				const { container, getByRole, getByText } = render(
					<SetupCTASurvey />,
					{ registry }
				);

				await waitFor( () => {
					expect(
						getByText( 'We couldn’t set up your survey' )
					).toBeInTheDocument();
				} );

				expect( console ).toHaveErrored();
				expect( getByText( noticeText ) ).toBeInTheDocument();
				expect(
					container.querySelector( '.googlesitekit-stepper' )
				).not.toBeInTheDocument();
				expect(
					container.querySelector( '.mdc-linear-progress' )
				).not.toBeInTheDocument();

				fireEvent.click(
					getByRole( 'button', { name: 'Return to dashboard' } )
				);

				expect( global.location.assign ).toHaveBeenCalledWith(
					dashboardURL
				);
			}
		);

		it( 'should link to the troubleshooting page for an insufficient permissions error', async () => {
			providePropertyDimensions( [] );

			fetchMock.post( createCustomDimensionEndpoint, {
				body: {
					code: 403,
					message: 'The caller does not have permission',
					data: { status: 403, reason: 'insufficientPermissions' },
				},
				status: 403,
			} );

			const { getByRole } = render( <SetupCTASurvey />, { registry } );

			await waitFor( () => {
				expect(
					getByRole( 'link', { name: /get help/ } )
				).toHaveAttribute(
					'href',
					expect.stringContaining(
						'error_id=analytics-4_insufficient_permissions'
					)
				);
			} );

			expect( console ).toHaveErrored();
		} );
	} );

	describe( 'opening with a ctaID', () => {
		beforeEach( () => {
			connectPublication( registry, completePublication );
		} );

		it( 'should show only a progress bar while the CTA is read', async () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }`;
			freezeFetch( ctaEndpoint );

			const { container } = render( <SetupCTASurvey />, { registry } );

			await waitFor( () => {
				expect( fetchMock ).toHaveFetched( ctaEndpoint );
			} );

			expectOnlyProgressBar( container );
		} );

		it( 'should open the first step that is not complete, filled from a draft, when the setup complete step is requested', async () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }&step=setup-complete`;
			fetchMock.getOnce( ctaEndpoint, {
				body: draftSurveyCTA,
				status: 200,
			} );

			const { container, getByLabelText, getByText } = render(
				<SetupCTASurvey />,
				{ registry }
			);

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'survey-cta' ] )
				).toBeInTheDocument();
			} );

			expect( global.location.href ).toContain( 'step=survey-cta' );
			expect( global.location.href ).toContain( `ctaID=${ CTA_ID }` );

			expect(
				container.querySelector( '.googlesitekit-stepper' )
			).toBeInTheDocument();

			expect( getByLabelText( 'CTA name' ) ).toHaveValue(
				'Reader survey'
			);
		} );

		it( 'should show the error screen with a Retry action that reads the CTA again', async () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }`;

			fetchMock.getOnce( ctaEndpoint, {
				body: {
					code: 500,
					message: 'Internal error',
					data: { status: 500 },
				},
				status: 500,
			} );

			const { container, getByRole, getByText } = render(
				<SetupCTASurvey />,
				{ registry }
			);

			await waitFor( () => {
				expect(
					getByText( 'We couldn’t set up your survey' )
				).toBeInTheDocument();
			} );

			expect( console ).toHaveErrored();
			expect( getByText( /Internal error/ ) ).toBeInTheDocument();

			expect(
				container.querySelector( '.googlesitekit-stepper' )
			).not.toBeInTheDocument();

			fetchMock.getOnce( ctaEndpoint, {
				body: draftSurveyCTA,
				status: 200,
			} );

			fireEvent.click( getByRole( 'button', { name: 'Retry' } ) );

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'survey-cta' ] )
				).toBeInTheDocument();
			} );

			expect( fetchMock ).toHaveFetchedTimes( 2, ctaEndpoint );
		} );
	} );

	it( 'renders its steps in order, with the survey steps before setup complete', async () => {
		global.location.href = 'http://example.com/';

		connectPublication( registry, publicationWithoutTerms );

		const { container, waitForRegistry } = render( <SetupCTASurvey />, {
			registry,
		} );

		await waitForRegistry();

		const steps = container.querySelectorAll(
			'.googlesitekit-stepper__step'
		);

		expect( steps ).toHaveLength( 6 );
		expect( steps[ 0 ] ).toHaveTextContent( 'Connect publication' );
		expect( steps[ 1 ] ).toHaveTextContent( 'Accept terms of service' );
		expect( steps[ 2 ] ).toHaveTextContent( 'Add publication policies' );
		expect( steps[ 3 ] ).toHaveTextContent( 'Survey questions' );
		expect( steps[ 4 ] ).toHaveTextContent( 'Survey CTA' );
		expect( steps[ 5 ] ).toHaveTextContent( 'Setup complete' );
	} );

	describe( 'existing CTA step', () => {
		it( 'shows the survey copy without the stepper', async () => {
			global.location.href =
				'http://example.com/?cta=survey&step=existing-cta';

			connectPublication( registry, completePublication );

			const { container, getByText, waitForRegistry } = render(
				<SetupCTASurvey />,
				{ registry }
			);

			await waitForRegistry();

			await waitFor( () => {
				expect(
					getByText(
						'We found an existing survey for this publication'
					)
				).toBeInTheDocument();
			} );

			expect(
				getByText( /Site Kit can’t create a survey/ )
			).toBeInTheDocument();
			expect(
				getByText( /To change who sees your survey/ )
			).toBeInTheDocument();
			expect(
				container.querySelector( '.googlesitekit-stepper' )
			).not.toBeInTheDocument();
		} );

		it( 'shows the stepper on a step in the sequence', async () => {
			global.location.href =
				'http://example.com/?cta=survey&step=terms-of-service';

			connectPublication( registry, publicationWithoutTerms );

			const { container, waitForRegistry } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitForRegistry();

			await waitFor( () => {
				expect(
					container.querySelector( '.googlesitekit-stepper' )
				).toBeInTheDocument();
			} );
		} );
	} );

	describe( 'existing survey check', () => {
		// A property whose custom dimensions aren't loaded yet, so reading them
		// fetches them.
		const UNLOADED_PROPERTY_ID = '654321';

		beforeEach( () => {
			global.location.href =
				'http://example.com/?cta=survey&step=terms-of-service';
		} );

		it( 'should show the existing CTA screen without the stepper, and not read the custom dimensions or request the Analytics edit scope', async () => {
			provideUserAuthentication( registry, {
				grantedScopes: EXPRESS_SETUP_SCOPES,
			} );
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.setPropertyID( UNLOADED_PROPERTY_ID );

			connectPublication( registry, publicationWithoutTerms, [
				draftSurveyCTA,
			] );

			const { container, getByText, waitForRegistry } = render(
				<SetupCTASurvey />,
				{ registry }
			);

			await waitFor( () => {
				expect(
					getByText(
						'We found an existing survey for this publication'
					)
				).toBeInTheDocument();
			} );

			await waitForRegistry();

			expect(
				container.querySelector( '.googlesitekit-stepper' )
			).not.toBeInTheDocument();
			expect( fetchMock ).not.toHaveFetched( customDimensionsEndpoint );
			expect( fetchMock ).not.toHaveFetched(
				createCustomDimensionEndpoint
			);
			expect(
				registry.select( CORE_USER ).getPermissionScopeError()
			).toBeNull();
		} );

		it( 'should show only a progress bar while the CTAs load', async () => {
			connectPublication( registry, publicationWithoutTerms, null );
			freezeFetch( publicationCTAsEndpoint );

			const { container } = render( <SetupCTASurvey />, { registry } );

			await waitFor( () => {
				expect( fetchMock ).toHaveFetched( publicationCTAsEndpoint );
			} );

			expectOnlyProgressBar( container );
		} );

		it( 'should read and create the custom dimensions when the publication has no survey', async () => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.setPropertyID( UNLOADED_PROPERTY_ID );

			connectPublication( registry, publicationWithoutTerms );

			fetchMock.getOnce( customDimensionsEndpoint, {
				body: [],
				status: 200,
			} );
			fetchMock.post(
				createCustomDimensionEndpoint,
				( _url: string, { body }: { body: string } ) => ( {
					body: JSON.parse( body ).data.customDimension,
					status: 200,
				} )
			);

			const { container, getByText } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'terms-of-service' ] )
				).toBeInTheDocument();
			} );

			expect( fetchMock ).toHaveFetched( customDimensionsEndpoint );
			expect( fetchMock ).toHaveFetchedTimes(
				SURVEY_CUSTOM_DIMENSIONS.length,
				createCustomDimensionEndpoint
			);
			expect(
				container.querySelector( '.googlesitekit-stepper' )
			).toBeInTheDocument();
		} );

		it( 'should show the error screen with a Retry action that reads the CTAs again', async () => {
			connectPublication( registry, publicationWithoutTerms, null );

			fetchMock.getOnce( publicationCTAsEndpoint, {
				body: {
					code: 500,
					message: 'Internal error',
					data: { status: 500 },
				},
				status: 500,
			} );

			const { container, getByRole, getByText } = render(
				<SetupCTASurvey />,
				{ registry }
			);

			await waitFor( () => {
				expect(
					getByText( 'We couldn’t set up your survey' )
				).toBeInTheDocument();
			} );

			expect( console ).toHaveErrored();
			expect( getByText( /Internal error/ ) ).toBeInTheDocument();
			expectErrorScreen( container );

			fetchMock.getOnce( publicationCTAsEndpoint, {
				body: [],
				status: 200,
			} );

			fireEvent.click( getByRole( 'button', { name: 'Retry' } ) );

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'terms-of-service' ] )
				).toBeInTheDocument();
			} );

			expect( fetchMock ).toHaveFetchedTimes(
				2,
				publicationCTAsEndpoint
			);
		} );

		it( 'should show only a progress bar, without the error, when reading the CTAs fails while the express setup scopes are missing', async () => {
			provideUserAuthentication( registry, { grantedScopes: [] } );

			connectPublication( registry, publicationWithoutTerms, null );

			fetchMock.getOnce( publicationCTAsEndpoint, {
				body: {
					code: 403,
					message: 'Insufficient permissions',
					data: { status: 403 },
				},
				status: 403,
			} );

			const { container } = render( <SetupCTASurvey />, { registry } );

			await waitFor( () => {
				expect(
					registry
						.select( MODULES_READER_REVENUE_MANAGER )
						.hasErrors()
				).toBe( true );
			} );

			expect( console ).toHaveErrored();
			expectOnlyProgressBar( container );
			expect(
				registry.select( CORE_USER ).getPermissionScopeError()?.data
					?.scopes
			).toEqual( EXPRESS_SETUP_SCOPES );
		} );
	} );

	describe( 'completing a step', () => {
		// `publications[ 2 ]` has not accepted the terms of service;
		// `publications[ 0 ]` has.
		it.each( [
			[
				'passes over the terms of service step when the terms are already accepted',
				publications[ 0 ],
				STEP_CONTENT[ 'publication-policies' ],
			],
			[
				'advances to the terms of service step when the terms are not accepted',
				publications[ 2 ],
				STEP_CONTENT[ 'terms-of-service' ],
			],
		] )( '%s', async ( _, publication, expectedContent ) => {
			global.location.href =
				'http://example.com/?cta=survey&step=connect-publication';

			connectPublication( registry, publication as Publication );

			const { getByRole, getByText, waitForRegistry } = render(
				<SetupCTASurvey />,
				{ registry }
			);

			await waitForRegistry();

			fireEvent.click(
				getByRole( 'button', { name: 'Test: complete step' } )
			);

			await waitFor( () => {
				expect( getByText( expectedContent ) ).toBeInTheDocument();
			} );
		} );
	} );

	describe( 'back navigation', () => {
		const publicationEndpoint = new RegExp(
			'^/google-site-kit/v1/modules/reader-revenue-manager/data/publication'
		);

		it.each( [
			[ 'connect-publication', false ],
			[ 'terms-of-service', false ],
			[ 'publication-policies', false ],
			[ 'survey-questions', true ],
			[ 'survey-cta', true ],
			[ 'setup-complete', false ],
		] )(
			'on the %s step, shows a back action: %s',
			async ( step, hasBack ) => {
				global.location.href = `http://example.com/?cta=survey&step=${ step }`;

				if ( step === 'terms-of-service' ) {
					connectPublication( registry, publicationWithoutTerms );
				} else if ( step !== 'connect-publication' ) {
					connectPublication( registry, completePublication );
				}

				if ( STEPS_AFTER_SURVEY_QUESTIONS.includes( step ) ) {
					provideSelectedSurveyQuestions( registry );
				}

				const { getByText, queryByRole } = render( <SetupCTASurvey />, {
					registry,
				} );

				await waitFor( () => {
					expect(
						getByText(
							STEP_CONTENT[ step as keyof typeof STEP_CONTENT ]
						)
					).toBeInTheDocument();
				} );

				if ( hasBack ) {
					expect(
						queryByRole( 'button', { name: 'Back' } )
					).toBeInTheDocument();
				} else {
					expect(
						queryByRole( 'button', { name: 'Back' } )
					).not.toBeInTheDocument();
				}
			}
		);

		it( 'opens the survey questions step from the survey CTA step', async () => {
			global.location.href =
				'http://example.com/?cta=survey&step=survey-cta';

			connectPublication( registry, completePublication );
			provideSelectedSurveyQuestions( registry );

			const { getByRole, getByText, waitForRegistry } = render(
				<SetupCTASurvey />,
				{ registry }
			);

			await waitForRegistry();

			fireEvent.click( getByRole( 'button', { name: 'Back' } ) );

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'survey-questions' ] )
				).toBeInTheDocument();
			} );

			expect( global.location.href ).toContain( 'step=survey-questions' );
		} );

		it( 'opens the publication policies step with the saved URLs from the survey questions step, and moves on without updating the unchanged publication', async () => {
			global.location.href =
				'http://example.com/?cta=survey&step=survey-questions';

			connectPublication( registry, completePublication );

			const { getByLabelText, getByRole, getByText, waitForRegistry } =
				render( <SetupCTASurvey />, { registry } );

			await waitForRegistry();

			fireEvent.click( getByRole( 'button', { name: 'Back' } ) );

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'publication-policies' ] )
				).toBeInTheDocument();
			} );

			expect( global.location.href ).toContain(
				'step=publication-policies'
			);

			expect( getByLabelText( 'Terms of service' ) ).toHaveValue(
				completePublication.publicationTosUrl // eslint-disable-line sitekit/acronym-case
			);
			expect( getByLabelText( 'Privacy policy' ) ).toHaveValue(
				completePublication.publicationPrivacyPolicyUrl // eslint-disable-line sitekit/acronym-case
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Submit policies' } )
			);

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'survey-questions' ] )
				).toBeInTheDocument();
			} );

			expect( fetchMock ).not.toHaveFetched( publicationEndpoint, {
				method: 'POST',
			} );
		} );
	} );

	it.each( Object.entries( STEP_CONTENT ) )(
		'renders the %s step content',
		async ( step, content ) => {
			global.location.href = `http://example.com/?step=${ step }`;

			// Each step's copy depends on the connected publication.
			if ( step === 'terms-of-service' ) {
				connectPublication( registry, publicationWithoutTerms );
			} else if ( step !== 'connect-publication' ) {
				connectPublication( registry, completePublication );
			}

			if ( STEPS_AFTER_SURVEY_QUESTIONS.includes( step ) ) {
				provideSelectedSurveyQuestions( registry );
			}

			const { getByText, queryByText } = render( <SetupCTASurvey />, {
				registry,
			} );

			await waitFor( () => {
				expect( getByText( content ) ).toBeInTheDocument();
			} );

			Object.entries( STEP_CONTENT )
				.filter( ( [ otherStep ] ) => otherStep !== step )
				.forEach( ( [ , otherContent ] ) => {
					expect(
						queryByText( otherContent )
					).not.toBeInTheDocument();
				} );
		}
	);

	it( 'opens the survey questions step in place of the survey CTA step while no question is selected', async () => {
		global.location.href = 'http://example.com/?cta=survey&step=survey-cta';

		connectPublication( registry, completePublication );

		const { getByText, queryByText } = render( <SetupCTASurvey />, {
			registry,
		} );

		await waitFor( () => {
			expect(
				getByText( STEP_CONTENT[ 'survey-questions' ] )
			).toBeInTheDocument();
		} );

		expect(
			queryByText( STEP_CONTENT[ 'survey-cta' ] )
		).not.toBeInTheDocument();
		expect( global.location.href ).toContain( 'step=survey-questions' );
	} );

	it( 'redirects an unknown step to the first incomplete step', async () => {
		global.location.href = 'http://example.com/?step=unknown-step';

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( { publicationID: '' } );

		const { getByText } = render( <SetupCTASurvey />, {
			registry,
		} );

		await waitFor( () => {
			expect(
				getByText( STEP_CONTENT[ 'connect-publication' ] )
			).toBeInTheDocument();
		} );

		expect( global.location.href ).toContain( 'step=connect-publication' );
	} );

	it( 'renders the survey details on the setup complete step', async () => {
		global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }&step=setup-complete`;

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( { snippetMode: 'sitewide', postTypes: [] } );

		connectPublication( registry, completePublication );

		// The published survey CTA identified by `ctaID`.
		fetchMock.getOnce( ctaEndpoint, {
			body: { ...draftSurveyCTA, state: CTA_STATES.ACTIVE },
			status: 200,
		} );

		const { getByRole, getByText, queryByText } = render(
			<SetupCTASurvey />,
			{ registry, features: [ 'rrmSurveyCTA' ] }
		);

		await waitFor( () => {
			expect(
				getByText( STEP_CONTENT[ 'setup-complete' ] )
			).toBeInTheDocument();
		} );

		[
			'Responses',
			'Placement',
			'Targeting',
			'Content',
			"Don't see it on your site?",
		].forEach( ( title ) => {
			expect(
				getByRole( 'heading', { name: title } )
			).toBeInTheDocument();
		} );

		expect( getByRole( 'link', { name: /Data Studio/ } ) ).toHaveAttribute(
			'href',
			// eslint-disable-next-line sitekit/acronym-case -- `Url` is the identifier used by the API.
			draftSurveyCTA.surveyConfig?.reportUrl
		);
		expect(
			queryByText( 'Survey details placeholder' )
		).not.toBeInTheDocument();
	} );

	it( 'renders the "View on your site" CTA on the setup complete step', async () => {
		global.location.href = 'http://example.com/?step=setup-complete';

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( { snippetMode: 'sitewide', postTypes: [] } );

		connectPublication( registry, completePublication );
		provideSelectedSurveyQuestions( registry );

		const { getByRole } = render( <SetupCTASurvey />, { registry } );

		await waitFor( () => {
			expect(
				getByRole( 'button', { name: /View on your site/i } )
			).toBeInTheDocument();
		} );
	} );

	describe( 'event tracking', () => {
		const { simulateAllIntersections } = mockIntersectionObserver();

		const eventCategory = `${ VIEW_CONTEXT_MODULE_SETUP }_rrm-express-setup_survey`;

		const settingsEndpoint = new RegExp(
			'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
		);
		const publicationEndpoint = new RegExp(
			'^/google-site-kit/v1/modules/reader-revenue-manager/data/publication(?:\\?|$)'
		);
		const ctasEndpoint = new RegExp(
			'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
		);

		let mockTrackEvent: jest.SpyInstance;

		beforeEach( () => {
			mockTrackEvent = jest
				.spyOn( tracking, 'trackEvent' )
				.mockImplementation( () => Promise.resolve() );
		} );

		afterEach( () => {
			mockTrackEvent.mockRestore();
		} );

		function getTrackedEvents( action: string ) {
			return mockTrackEvent.mock.calls.filter(
				( [ , trackedAction ] ) => trackedAction === action
			);
		}

		it( 'should track the start of the setup and of a survey step once it is in view', async () => {
			global.location.href =
				'http://example.com/?cta=survey&step=survey-questions';

			connectPublication( registry, completePublication );

			const { getByText, waitForRegistry } = render( <SetupCTASurvey />, {
				registry,
				viewContext: VIEW_CONTEXT_MODULE_SETUP,
			} );

			await waitForRegistry();

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'survey-questions' ] )
				).toBeInTheDocument();
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				eventCategory,
				'start_setup',
				'connected-publication'
			);
			expect( getTrackedEvents( 'start_step' ) ).toHaveLength( 0 );

			act( () => {
				simulateAllIntersections();
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				eventCategory,
				'start_step',
				'survey-questions'
			);
			expect( getTrackedEvents( 'start_setup' ) ).toHaveLength( 1 );
		} );

		it( 'should track the start of the setup when creating the survey dimensions fails', async () => {
			global.location.href =
				'http://example.com/?cta=survey&step=connect-publication';

			providePropertyDimensions( [] );

			fetchMock.post( createCustomDimensionEndpoint, {
				body: {
					code: 500,
					message: 'Internal error',
					data: { status: 500, reason: 'internalError' },
				},
				status: 500,
			} );

			const { getByText } = render( <SetupCTASurvey />, {
				registry,
				viewContext: VIEW_CONTEXT_MODULE_SETUP,
			} );

			await waitFor( () => {
				expect(
					getByText( 'We couldn’t set up your survey' )
				).toBeInTheDocument();
			} );

			expect( console ).toHaveErrored();

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				eventCategory,
				'start_setup',
				'no-publication'
			);
		} );

		describe( 'Analytics gate error screens', () => {
			function provideDisconnectedAnalytics() {
				provideModules( registry, [
					{
						slug: MODULE_SLUG_READER_REVENUE_MANAGER,
						active: true,
						connected: false,
					},
					{
						slug: MODULE_SLUG_ANALYTICS_4,
						active: false,
						connected: false,
					},
				] );
			}

			function provideNoPropertyAccess() {
				providePropertyAccess( false );
			}

			function provideFailedAccessCheck() {
				// Clears the access provided in the outer `beforeEach()`, so the
				// check runs.
				registry
					.dispatch( CORE_MODULES )
					.receiveCheckModuleAccess(
						{ access: undefined },
						{ slug: MODULE_SLUG_ANALYTICS_4 }
					);

				fetchMock.postOnce( checkAccessEndpoint, {
					body: {
						code: 'internal_server_error',
						message: 'Access check failed',
						data: { status: 500 },
					},
					status: 500,
				} );
			}

			beforeEach( () => {
				global.location.href =
					'http://example.com/?cta=survey&step=connect-publication';

				provideUserCapabilities( registry );
			} );

			it.each( [
				[
					'Analytics is not connected',
					provideDisconnectedAnalytics,
					false,
				],
				[
					'the user has no access to the property',
					provideNoPropertyAccess,
					false,
				],
				[ 'the access check fails', provideFailedAccessCheck, true ],
			] )(
				'should track the start of the setup once when %s',
				async ( _, provideGateState, logsError ) => {
					// The Analytics edit scope isn't needed on these screens.
					provideUserAuthentication( registry, {
						grantedScopes: EXPRESS_SETUP_SCOPES,
					} );
					provideGateState();

					const { container, waitForRegistry } = render(
						<SetupCTASurvey />,
						{ registry, viewContext: VIEW_CONTEXT_MODULE_SETUP }
					);

					await waitForRegistry();

					expectErrorScreen( container );

					if ( logsError ) {
						expect( console ).toHaveErrored();
					}

					expect( getTrackedEvents( 'start_setup' ) ).toEqual( [
						[ eventCategory, 'start_setup', 'no-publication' ],
					] );
				}
			);

			it( 'should not track the start of the setup without the express setup scopes', async () => {
				provideUserAuthentication( registry, { grantedScopes: [] } );
				provideDisconnectedAnalytics();

				const { container, waitForRegistry } = render(
					<SetupCTASurvey />,
					{ registry, viewContext: VIEW_CONTEXT_MODULE_SETUP }
				);

				await waitForRegistry();

				expectErrorScreen( container );
				expect( getTrackedEvents( 'start_setup' ) ).toHaveLength( 0 );
			} );
		} );

		it( 'should track the start of the setup on the existing CTA step', async () => {
			global.location.href =
				'http://example.com/?cta=survey&step=terms-of-service';

			provideUserAuthentication( registry, {
				grantedScopes: EXPRESS_SETUP_SCOPES,
			} );

			connectPublication( registry, publicationWithoutTerms, [
				draftSurveyCTA,
			] );

			const { getByText, waitForRegistry } = render( <SetupCTASurvey />, {
				registry,
				viewContext: VIEW_CONTEXT_MODULE_SETUP,
			} );

			await waitFor( () => {
				expect(
					getByText(
						'We found an existing survey for this publication'
					)
				).toBeInTheDocument();
			} );

			await waitForRegistry();

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				eventCategory,
				'start_setup',
				'connected-publication'
			);
			expect( getTrackedEvents( 'start_setup' ) ).toHaveLength( 1 );
		} );

		it( 'should track the completion of a step', async () => {
			global.location.href =
				'http://example.com/?cta=survey&step=connect-publication';

			connectPublication( registry, publications[ 0 ] as Publication );

			const { getByRole, getByText, waitForRegistry } = render(
				<SetupCTASurvey />,
				{
					registry,
					viewContext: VIEW_CONTEXT_MODULE_SETUP,
				}
			);

			await waitForRegistry();

			fireEvent.click(
				getByRole( 'button', { name: 'Test: complete step' } )
			);

			await waitFor( () => {
				expect(
					getByText( STEP_CONTENT[ 'publication-policies' ] )
				).toBeInTheDocument();
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				eventCategory,
				'complete_step',
				'connect-publication'
			);
			expect( getTrackedEvents( 'complete_setup' ) ).toHaveLength( 0 );
		} );

		describe( 'survey CTA step', () => {
			// A failed publish scrolls its error notice into view.
			mockBrowserScrolling();

			beforeEach( () => {
				global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }&step=survey-cta`;

				connectPublication( registry, completePublication );

				// Reads the draft the setup is resumed from.
				fetchMock.getOnce( ctaEndpoint, {
					body: draftSurveyCTA,
					status: 200,
				} );
			} );

			async function renderSurveyCTAStep() {
				// The survey CTA type is supported only with its feature flag.
				const result = render( <SetupCTASurvey />, {
					registry,
					viewContext: VIEW_CONTEXT_MODULE_SETUP,
					features: [ 'rrmSurveyCTA' ],
				} );

				await waitFor( () => {
					expect(
						result.getByText( STEP_CONTENT[ 'survey-cta' ] )
					).toBeInTheDocument();
				} );

				return result;
			}

			it( 'should track the start of the setup with the resume-draft label', async () => {
				await renderSurveyCTAStep();

				expect( mockTrackEvent ).toHaveBeenCalledWith(
					eventCategory,
					'start_setup',
					'resume-draft'
				);
				expect( getTrackedEvents( 'start_setup' ) ).toHaveLength( 1 );
			} );

			it( 'should track the completion of the step and of the setup once the CTA is published', async () => {
				fetchMock.post( settingsEndpoint, ( _url, opts ) => ( {
					body: JSON.parse( opts.body as string ).data,
					status: 200,
				} ) );
				fetchMock.postOnce( ctaEndpoint, {
					body: { ...draftSurveyCTA, state: 'ACTIVE' },
					status: 200,
				} );
				fetchMock.getOnce( publicationEndpoint, {
					body: completePublication,
					status: 200,
				} );
				fetchMock.getOnce( ctasEndpoint, {
					body: [ { ...draftSurveyCTA, state: 'ACTIVE' } ],
					status: 200,
				} );

				const { getByRole, getByText, waitForRegistry } =
					await renderSurveyCTAStep();

				fireEvent.click(
					getByRole( 'button', { name: 'Publish to your site' } )
				);

				await waitFor( () => {
					expect(
						getByText( STEP_CONTENT[ 'setup-complete' ] )
					).toBeInTheDocument();
				} );

				expect( mockTrackEvent ).toHaveBeenCalledWith(
					eventCategory,
					'complete_step',
					'survey-cta'
				);
				expect( mockTrackEvent ).toHaveBeenCalledWith(
					eventCategory,
					'complete_setup',
					undefined
				);

				// Bringing the setup complete step into view does not track the
				// completion of the setup again.
				act( () => {
					simulateAllIntersections();
				} );

				expect( mockTrackEvent ).toHaveBeenCalledWith(
					eventCategory,
					'start_step',
					'setup-complete'
				);
				expect( getTrackedEvents( 'complete_setup' ) ).toHaveLength(
					1
				);

				await waitForRegistry();
			} );

			it( 'should not track the completion of the step or of the setup when publishing fails', async () => {
				fetchMock.post( settingsEndpoint, ( _url, opts ) => ( {
					body: JSON.parse( opts.body as string ).data,
					status: 200,
				} ) );
				fetchMock.postOnce( ctaEndpoint, {
					body: {
						code: 'internal_server_error',
						message: 'CTA update failed',
						data: { status: 500 },
					},
					status: 500,
				} );

				const { getByRole, getByText } = await renderSurveyCTAStep();

				fireEvent.click(
					getByRole( 'button', { name: 'Publish to your site' } )
				);

				await waitFor( () => {
					expect(
						getByText( /CTA update failed/ )
					).toBeInTheDocument();
				} );

				expect( console ).toHaveErrored();

				expect( getTrackedEvents( 'complete_step' ) ).toHaveLength( 0 );
				expect( getTrackedEvents( 'complete_setup' ) ).toHaveLength(
					0
				);
			} );
		} );
	} );

	describe( 'recording setup progress', () => {
		function getSavedEntries(): Record< string, number | null >[] {
			return fetchMock
				.calls( userSettingsEndpoint )
				.map(
					( call ) =>
						JSON.parse( String( call[ 1 ]?.body ) ).data
							.lastActionedExpressSetups
				);
		}

		it( 'should save the step under survey:new when the URL has no ctaID', async () => {
			global.location.href =
				'http://example.com/?cta=survey&step=terms-of-service';

			connectPublication( registry, publicationWithoutTerms );

			render( <SetupCTASurvey />, { registry } );

			await waitFor( () => {
				expect( getSavedEntries() ).toEqual( [
					{ 'survey:new': expect.any( Number ) },
				] );
			} );
		} );

		it( 'should save the step under survey:<ctaID> when the URL has a ctaID', async () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }&step=survey-cta`;

			fetchMock.getOnce( ctaEndpoint, {
				body: draftSurveyCTA,
				status: 200,
			} );

			connectPublication( registry, completePublication );

			render( <SetupCTASurvey />, { registry } );

			await waitFor( () => {
				expect( getSavedEntries() ).toEqual( [
					{ [ `survey:${ CTA_ID }` ]: expect.any( Number ) },
				] );
			} );
		} );
	} );
	describe( 'resetting the incomplete setup reminder', () => {
		let resetReminder: jest.SpyInstance;

		beforeEach( () => {
			resetReminder = jest
				.spyOn(
					registry.dispatch( CORE_FEATURE_DISCOVERY ),
					'resetIncompleteSetupReminder'
				)
				.mockResolvedValue( undefined );
		} );

		afterEach( () => {
			resetReminder.mockRestore();
		} );

		it.each( Object.entries( STEP_CONTENT ) )(
			'should reset only for an incomplete step: %s',
			async ( step, content ) => {
				global.location.href = `http://example.com/?cta=survey&step=${ step }`;

				if ( step === 'terms-of-service' ) {
					connectPublication( registry, publicationWithoutTerms );
				} else if ( step !== 'connect-publication' ) {
					connectPublication( registry, completePublication );
				}

				if ( STEPS_AFTER_SURVEY_QUESTIONS.includes( step ) ) {
					provideSelectedSurveyQuestions( registry );
				}

				const { findByText } = render( <SetupCTASurvey />, {
					registry,
				} );

				expect( await findByText( content ) ).toBeInTheDocument();

				if ( step === 'setup-complete' ) {
					expect( resetReminder ).not.toHaveBeenCalled();
				} else {
					expect( resetReminder ).toHaveBeenCalledWith( 'survey' );
				}
			}
		);

		it( 'should not reset before the initial step resolves', async () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }`;

			connectPublication( registry, completePublication );
			freezeFetch( ctaEndpoint );

			render( <SetupCTASurvey />, { registry } );

			await waitFor( () => {
				expect( fetchMock ).toHaveFetched( ctaEndpoint );
			} );

			expect( resetReminder ).not.toHaveBeenCalled();
		} );
	} );
} );
