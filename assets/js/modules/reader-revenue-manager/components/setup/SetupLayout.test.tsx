/**
 * Reader Revenue Manager SetupLayout component tests.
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
import { ALL_SERVICES_TAB_PATH } from '@/js/components/feature-discovery/constants';
import { VIEW_CONTEXT_MODULE_SETUP } from '@/js/googlesitekit/constants';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	consumePendingSetup,
	setPendingSetup,
} from '@/js/googlesitekit/feature-discovery/pending-setup';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import {
	READER_REVENUE_MANAGER_SETUP_FORM,
	SHOW_PUBLICATION_CREATE,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { FEATURE_SLUG_NEWSLETTER_SIGNUP } from '@/js/modules/reader-revenue-manager/feature-discovery/constants';
import * as tracking from '@/js/util/tracking';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	render,
	waitFor,
} from '@tests/js/test-utils';
import SetupLayout from './SetupLayout';

jest.mock( '@/js/components/notifications/Notifications', () => () => null );

jest.mock( '@/js/components/setup', () => {
	const actual = jest.requireActual( '@/js/components/setup' );

	return {
		...actual,
		DefaultModuleSetup: () => <div>Default module setup</div>,
	};
} );

describe( 'SetupLayout', () => {
	mockLocation();

	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry();

		provideSiteInfo( registry );
		provideUserAuthentication( registry );
		registry.dispatch( CORE_USER ).receiveGetCapabilities( {} );
		provideModules( registry, [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active: true,
				connected: false,
			},
		] );

		registry
			.dispatch( CORE_MODULES )
			.registerModule( MODULE_SLUG_READER_REVENUE_MANAGER, {
				storeName: 'modules/reader-revenue-manager',
				SetupComponent: () => <div>Express setup component</div>,
			} );
	} );

	it( 'renders nothing when the module has no SetupComponent', () => {
		registry = createTestRegistry();
		provideModules( registry, [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active: true,
				connected: false,
			},
		] );

		const { container } = render( <SetupLayout />, {
			registry,
			viewContext: VIEW_CONTEXT_MODULE_SETUP,
		} );

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders DefaultModuleSetup when expressSetup is not true', () => {
		global.location.href = 'http://example.com/';

		const { getByText, queryByText } = render( <SetupLayout />, {
			registry,
			viewContext: VIEW_CONTEXT_MODULE_SETUP,
		} );

		expect( getByText( 'Default module setup' ) ).toBeInTheDocument();
		expect(
			queryByText( 'Express setup component' )
		).not.toBeInTheDocument();
	} );

	it( 'renders DefaultModuleSetup when expressSetup is false', () => {
		global.location.href = 'http://example.com/?expressSetup=false';

		const { getByText, queryByText } = render( <SetupLayout />, {
			registry,
			viewContext: VIEW_CONTEXT_MODULE_SETUP,
		} );

		expect( getByText( 'Default module setup' ) ).toBeInTheDocument();
		expect(
			queryByText( 'Express setup component' )
		).not.toBeInTheDocument();
	} );

	it( 'renders the express setup flow when expressSetup=true', () => {
		global.location.href = 'http://example.com/?expressSetup=true';

		const { container, getByText, queryByText } = render( <SetupLayout />, {
			registry,
			viewContext: VIEW_CONTEXT_MODULE_SETUP,
		} );

		expect( getByText( 'Express setup component' ) ).toBeInTheDocument();
		expect( queryByText( 'Default module setup' ) ).not.toBeInTheDocument();
		expect(
			container.querySelector( '.googlesitekit-header' )
		).toBeInTheDocument();
		expect( getByText( 'Exit setup' ) ).toBeInTheDocument();
	} );

	it( 'navigates to the Site Kit dashboard when Exit setup is clicked', async () => {
		global.location.href = 'http://example.com/?expressSetup=true';

		const { getByRole } = render( <SetupLayout />, {
			registry,
			viewContext: VIEW_CONTEXT_MODULE_SETUP,
		} );

		fireEvent.click( getByRole( 'button', { name: 'Exit setup' } ) );

		await waitFor( () => {
			expect( global.location.assign ).toHaveBeenCalled();
		} );

		expect( global.location.assign ).toHaveBeenCalledWith(
			'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard'
		);
	} );

	describe( 'when the express setup was started from the hub', () => {
		afterEach( async () => {
			await consumePendingSetup();
		} );

		async function clickExitSetup() {
			const { getByRole } = render( <SetupLayout />, {
				registry,
				viewContext: VIEW_CONTEXT_MODULE_SETUP,
			} );

			// Let the pending setup lookup, which runs on mount, settle before
			// clicking.
			// eslint-disable-next-line require-await
			await act( async () => {
				await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
			} );

			fireEvent.click( getByRole( 'button', { name: 'Exit setup' } ) );

			await waitFor( () => {
				expect( global.location.assign ).toHaveBeenCalled();
			} );
		}

		it( "navigates to the hub when Exit setup is clicked and the pending setup belongs to the CTA's feature", async () => {
			global.location.href =
				'http://example.com/?expressSetup=true&cta=newsletter-signup&step=terms-of-service&featureDiscoverySetup=newsletter-signup';

			await setPendingSetup(
				FEATURE_SLUG_NEWSLETTER_SIGNUP,
				ALL_SERVICES_TAB_PATH
			);

			await clickExitSetup();

			expect( global.location.assign ).toHaveBeenCalledWith(
				registry
					.select( CORE_SITE )
					.getAdminURL( 'googlesitekit-features' )
			);
		} );

		it.each( [
			[
				'there is no pending setup',
				'cta=newsletter-signup&featureDiscoverySetup=newsletter-signup',
				() => Promise.resolve(),
			],
			[
				'the URL does not mark the setup as launched from the hub',
				'cta=newsletter-signup',
				() =>
					setPendingSetup(
						FEATURE_SLUG_NEWSLETTER_SIGNUP,
						ALL_SERVICES_TAB_PATH
					),
			],
			[
				'the pending setup belongs to another feature',
				'cta=newsletter-signup&featureDiscoverySetup=newsletter-signup',
				() =>
					setPendingSetup(
						'reader-revenue-manager',
						ALL_SERVICES_TAB_PATH
					),
			],
			[
				'the cta query arg does not match a feature',
				'cta=unknown-cta',
				() =>
					setPendingSetup(
						FEATURE_SLUG_NEWSLETTER_SIGNUP,
						ALL_SERVICES_TAB_PATH
					),
			],
			[
				'there is no cta query arg',
				'',
				() =>
					setPendingSetup(
						FEATURE_SLUG_NEWSLETTER_SIGNUP,
						ALL_SERVICES_TAB_PATH
					),
			],
		] )(
			'navigates to the Site Kit dashboard when Exit setup is clicked and %s',
			async ( _, ctaQueryArg, providePendingSetup ) => {
				global.location.href = `http://example.com/?expressSetup=true&${ ctaQueryArg }`;

				await providePendingSetup();

				await clickExitSetup();

				expect( global.location.assign ).toHaveBeenCalledWith(
					'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard'
				);
			}
		);
	} );

	describe( 'event tracking', () => {
		const eventCategory = `${ VIEW_CONTEXT_MODULE_SETUP }_rrm-express-setup_newsletter-signup`;

		let mockTrackEvent: jest.SpyInstance;

		beforeEach( () => {
			mockTrackEvent = jest
				.spyOn( tracking, 'trackEvent' )
				.mockImplementation( () => Promise.resolve() );
		} );

		afterEach( () => {
			mockTrackEvent.mockRestore();
		} );

		it.each( [
			[ 'terms-of-service', 'terms-of-service', false ],
			[ 'connect-publication', 'connect-publication', false ],
			[ 'connect-publication', 'create-publication', true ],
		] )(
			'should track exit_setup from the %s step with the %s label',
			async ( step, label, showPublicationCreate ) => {
				global.location.href = `http://example.com/?expressSetup=true&cta=newsletter-signup&step=${ step }`;

				registry
					.dispatch( CORE_FORMS )
					.setValues( READER_REVENUE_MANAGER_SETUP_FORM, {
						[ SHOW_PUBLICATION_CREATE ]: showPublicationCreate,
					} );

				const { getByRole } = render( <SetupLayout />, {
					registry,
					viewContext: VIEW_CONTEXT_MODULE_SETUP,
				} );

				fireEvent.click(
					getByRole( 'button', { name: 'Exit setup' } )
				);

				expect( mockTrackEvent ).toHaveBeenCalledWith(
					eventCategory,
					'exit_setup',
					label
				);

				await waitFor( () => {
					expect( global.location.assign ).toHaveBeenCalled();
				} );
			}
		);

		it( 'should not track exit_setup outside a CTA setup flow', async () => {
			global.location.href =
				'http://example.com/?expressSetup=true&step=terms-of-service';

			const { getByRole } = render( <SetupLayout />, {
				registry,
				viewContext: VIEW_CONTEXT_MODULE_SETUP,
			} );

			fireEvent.click( getByRole( 'button', { name: 'Exit setup' } ) );

			await waitFor( () => {
				expect( global.location.assign ).toHaveBeenCalled();
			} );

			expect( mockTrackEvent ).not.toHaveBeenCalledWith(
				expect.anything(),
				'exit_setup',
				expect.anything()
			);
		} );
	} );
} );
