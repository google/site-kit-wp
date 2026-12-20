/**
 * StepSurveyCTA component tests.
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
import { Registry } from 'googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { SURVEY_FORM } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import {
	publications,
	surveyQuestionCatalog,
} from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	EXPRESS_SETUP_CTA_FORMS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_STATES,
	CTA_TYPES,
	type IdentifiedSurveyQuestion,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { type Publication } from '@/js/modules/reader-revenue-manager/datastore/publications';
import { providePublications } from '@/js/modules/reader-revenue-manager/utils/test-utils';
import * as tracking from '@/js/util/tracking';
import {
	mockBrowserScrolling,
	mockLocation,
} from '@tests/js/mock-browser-utils';
import {
	createTestRegistry,
	fireEvent,
	freezeFetch,
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
	render,
	screen,
	waitFor,
} from '@tests/js/test-utils';
import StepSurveyCTA from '.';

const DEFAULT_SURVEY_TEXT =
	'Help us learn more about you by answering a few questions';

const validSettings = {
	publicationID: 'ABCDEFGH',
	organizationID: 'ABCD1234',
	publicationOnboardingState: 'ONBOARDING_ACTION_REQUIRED',
	publicationOnboardingStateChanged: false,
	contentPolicyState: '',
	policyInfoLink: '',
	snippetMode: 'per_post',
	postTypes: [ 'post' ],
	productID: 'valid-id',
	productIDs: [ 'valid' ],
	paymentOption: 'valid-option',
};

const settingsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
);

const updateCTAEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/cta(?:\\?|$)'
);

const publicationEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/publication(?:\\?|$)'
);

const ctasEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
);

const updatedCTA = {
	name: 'organizations/ABCD1234/publications/ABCDEFGH/ctas/123',
	type: CTA_TYPES.SURVEY,
	state: CTA_STATES.ACTIVE,
	displayName: 'My survey',
};

// The draft as the survey questions step saved it, before this step changes
// its name and survey text.
const draftCTA = {
	name: 'organizations/ABCD1234/publications/ABCDEFGH/ctas/123',
	type: CTA_TYPES.SURVEY,
	state: CTA_STATES.DRAFT,
	displayName: 'Survey',
	surveyConfig: {
		customMessage: DEFAULT_SURVEY_TEXT,
		questions: [],
	},
};

const testPublication = {
	...publications[ 0 ],
	displayName: 'Test Publication',
} as Publication;

const [ topicsQuestion ] = surveyQuestionCatalog;

const customEntry: IdentifiedSurveyQuestion = {
	id: 'custom-question-1',
	question: {
		customQuestion: {
			displayText: 'What is your favorite color?',
			answerChoices: [ { displayText: 'Red' }, { displayText: 'Blue' } ],
		},
	},
};

// A predefined question with the publisher's choice of answers.
const presetEntry: IdentifiedSurveyQuestion = {
	id: `preset-${ topicsQuestion.id }`,
	question: {
		presetQuestion: {
			questionId: topicsQuestion.id,
			answerIds: [ 2, 4 ],
		},
	},
};

const ageEntry: IdentifiedSurveyQuestion = {
	id: 'preset-1',
	question: { presetQuestion: { questionId: 1 } },
};

const formWithValues = {
	[ SURVEY_FORM.DISPLAY_NAME ]: 'My survey',
	[ SURVEY_FORM.SURVEY_TEXT ]: 'Tell us about yourself',
	[ SURVEY_FORM.SELECTED_QUESTIONS ]: [ customEntry, presetEntry ],
};

// Mocks the requests made after the CTA is updated: the publication and CTAs
// are refreshed, then the settings are saved.
function mockPostUpdateRequests( { mockSettings = true } = {} ) {
	fetchMock.getOnce( publicationEndpoint, {
		body: testPublication,
		status: 200,
	} );
	fetchMock.getOnce( ctasEndpoint, { body: [ updatedCTA ], status: 200 } );

	if ( mockSettings ) {
		fetchMock.postOnce( settingsEndpoint, ( url, opts ) => ( {
			body: JSON.parse( opts.body as string ).data,
			status: 200,
		} ) );
	}
}

function getPublishButton() {
	return screen.getByRole( 'button', { name: 'Publish to your site' } );
}

function getPreview() {
	return document.querySelector(
		'.googlesitekit-rrm-cta-preview-pane--survey'
	) as HTMLElement;
}

function getFormValue( key: string ) {
	return registry
		.select( CORE_FORMS )
		.getValue( EXPRESS_SETUP_CTA_FORMS.SURVEY, key );
}

let registry: Registry;

function renderStep(
	formValues: Record< string, unknown > = formWithValues,
	props: { onComplete?: () => void; onGoBack?: () => void } = {}
) {
	registry
		.dispatch( CORE_FORMS )
		.setValues( EXPRESS_SETUP_CTA_FORMS.SURVEY, formValues );

	return render(
		<StepSurveyCTA
			onComplete={ props.onComplete || jest.fn() }
			onGoBack={ props.onGoBack || jest.fn() }
		/>,
		{ registry, features: [ 'rrmSurveyCTA' ] }
	);
}

describe( 'StepSurveyCTA', () => {
	mockBrowserScrolling();

	mockLocation();

	beforeEach( () => {
		global.location.href =
			'http://example.com/?cta=survey&step=survey-cta&ctaID=123';

		registry = createTestRegistry();

		provideSiteInfo( registry );

		const moduleData = [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active: true,
				connected: true,
			},
		];

		provideModules( registry, moduleData );
		provideModuleRegistrations( registry, moduleData );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( validSettings );
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );

		providePublications( registry, [ testPublication ] );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationSurveyQuestionCatalog(
				surveyQuestionCatalog,
				{
					organizationID: validSettings.organizationID,
					publicationID: validSettings.publicationID,
				}
			);

		// The draft identified by the `ctaID` query arg, as last saved.
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTA( draftCTA, {
				organizationID: validSettings.organizationID,
				publicationID: validSettings.publicationID,
				ctaID: '123',
			} );

		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
	} );

	it( 'should render the title, the description and the sections', () => {
		renderStep();

		expect(
			screen.getByRole( 'heading', { name: 'Set up your survey CTA' } )
		).toBeInTheDocument();
		expect(
			screen.getByText(
				/Set up your survey CTA to start gathering valuable first-party feedback./
			)
		).toBeInTheDocument();

		expect(
			screen
				.getAllByRole( 'heading', { level: 2 } )
				.map( ( { textContent } ) => textContent )
		).toEqual( [
			'General details',
			'Survey text',
			'CTA settings',
			'CTAs placement',
		] );

		expect(
			screen.getByText(
				'You can always change your survey in Publisher Center'
			)
		).toBeInTheDocument();
	} );

	it( 'should render a back action that calls the back callback', () => {
		const onGoBack = jest.fn();
		const onComplete = jest.fn();

		renderStep( formWithValues, { onComplete, onGoBack } );

		fireEvent.click( screen.getByRole( 'button', { name: 'Back' } ) );

		expect( onGoBack ).toHaveBeenCalledTimes( 1 );
		expect( onComplete ).not.toHaveBeenCalled();
	} );

	describe( 'fields', () => {
		it( 'should set the defaults when the form has no values', () => {
			renderStep( {} );

			expect( screen.getByLabelText( 'CTA name' ) ).toHaveValue(
				'Survey'
			);
			expect( screen.getByLabelText( 'Header' ) ).toHaveValue(
				DEFAULT_SURVEY_TEXT
			);
			expect( getFormValue( SURVEY_FORM.DISPLAY_NAME ) ).toBe( 'Survey' );
			expect( getFormValue( SURVEY_FORM.SURVEY_TEXT ) ).toBe(
				DEFAULT_SURVEY_TEXT
			);
		} );

		it( 'should show the values already in the form', () => {
			renderStep();

			expect( screen.getByLabelText( 'CTA name' ) ).toHaveValue(
				'My survey'
			);
			expect( screen.getByLabelText( 'Header' ) ).toHaveValue(
				'Tell us about yourself'
			);
		} );

		it( 'should not replace an empty value with the default', () => {
			renderStep( {
				[ SURVEY_FORM.DISPLAY_NAME ]: '',
				[ SURVEY_FORM.SURVEY_TEXT ]: '',
			} );

			expect( screen.getByLabelText( 'CTA name' ) ).toHaveValue( '' );
			expect( screen.getByLabelText( 'Header' ) ).toHaveValue( '' );
		} );

		it( 'should keep the values after the step mounts again', () => {
			const { unmount } = renderStep( {} );

			fireEvent.change( screen.getByLabelText( 'CTA name' ), {
				target: { value: 'Reader survey' },
			} );
			fireEvent.change( screen.getByLabelText( 'Header' ), {
				target: { value: 'A few questions' },
			} );

			unmount();

			render(
				<StepSurveyCTA
					onComplete={ jest.fn() }
					onGoBack={ jest.fn() }
				/>,
				{ registry, features: [ 'rrmSurveyCTA' ] }
			);

			expect( screen.getByLabelText( 'CTA name' ) ).toHaveValue(
				'Reader survey'
			);
			expect( screen.getByLabelText( 'Header' ) ).toHaveValue(
				'A few questions'
			);
		} );
	} );

	describe( '"Publish to your site"', () => {
		it( 'should be enabled when both fields have a value and the URL has a ctaID', () => {
			renderStep();

			expect( getPublishButton() ).toBeEnabled();
		} );

		it.each( [
			[ 'the CTA name is empty', SURVEY_FORM.DISPLAY_NAME, '' ],
			[
				'the CTA name contains only spaces',
				SURVEY_FORM.DISPLAY_NAME,
				'   ',
			],
			[ 'the header is empty', SURVEY_FORM.SURVEY_TEXT, '' ],
			[
				'the header contains only spaces',
				SURVEY_FORM.SURVEY_TEXT,
				'   ',
			],
		] )( 'should be disabled when %s', ( _, key, value ) => {
			renderStep( { ...formWithValues, [ key ]: value } );

			expect( getPublishButton() ).toBeDisabled();
		} );

		it( 'should be disabled when the URL has no ctaID', () => {
			global.location.href =
				'http://example.com/?cta=survey&step=survey-cta';

			renderStep();

			expect( getPublishButton() ).toBeDisabled();
		} );
	} );

	describe( 'preview', () => {
		it( 'should show the publication name, the header and a custom question with its answers', () => {
			renderStep();

			const preview = getPreview();

			expect( preview ).toHaveTextContent( 'Test Publication' );
			expect( preview ).toHaveTextContent( 'Tell us about yourself' );
			expect( preview ).toHaveTextContent( 'question 1 of 2' );
			expect( preview ).toHaveTextContent(
				'What is your favorite color?'
			);
			expect( preview ).toHaveTextContent( 'Red' );
			expect( preview ).toHaveTextContent( 'Blue' );
		} );

		it( 'should show only the chosen answers of a predefined question', () => {
			renderStep( {
				...formWithValues,
				[ SURVEY_FORM.SELECTED_QUESTIONS ]: [
					presetEntry,
					customEntry,
				],
			} );

			const answers = Array.from(
				getPreview().querySelectorAll(
					'.googlesitekit-rrm-cta-preview-pane__survey-answer'
				)
			).map( ( { textContent } ) => textContent );

			expect( getPreview() ).toHaveTextContent( topicsQuestion.label );
			expect( answers ).toEqual( [ 'Business', 'Technology' ] );
		} );

		it( 'should show every answer of a predefined question without chosen answers', () => {
			renderStep( {
				...formWithValues,
				[ SURVEY_FORM.SELECTED_QUESTIONS ]: [ ageEntry ],
			} );

			expect(
				getPreview().querySelectorAll(
					'.googlesitekit-rrm-cta-preview-pane__survey-answer'
				)
			).toHaveLength( surveyQuestionCatalog[ 1 ].answers.length );
		} );

		it( 'should not show the question counter when one question is selected', () => {
			renderStep( {
				...formWithValues,
				[ SURVEY_FORM.SELECTED_QUESTIONS ]: [ customEntry ],
			} );

			expect( getPreview() ).toHaveTextContent(
				'What is your favorite color?'
			);
			expect( getPreview() ).not.toHaveTextContent( /question 1 of/ );
		} );

		it( 'should update as the header changes', () => {
			renderStep();

			fireEvent.change( screen.getByLabelText( 'Header' ), {
				target: { value: 'A brand new header' },
			} );

			expect( getPreview() ).toHaveTextContent( 'A brand new header' );
			expect( getPreview() ).not.toHaveTextContent(
				'Tell us about yourself'
			);
		} );
	} );

	describe( 'publishing', () => {
		it( 'should disable both actions while publishing', async () => {
			freezeFetch( updateCTAEndpoint );

			renderStep();

			const backButton = screen.getByRole( 'button', { name: 'Back' } );

			expect( backButton ).toBeEnabled();
			expect( getPublishButton() ).toBeEnabled();

			fireEvent.click( getPublishButton() );

			await waitFor( () => {
				expect( getPublishButton() ).toBeDisabled();
			} );

			expect( backButton ).toBeDisabled();
		} );

		it( 'should save the settings, update the CTA in one request, then call onComplete', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setSnippetMode( 'post_types' );

			// Used for both `submitChanges()` and the save after the update.
			fetchMock.post( settingsEndpoint, ( url, opts ) => ( {
				body: JSON.parse( opts.body as string ).data,
				status: 200,
			} ) );
			fetchMock.postOnce( updateCTAEndpoint, {
				body: updatedCTA,
				status: 200,
			} );
			mockPostUpdateRequests( { mockSettings: false } );

			const onComplete = jest.fn( () => {
				// The settings are saved before the CTA is updated, then again
				// after the publication and CTAs are refreshed.
				expect( fetchMock ).toHaveFetchedTimes( 2, settingsEndpoint );
				expect( fetchMock ).toHaveFetchedTimes(
					1,
					publicationEndpoint
				);
				expect( fetchMock ).toHaveFetchedTimes( 1, ctasEndpoint );
			} );

			renderStep(
				{
					...formWithValues,
					[ SURVEY_FORM.DISPLAY_NAME ]: '  My survey  ',
					[ SURVEY_FORM.SURVEY_TEXT ]: '  Tell us about yourself  ',
				},
				{ onComplete }
			);

			fireEvent.click( getPublishButton() );

			await waitFor( () => {
				expect( onComplete ).toHaveBeenCalledTimes( 1 );
			} );

			expect( fetchMock ).toHaveFetchedTimes( 1, updateCTAEndpoint );
			expect( fetchMock ).toHaveFetched( updateCTAEndpoint, {
				body: {
					data: {
						organizationID: validSettings.organizationID,
						publicationID: validSettings.publicationID,
						ctaID: '123',
						data: {
							displayName: 'My survey',
							state: CTA_STATES.ACTIVE,
							type: CTA_TYPES.SURVEY,
							config: {
								customMessage: 'Tell us about yourself',
								questions: [
									customEntry.question,
									presetEntry.question,
								],
							},
						},
					},
				},
			} );

			const [ firstSettingsCall ] = fetchMock.calls( settingsEndpoint );

			expect(
				JSON.parse( firstSettingsCall[ 1 ]?.body as string ).data
			).toMatchObject( { snippetMode: 'post_types' } );
		} );

		it( 'should show the error and keep the values when saving the settings fails', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setSnippetMode( 'post_types' );

			fetchMock.postOnce( settingsEndpoint, {
				body: {
					code: 'internal_server_error',
					message: 'Settings save failed',
					data: { status: 500 },
				},
				status: 500,
			} );

			const onComplete = jest.fn();

			renderStep( formWithValues, { onComplete } );

			fireEvent.click( getPublishButton() );

			await waitFor( () => {
				expect( screen.getByRole( 'status' ) ).toHaveTextContent(
					/Settings save failed/
				);
			} );

			expect( fetchMock ).not.toHaveFetched( updateCTAEndpoint );
			expect( onComplete ).not.toHaveBeenCalled();
			expect( screen.getByLabelText( 'CTA name' ) ).toHaveValue(
				'My survey'
			);
			expect( screen.getByLabelText( 'Header' ) ).toHaveValue(
				'Tell us about yourself'
			);
			expect( getPublishButton() ).toBeEnabled();
			expect( console ).toHaveErrored();
		} );

		it( 'should show the error and keep the values when updating the CTA fails', async () => {
			fetchMock.postOnce( updateCTAEndpoint, {
				body: {
					code: 'internal_server_error',
					message: 'CTA update failed',
					data: { status: 500 },
				},
				status: 500,
			} );

			const onComplete = jest.fn();

			renderStep( formWithValues, { onComplete } );

			fireEvent.click( getPublishButton() );

			await waitFor( () => {
				expect( screen.getByRole( 'status' ) ).toHaveTextContent(
					/CTA update failed/
				);
			} );

			expect( fetchMock ).not.toHaveFetched( publicationEndpoint );
			expect( fetchMock ).not.toHaveFetched( ctasEndpoint );
			expect( fetchMock ).not.toHaveFetched( settingsEndpoint );
			expect( onComplete ).not.toHaveBeenCalled();
			expect( screen.getByLabelText( 'CTA name' ) ).toHaveValue(
				'My survey'
			);
			expect( screen.getByLabelText( 'Header' ) ).toHaveValue(
				'Tell us about yourself'
			);
			expect( getPublishButton() ).toBeEnabled();
			expect( console ).toHaveErrored();
		} );
	} );

	describe( '"Save draft" button', () => {
		const dismissItemEndpoint = new RegExp(
			'^/google-site-kit/v1/core/user/data/dismiss-item'
		);

		function getSaveDraftButton() {
			return screen.getByRole( 'button', { name: 'Save draft' } );
		}

		it( 'should save the CTA name and the survey configuration, leave a changed placement unsaved, and not call onComplete', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setSnippetMode( 'post_types' );

			const savedCTA = { ...updatedCTA, state: CTA_STATES.DRAFT };

			fetchMock.postOnce( updateCTAEndpoint, {
				body: savedCTA,
				status: 200,
			} );
			fetchMock.getOnce( publicationEndpoint, {
				body: testPublication,
				status: 200,
			} );
			fetchMock.getOnce( ctasEndpoint, {
				body: [ savedCTA ],
				status: 200,
			} );
			fetchMock.postOnce( dismissItemEndpoint, {
				body: [],
				status: 200,
			} );

			const onComplete = jest.fn();

			renderStep( formWithValues, { onComplete } );

			fireEvent.click( getSaveDraftButton() );

			expect(
				await screen.findByText( 'Your draft was saved' )
			).toBeInTheDocument();

			expect( fetchMock ).toHaveFetched( updateCTAEndpoint, {
				body: {
					data: {
						organizationID: validSettings.organizationID,
						publicationID: validSettings.publicationID,
						ctaID: '123',
						data: {
							type: CTA_TYPES.SURVEY,
							config: {
								customMessage: 'Tell us about yourself',
								questions: [
									customEntry.question,
									presetEntry.question,
								],
							},
							displayName: 'My survey',
						},
					},
				},
			} );
			expect( fetchMock ).toHaveFetched( publicationEndpoint );
			expect( fetchMock ).toHaveFetched( ctasEndpoint );
			expect( fetchMock ).not.toHaveFetched( settingsEndpoint );
			expect(
				registry
					.select( MODULES_READER_REVENUE_MANAGER )
					.haveSettingsChanged()
			).toBe( true );
			expect( onComplete ).not.toHaveBeenCalled();
		} );

		it.each( [
			[ 'CTA name is empty', SURVEY_FORM.DISPLAY_NAME, '' ],
			[ 'CTA name is only spaces', SURVEY_FORM.DISPLAY_NAME, '   ' ],
			[ 'header is empty', SURVEY_FORM.SURVEY_TEXT, '' ],
			[ 'header is only spaces', SURVEY_FORM.SURVEY_TEXT, '   ' ],
		] )( 'should be disabled when the %s', ( _, key, value ) => {
			renderStep( { ...formWithValues, [ key ]: value } );

			expect( getSaveDraftButton() ).toBeDisabled();
		} );

		it( 'should be disabled while publishing', async () => {
			freezeFetch( updateCTAEndpoint );

			renderStep();

			expect( getSaveDraftButton() ).toBeEnabled();

			fireEvent.click( getPublishButton() );

			await waitFor( () => {
				expect( getPublishButton() ).toBeDisabled();
			} );

			expect( getSaveDraftButton() ).toBeDisabled();
		} );

		it( 'should disable "Publish to your site" without its spinner while saving', async () => {
			freezeFetch( updateCTAEndpoint );

			renderStep();

			fireEvent.click( getSaveDraftButton() );

			await waitFor( () => {
				expect( getPublishButton() ).toBeDisabled();
			} );

			expect( getPublishButton() ).not.toHaveClass(
				'googlesitekit-button-icon--spinner__running'
			);
			expect(
				screen.getByRole( 'button', { name: 'Back' } )
			).toBeDisabled();
		} );
	} );

	describe( 'event tracking', () => {
		let mockTrackEvent: jest.SpyInstance;

		beforeEach( () => {
			mockTrackEvent = jest
				.spyOn( tracking, 'trackEvent' )
				.mockImplementation( () => Promise.resolve() );
		} );

		afterEach( () => {
			mockTrackEvent.mockRestore();
		} );

		it( 'should track a click on the "Learn more" link', () => {
			renderStep();

			fireEvent.click( screen.getByText( 'Learn more' ) );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				expect.stringMatching( /_rrm-express-setup_survey$/ ),
				'click_learn_more_link',
				'survey-cta'
			);
		} );
	} );
} );
