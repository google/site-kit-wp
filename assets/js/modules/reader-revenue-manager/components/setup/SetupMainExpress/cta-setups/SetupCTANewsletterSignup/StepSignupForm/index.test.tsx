/**
 * Reader Revenue Manager newsletter signup form step tests.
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
import { Registry } from '@/js/googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { NEWSLETTER_SIGNUP_FORM } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTANewsletterSignup/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import { publications } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	EXPRESS_SETUP_CTA_FORMS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_STATES,
	CTA_TYPES,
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
import StepSignupForm from './index';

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

const createCTAEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/create-cta'
);

const publicationEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/publication(?:\\?|$)'
);

const ctasEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
);

const createdCTA = {
	name: 'organizations/ABCD1234/publications/ABCDEFGH/ctas/1',
	type: CTA_TYPES.NEWSLETTER_SIGNUP,
};

/* eslint-disable sitekit/acronym-case -- `Url` is the identifier used by the API. */
const testPublication = {
	...publications[ 0 ],
	publicationTosUrl: 'https://example.com/terms',
	publicationPrivacyPolicyUrl: 'https://example.com/privacy',
} as Publication;
/* eslint-enable sitekit/acronym-case */

// Mocks the requests made after the CTA is created: the publication and CTAs
// are refreshed, then the settings are saved.
function mockPostCreateRequests( { mockSettings = true } = {} ) {
	fetchMock.getOnce( publicationEndpoint, {
		body: testPublication,
		status: 200,
	} );
	fetchMock.getOnce( ctasEndpoint, { body: [ createdCTA ], status: 200 } );

	if ( mockSettings ) {
		fetchMock.postOnce( settingsEndpoint, ( url, opts ) => ( {
			body: JSON.parse( opts.body as string ).data,
			status: 200,
		} ) );
	}
}

function renderStepSignupForm(
	formValues: Record< string, string | boolean > = {},
	registry: Registry = createTestRegistry() as Registry,
	onComplete: () => void = () => {}
) {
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
		.dispatch( CORE_FORMS )
		.setValues( EXPRESS_SETUP_CTA_FORMS.NEWSLETTER_SIGNUP, formValues );

	return render( <StepSignupForm onComplete={ onComplete } />, {
		registry,
	} );
}

describe( 'StepSignupForm', () => {
	mockBrowserScrolling();

	mockLocation();

	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry() as Registry;
		global.location.href =
			'http://example.com/?step=newsletter-signup-form';
	} );

	it( 'should render the CTA settings above the CTAs placement', () => {
		renderStepSignupForm( {}, registry );

		expect(
			screen
				.getAllByRole( 'heading', { level: 2 } )
				.map( ( { textContent } ) => textContent )
		).toEqual( [
			'General details',
			'Newsletter sign-up form text',
			'CTA settings',
			'CTAs placement',
		] );

		expect(
			screen.getByText(
				'You can always change your sign-up form settings in Publisher Center'
			)
		).toBeInTheDocument();
	} );

	it( 'should disable publish when the display name is empty', () => {
		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: '',
			},
			registry
		);

		expect(
			screen.getByRole( 'button', { name: 'Publish to your site' } )
		).toBeDisabled();
	} );

	it( 'should disable publish when consent is enabled without consent text', () => {
		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: 'Newsletter signup',
				[ NEWSLETTER_SIGNUP_FORM.CONSENT_ENABLED ]: true,
				[ NEWSLETTER_SIGNUP_FORM.CONSENT_TEXT ]: '',
			},
			registry
		);

		expect(
			screen.getByRole( 'button', { name: 'Publish to your site' } )
		).toBeDisabled();
	} );

	it( 'should disable publish while submission is in progress', async () => {
		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: 'Newsletter signup',
			},
			registry
		);

		freezeFetch( createCTAEndpoint );

		const publishButton = screen.getByRole( 'button', {
			name: 'Publish to your site',
		} );

		fireEvent.click( publishButton );

		await waitFor( () => {
			expect( publishButton ).toBeDisabled();
		} );
	} );

	it( 'should display an error notice when submitChanges fails', async () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( validSettings );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setSnippetMode( 'post_types' );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setPostTypes( [ 'post', 'page' ] );

		fetchMock.postOnce( settingsEndpoint, {
			body: {
				code: 'internal_server_error',
				message: 'Settings save failed',
				data: { status: 500 },
			},
			status: 500,
		} );

		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: 'Newsletter signup',
			},
			registry
		);

		fireEvent.click(
			screen.getByRole( 'button', { name: 'Publish to your site' } )
		);

		await waitFor( () => {
			expect( screen.getByRole( 'status' ) ).toHaveTextContent(
				/Settings save failed/
			);
		} );

		expect( fetchMock ).not.toHaveFetched( createCTAEndpoint );
		expect( console ).toHaveErrored();
	} );

	it( 'should display an error notice when createCTA fails', async () => {
		fetchMock.postOnce( createCTAEndpoint, {
			body: {
				code: 'internal_server_error',
				message: 'CTA creation failed',
				data: { status: 500 },
			},
			status: 500,
		} );

		const onComplete = jest.fn();

		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: 'Newsletter signup',
			},
			registry,
			onComplete
		);

		fireEvent.click(
			screen.getByRole( 'button', { name: 'Publish to your site' } )
		);

		await waitFor( () => {
			expect( screen.getByRole( 'status' ) ).toHaveTextContent(
				/CTA creation failed/
			);
		} );

		expect( onComplete ).not.toHaveBeenCalled();

		expect( console ).toHaveErrored();
	} );

	it( 'should call submitChanges and createCTA on successful publish', async () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( validSettings );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setSnippetMode( 'post_types' );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setPostTypes( [ 'post', 'page' ] );

		// Used for both `submitChanges()` and the save after the CTA is created.
		fetchMock.post( settingsEndpoint, ( url, opts ) => ( {
			body: JSON.parse( opts.body as string ).data,
			status: 200,
		} ) );

		fetchMock.postOnce( createCTAEndpoint, {
			body: createdCTA,
			status: 200,
		} );
		mockPostCreateRequests( { mockSettings: false } );

		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: '  My newsletter  ',
				[ NEWSLETTER_SIGNUP_FORM.CTA_TITLE ]: '  Subscribe  ',
				[ NEWSLETTER_SIGNUP_FORM.CTA_BODY ]: '  Join us  ',
				[ NEWSLETTER_SIGNUP_FORM.NAME_REQUIRED ]: true,
				[ NEWSLETTER_SIGNUP_FORM.CONSENT_ENABLED ]: true,
				[ NEWSLETTER_SIGNUP_FORM.CONSENT_TEXT ]: '  I agree  ',
			},
			registry
		);

		fireEvent.click(
			screen.getByRole( 'button', { name: 'Publish to your site' } )
		);

		await waitFor( () => {
			expect( fetchMock ).toHaveFetched( settingsEndpoint );
			expect( fetchMock ).toHaveFetched( createCTAEndpoint, {
				body: {
					data: {
						organizationID: validSettings.organizationID,
						publicationID: validSettings.publicationID,
						data: {
							displayName: 'My newsletter',
							type: CTA_TYPES.NEWSLETTER_SIGNUP,
							state: CTA_STATES.ACTIVE,
							config: {
								title: 'Subscribe',
								customMessage: 'Join us',
								nameRequired: true,
								optInRequired: true,
								customConsentText: 'I agree',
							},
						},
					},
				},
			} );
		} );
	} );

	it( 'should not require consent or send the consent text when consent is disabled', async () => {
		fetchMock.postOnce( createCTAEndpoint, {
			body: createdCTA,
			status: 200,
		} );
		mockPostCreateRequests();

		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: 'My newsletter',
				[ NEWSLETTER_SIGNUP_FORM.CONSENT_ENABLED ]: false,
				[ NEWSLETTER_SIGNUP_FORM.CONSENT_TEXT ]: 'I agree',
			},
			registry
		);

		fireEvent.click(
			screen.getByRole( 'button', { name: 'Publish to your site' } )
		);

		await waitFor( () => {
			expect( fetchMock ).toHaveFetched( createCTAEndpoint, {
				body: {
					data: {
						organizationID: validSettings.organizationID,
						publicationID: validSettings.publicationID,
						data: {
							displayName: 'My newsletter',
							type: CTA_TYPES.NEWSLETTER_SIGNUP,
							state: CTA_STATES.ACTIVE,
							config: {
								nameRequired: false,
								optInRequired: false,
							},
						},
					},
				},
			} );
		} );
	} );

	it( 'should call onComplete on successful publish', async () => {
		fetchMock.postOnce( createCTAEndpoint, {
			body: createdCTA,
			status: 200,
		} );
		mockPostCreateRequests();

		const onComplete = jest.fn();

		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: 'Newsletter signup',
			},
			registry,
			onComplete
		);

		fireEvent.click(
			screen.getByRole( 'button', { name: 'Publish to your site' } )
		);

		await waitFor( () => {
			expect( onComplete ).toHaveBeenCalledTimes( 1 );
		} );
	} );

	it( 'should refresh the publication and CTAs and save settings before calling onComplete', async () => {
		fetchMock.postOnce( createCTAEndpoint, {
			body: createdCTA,
			status: 200,
		} );
		mockPostCreateRequests();

		const onComplete = jest.fn( () => {
			// Verify the requests were made before `onComplete()` was called.
			expect( fetchMock ).toHaveFetchedTimes( 1, publicationEndpoint );
			expect( fetchMock ).toHaveFetchedTimes( 1, ctasEndpoint );
			expect( fetchMock ).toHaveFetched( settingsEndpoint );
		} );

		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: 'Newsletter signup',
			},
			registry,
			onComplete
		);

		fireEvent.click(
			screen.getByRole( 'button', { name: 'Publish to your site' } )
		);

		await waitFor( () => {
			expect( onComplete ).toHaveBeenCalledTimes( 1 );
		} );
	} );

	it( 'should not refresh the publication or CTAs, or call onComplete, when createCTA fails', async () => {
		fetchMock.postOnce( createCTAEndpoint, {
			body: {
				code: 'internal_server_error',
				message: 'CTA creation failed',
				data: { status: 500 },
			},
			status: 500,
		} );

		const onComplete = jest.fn();

		renderStepSignupForm(
			{
				[ NEWSLETTER_SIGNUP_FORM.DISPLAY_NAME ]: 'Newsletter signup',
			},
			registry,
			onComplete
		);

		fireEvent.click(
			screen.getByRole( 'button', { name: 'Publish to your site' } )
		);

		await waitFor( () => {
			expect( screen.getByRole( 'status' ) ).toHaveTextContent(
				/CTA creation failed/
			);
		} );

		expect( fetchMock ).not.toHaveFetched( publicationEndpoint );
		expect( fetchMock ).not.toHaveFetched( ctasEndpoint );
		expect( fetchMock ).not.toHaveFetched( settingsEndpoint );
		expect( onComplete ).not.toHaveBeenCalled();
		expect( console ).toHaveErrored();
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
			global.location.href =
				'http://example.com/?cta=newsletter-signup&step=newsletter-signup-form';

			const { getByText } = renderStepSignupForm( {}, registry );

			fireEvent.click( getByText( 'Learn more' ) );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				expect.stringContaining(
					'_rrm-express-setup_newsletter-signup'
				),
				'click_learn_more_link',
				'newsletter-signup-form'
			);
		} );
	} );
} );
