/**
 * Reader Revenue Manager StepPublicationSetup component tests.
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
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import { publications } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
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
	waitFor,
} from '@tests/js/test-utils';
import StepPublicationSetup from '.';

describe( 'StepPublicationSetup', () => {
	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry();

		provideSiteInfo( registry );

		const moduleData = [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active: true,
				connected: false,
			},
		];

		provideModules( registry, moduleData );
		provideModuleRegistrations( registry, moduleData );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( {} );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );
	} );

	it( 'should render as a progress bar if publications are loading', () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.startResolution( 'getPublications', [] );

		const { getByRole } = render(
			<StepPublicationSetup onComplete={ () => {} } />,
			{
				registry,
			}
		);

		expect( getByRole( 'progressbar' ) ).toBeInTheDocument();
	} );

	it( 'should automatically switch to the create publication form if no publications exist', () => {
		providePublications( registry, [] );

		const { getByRole, queryByRole } = render(
			<StepPublicationSetup onComplete={ () => {} } />,
			{
				registry,
			}
		);

		expect(
			getByRole( 'heading', { name: "Let's get started!" } )
		).toBeInTheDocument();

		expect(
			queryByRole( 'heading', { name: 'Connect your publication' } )
		).not.toBeInTheDocument();
	} );

	it( 'should not render the form switch button if no publications exist', () => {
		providePublications( registry, [] );

		const { queryByRole } = render(
			<StepPublicationSetup onComplete={ () => {} } />,
			{
				registry,
			}
		);

		expect(
			queryByRole( 'button', { name: 'Create new publication' } )
		).not.toBeInTheDocument();

		expect(
			queryByRole( 'button', { name: 'Use existing publication' } )
		).not.toBeInTheDocument();
	} );

	it( 'should be possible to switch between forms if publications exist', async () => {
		providePublications( registry, publications );

		const { getByRole } = render(
			<StepPublicationSetup onComplete={ () => {} } />,
			{
				registry,
			}
		);

		await waitFor( () => {
			expect(
				getByRole( 'heading', { name: 'Connect your publication' } )
			).toBeInTheDocument();
		} );

		fireEvent.click(
			getByRole( 'button', { name: 'Create new publication' } )
		);

		expect(
			getByRole( 'heading', { name: "Let's get started!" } )
		).toBeInTheDocument();

		fireEvent.click(
			getByRole( 'button', { name: 'Use existing publication' } )
		);

		expect(
			getByRole( 'heading', { name: 'Connect your publication' } )
		).toBeInTheDocument();
	} );

	describe( 'completing the step', () => {
		mockLocation();
		mockBrowserScrolling();

		const settingsEndpoint = new RegExp(
			'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
		);

		const ctasEndpoint = new RegExp(
			'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
		);

		beforeEach( () => {
			// Seed the settings required to enable the submit button.
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					postTypes: [ 'post' ],
					snippetMode: 'post_types',
				} );

			providePublications( registry, [ publications[ 3 ] ] );

			fetchMock.postOnce( settingsEndpoint, {} );
		} );

		async function connectPublication( onComplete: () => void ) {
			const { getByRole } = render(
				<StepPublicationSetup onComplete={ onComplete } />,
				{ registry }
			);

			const submitButton = getByRole( 'button', {
				name: 'Connect existing publication',
			} );

			await waitFor( () => expect( submitButton ).toBeEnabled() );

			fireEvent.click( submitButton );
		}

		it( 'should wait for the CTAs to load in a CTA setup', async () => {
			global.location.href =
				'http://example.com/?cta=newsletter-signup&step=connect-publication';

			freezeFetch( ctasEndpoint );

			const onComplete = jest.fn();

			await connectPublication( onComplete );

			await waitFor( () => {
				expect( fetchMock ).toHaveFetched( ctasEndpoint );
			} );

			expect( onComplete ).not.toHaveBeenCalled();
		} );

		it( 'should complete the step once the CTAs load in a CTA setup', async () => {
			global.location.href =
				'http://example.com/?cta=newsletter-signup&step=connect-publication';

			fetchMock.getOnce( ctasEndpoint, { body: [], status: 200 } );

			const onComplete = jest.fn();

			await connectPublication( onComplete );

			await waitFor( () => {
				expect( onComplete ).toHaveBeenCalledTimes( 1 );
			} );

			expect( fetchMock ).toHaveFetchedTimes( 1, ctasEndpoint );
		} );

		it( 'should complete the step when the CTA request fails, so the next step can show the error', async () => {
			global.location.href =
				'http://example.com/?cta=newsletter-signup&step=connect-publication';

			fetchMock.getOnce( ctasEndpoint, {
				body: {
					code: 'internal_server_error',
					message: 'Internal server error',
					data: { status: 500 },
				},
				status: 500,
			} );

			const onComplete = jest.fn();

			await connectPublication( onComplete );

			await waitFor( () => {
				expect( onComplete ).toHaveBeenCalledTimes( 1 );
			} );

			expect( console ).toHaveErrored();
		} );

		it( 'should not request the CTAs outside a CTA setup', async () => {
			global.location.href =
				'http://example.com/?step=connect-publication';

			const onComplete = jest.fn();

			await connectPublication( onComplete );

			await waitFor( () => {
				expect( onComplete ).toHaveBeenCalledTimes( 1 );
			} );

			expect( fetchMock ).not.toHaveFetched( ctasEndpoint );
		} );
	} );

	describe( 'event tracking', () => {
		mockLocation();

		const eventCategory = `${ VIEW_CONTEXT_MODULE_SETUP }_rrm-express-setup_newsletter-signup`;

		let mockTrackEvent: jest.SpyInstance;

		beforeEach( () => {
			mockTrackEvent = jest
				.spyOn( tracking, 'trackEvent' )
				.mockImplementation( () => Promise.resolve() );

			global.location.href =
				'http://example.com/?cta=newsletter-signup&step=connect-publication';
		} );

		afterEach( () => {
			mockTrackEvent.mockRestore();
		} );

		it( 'should track clicks on the links that switch between the forms', async () => {
			providePublications( registry, publications );

			const { getByRole } = render(
				<StepPublicationSetup onComplete={ () => {} } />,
				{
					registry,
					viewContext: VIEW_CONTEXT_MODULE_SETUP,
				}
			);

			await waitFor( () => {
				expect(
					getByRole( 'button', { name: 'Create new publication' } )
				).toBeInTheDocument();
			} );

			fireEvent.click(
				getByRole( 'button', { name: 'Create new publication' } )
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				eventCategory,
				'click_create_new_publication_link',
				'connect-publication'
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Use existing publication' } )
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				eventCategory,
				'click_use_existing_publication_link',
				'create-publication'
			);
			expect( mockTrackEvent ).toHaveBeenCalledTimes( 2 );
		} );

		describe( 'when saving the settings fails after creating a publication', () => {
			mockBrowserScrolling();

			const createPublicationEndpoint = new RegExp(
				'^/google-site-kit/v1/modules/reader-revenue-manager/data/create-publication'
			);
			const settingsEndpoint = new RegExp(
				'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
			);
			const publicationsEndpoint = new RegExp(
				'^/google-site-kit/v1/modules/reader-revenue-manager/data/publications'
			);

			it( 'should track `step_error` once, on the connect form it switches to', async () => {
				provideSiteInfo( registry, { siteLocale: 'en-US' } );

				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( {
						postTypes: [ 'post' ],
						snippetMode: 'post_types',
					} );

				providePublications( registry, [] );

				fetchMock.postOnce( createPublicationEndpoint, {
					body: publications[ 0 ],
					status: 200,
				} );
				fetchMock.postOnce( settingsEndpoint, {
					body: {
						code: 'internal_server_error',
						message: 'Internal server error',
						data: { status: 500 },
					},
					status: 500,
				} );
				fetchMock.getOnce( publicationsEndpoint, {
					body: [ publications[ 0 ] ],
					status: 200,
				} );

				const { getByRole, findByRole, getByText } = render(
					<StepPublicationSetup onComplete={ () => {} } />,
					{
						registry,
						viewContext: VIEW_CONTEXT_MODULE_SETUP,
					}
				);

				fireEvent.click( getByRole( 'checkbox' ) );
				fireEvent.click(
					getByRole( 'button', { name: 'Create publication' } )
				);

				await findByRole( 'button', {
					name: 'Connect existing publication',
				} );

				await waitFor( () => {
					expect(
						getByText( /Internal server error/ )
					).toBeInTheDocument();
				} );

				await waitFor( () => {
					expect( mockTrackEvent ).toHaveBeenCalledWith(
						eventCategory,
						'step_error',
						'connect-publication'
					);
				} );

				const stepErrorCalls = mockTrackEvent.mock.calls.filter(
					( [ , action ] ) => action === 'step_error'
				);

				expect( stepErrorCalls ).toEqual( [
					[ eventCategory, 'step_error', 'connect-publication' ],
				] );

				expect( console ).toHaveErrored();
			} );
		} );
	} );
} );
