/**
 * Reader Revenue Manager SettingsEdit component tests.
 *
 * Site Kit by Google, Copyright 2024 Google LLC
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
import { VIEW_CONTEXT_SETTINGS } from '@/js/googlesitekit/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import {
	MODULE_SLUG_READER_REVENUE_MANAGER,
	RRM_PRODUCT_ID_INFO_NOTICE_SLUG,
	RRM_PRODUCT_ID_OPEN_ACCESS_NOTICE_SLUG,
} from '@/js/modules/reader-revenue-manager/constants';
import { publications } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import { CTA_TYPES } from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import * as tracking from '@/js/util/tracking';
import {
	act,
	createTestRegistry,
	createTestRegistryWithFeatures,
	fireEvent,
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
	provideUserInfo,
	render,
} from '@tests/js/test-utils';
import SettingsEdit from './SettingsEdit';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'SettingsEdit', () => {
	let registry;

	const settingsEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
	);

	const publication = publications[ 2 ];
	const {
		// eslint-disable-next-line sitekit/acronym-case
		publicationId: publicationID,
		onboardingState: publicationOnboardingState,
	} = publication;

	const settings = {
		publicationID,
		publicationOnboardingState,
		ownerID: 1,
		postTypes: [ 'post' ],
		productID: 'product-1',
		productIDs: [ 'product-1', 'product-2' ],
	};

	/**
	 * Gives the registry the site info, modules, user, publications, settings,
	 * and dismissed items every test starts from.
	 *
	 * @since 1.189.0
	 */
	function setupRegistry() {
		provideSiteInfo( registry, {
			postTypes: [
				{ slug: 'post', label: 'Posts' },
				{ slug: 'page', label: 'Pages' },
				{ slug: 'products', label: 'Products' },
			],
		} );
		provideModules( registry );
		provideModuleRegistrations( registry );
		provideUserInfo( registry );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublications( publications );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( settings );

		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
	}

	beforeEach( () => {
		registry = createTestRegistry();
		setupRegistry();
	} );

	afterEach( () => {
		mockTrackEvent.mockClear();
	} );

	it( 'should render the "SettingsEdit" component', async () => {
		const { getByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		// Ensure publication select is rendered.
		expect( getByText( 'Publication' ) ).toBeInTheDocument();

		// Ensure the publication onboarding state notice is displayed.
		getByText(
			'Your publication requires further setup in Reader Revenue Manager'
		);
	} );

	it( 'should render the publication onboarding state notice if applicable', async () => {
		const { getByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect(
			getByText(
				'Your publication requires further setup in Reader Revenue Manager'
			)
		).toBeInTheDocument();
	} );

	it( 'should not render the publication onboarding state notice if the user does not have module access', async () => {
		registry.dispatch( MODULES_READER_REVENUE_MANAGER ).setOwnerID( 2 );

		registry
			.dispatch( CORE_MODULES )
			.receiveCheckModuleAccess(
				{ access: false },
				{ slug: MODULE_SLUG_READER_REVENUE_MANAGER }
			);

		const { queryByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect(
			queryByText(
				'Your publication requires further setup in Reader Revenue Manager'
			)
		).not.toBeInTheDocument();
	} );

	it( 'should not render the publication onboarding state notice if the publication is not available', async () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublications( [ publications[ 0 ], publications[ 1 ] ] );

		const { queryByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect(
			queryByText(
				'Your publication requires further setup in Reader Revenue Manager'
			)
		).not.toBeInTheDocument();
	} );

	it( 'should render an error message if the publication is not available', async () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublications( [ publications[ 0 ], publications[ 1 ] ] );

		const { waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect(
			document.querySelector(
				'.googlesitekit-notice--error .googlesitekit-notice__content p.googlesitekit-notice__description'
			).textContent
		).toContain(
			`Error: The previously selected publication with ID ${ publicationID } was not found. Please select a new publication.`
		);
	} );

	it( 'should not render an error message if the user does not have module access even if the publication is not available', async () => {
		registry.dispatch( MODULES_READER_REVENUE_MANAGER ).setOwnerID( 2 );

		registry
			.dispatch( CORE_MODULES )
			.receiveCheckModuleAccess(
				{ access: false },
				{ slug: MODULE_SLUG_READER_REVENUE_MANAGER }
			);

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublications( [ publications[ 0 ], publications[ 1 ] ] );

		const { queryByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect(
			queryByText(
				`Error: The previously selected publication with ID ${ publicationID } was not found. Please select a new publication.`
			)
		).not.toBeInTheDocument();
	} );

	it( 'should render an error notice if the user does not have module access', async () => {
		registry.dispatch( MODULES_READER_REVENUE_MANAGER ).setOwnerID( 2 );

		registry
			.dispatch( CORE_MODULES )
			.receiveCheckModuleAccess(
				{ access: false },
				{ slug: MODULE_SLUG_READER_REVENUE_MANAGER }
			);

		const { getByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect(
			getByText(
				'Another admin configured Reader Revenue Manager and you don’t have access to its configured publication. Contact them to share access or change the configured publication.'
			)
		).toBeInTheDocument();
	} );

	describe( 'with configured CTAs', () => {
		const configuredCTA = {
			type: 'newsletter-signup',
			state: 'ACTIVE',
			displayName: 'Weekly newsletter',
		};

		beforeEach( () => {
			registry = createTestRegistryWithFeatures( [ 'rrmExpressSetup' ] );
			setupRegistry();
		} );

		it( 'should track the CTA slug when clicking its Manage settings link', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					...settings,
					configuredCTAs: { 'cta-1': configuredCTA },
				} );

			const { getByRole, waitForRegistry } = render( <SettingsEdit />, {
				registry,
				features: [ 'rrmExpressSetup' ],
				viewContext: VIEW_CONTEXT_SETTINGS,
			} );

			await waitForRegistry();

			expect( mockTrackEvent ).not.toHaveBeenCalledWith(
				'settings_rrm',
				'click_cta_manage_settings_link',
				'newsletter-signup'
			);

			fireEvent.click(
				getByRole( 'link', { name: /Manage settings/i } )
			);

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'settings_rrm',
				'click_cta_manage_settings_link',
				'newsletter-signup'
			);
		} );

		it( 'should render each configured CTA with a link to its edit screen when the `rrmExpressSetup` feature flag is enabled', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					...settings,
					configuredCTAs: { 'cta-1': configuredCTA },
				} );

			const { getByText, getByRole, waitForRegistry } = render(
				<SettingsEdit />,
				{
					registry,
					features: [ 'rrmExpressSetup' ],
				}
			);

			await waitForRegistry();

			expect( getByText( 'CTAs' ) ).toBeInTheDocument();
			expect( getByText( 'Weekly newsletter' ) ).toBeInTheDocument();

			const expectedURL = registry
				.select( MODULES_READER_REVENUE_MANAGER )
				.getCTAEditLinkURL( 'cta-1' );

			expect(
				getByRole( 'link', { name: /Manage settings/i } )
			).toHaveAttribute( 'href', expectedURL );
		} );

		it( 'should render each configured CTA by its name, or its type label when it has none, with a link', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					...settings,
					configuredCTAs: {
						'cta-1': configuredCTA,
						'cta-2': {
							...configuredCTA,
							state: 'DRAFT',
							displayName: '',
						},
					},
				} );

			const { getByText, getAllByRole, waitForRegistry } = render(
				<SettingsEdit />,
				{
					registry,
					features: [ 'rrmExpressSetup' ],
				}
			);

			await waitForRegistry();

			expect( getByText( 'Weekly newsletter' ) ).toBeInTheDocument();
			expect(
				getByText( 'Newsletter sign-up form' )
			).toBeInTheDocument();
			expect(
				getAllByRole( 'link', { name: /Manage settings/i } )
			).toHaveLength( 2 );
		} );

		it( 'should render survey CTAs by name, or as "Survey" without one, with links to their edit screens when the `rrmSurveyCTA` feature flag is enabled', async () => {
			registry = createTestRegistryWithFeatures( [
				'rrmExpressSetup',
				'rrmSurveyCTA',
			] );

			setupRegistry();

			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					...settings,
					configuredCTAs: {
						'cta-1': {
							type: 'newsletter-signup',
							state: 'ACTIVE',
							displayName: 'Weekly newsletter',
						},
						'cta-2': {
							type: 'survey',
							state: 'ACTIVE',
							displayName: 'Reader survey',
						},
						'cta-3': {
							type: 'survey',
							state: 'DRAFT',
							displayName: '',
						},
					},
				} );

			const { getByText, getAllByRole, waitForRegistry } = render(
				<SettingsEdit />,
				{
					registry,
					features: [ 'rrmExpressSetup', 'rrmSurveyCTA' ],
				}
			);

			await waitForRegistry();

			expect( getByText( 'Weekly newsletter' ) ).toBeInTheDocument();
			expect( getByText( 'Reader survey' ) ).toBeInTheDocument();
			expect( getByText( 'Survey' ) ).toBeInTheDocument();

			const { getCTAEditLinkURL } = registry.select(
				MODULES_READER_REVENUE_MANAGER
			);

			expect(
				getAllByRole( 'link', { name: /Manage settings/i } ).map(
					( link ) => link.getAttribute( 'href' )
				)
			).toEqual( [
				getCTAEditLinkURL( 'cta-1', CTA_TYPES.NEWSLETTER_SIGNUP ),
				getCTAEditLinkURL( 'cta-2', CTA_TYPES.SURVEY ),
				getCTAEditLinkURL( 'cta-3', CTA_TYPES.SURVEY ),
			] );

			expect(
				getAllByRole( 'link', { name: /Manage settings/i } )[ 1 ]
			).toHaveAttribute(
				'href',
				expect.stringContaining(
					encodeURIComponent( '/ctas/survey/cta-2' )
				)
			);
		} );

		it( 'should not render saved survey CTAs when the `rrmSurveyCTA` feature flag is disabled', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					...settings,
					configuredCTAs: {
						'cta-1': {
							type: 'newsletter-signup',
							state: 'ACTIVE',
							displayName: 'Weekly newsletter',
						},
						'cta-2': {
							type: 'survey',
							state: 'ACTIVE',
							displayName: 'Reader survey',
						},
						'cta-3': {
							type: 'survey',
							state: 'DRAFT',
							displayName: '',
						},
					},
				} );

			const { getByText, queryByText, getAllByRole, waitForRegistry } =
				render( <SettingsEdit />, {
					registry,
					features: [ 'rrmExpressSetup' ],
				} );

			await waitForRegistry();

			expect( getByText( 'Weekly newsletter' ) ).toBeInTheDocument();
			expect( queryByText( 'Reader survey' ) ).not.toBeInTheDocument();
			expect( queryByText( 'Survey' ) ).not.toBeInTheDocument();
			expect(
				getAllByRole( 'link', { name: /Manage settings/i } )
			).toHaveLength( 1 );
		} );

		it( 'should not render the CTAs section when there are no configured CTAs', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( { ...settings, configuredCTAs: {} } );

			const { queryByText, waitForRegistry } = render( <SettingsEdit />, {
				registry,
				features: [ 'rrmExpressSetup' ],
			} );

			await waitForRegistry();

			expect( queryByText( 'CTAs' ) ).not.toBeInTheDocument();
		} );

		it( 'should not render the CTAs section when the `rrmExpressSetup` feature flag is disabled', async () => {
			registry = createTestRegistry();
			setupRegistry();

			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					...settings,
					configuredCTAs: { 'cta-1': configuredCTA },
				} );

			const { queryByText, queryByRole, waitForRegistry } = render(
				<SettingsEdit />,
				{
					registry,
					viewContext: VIEW_CONTEXT_SETTINGS,
				}
			);

			await waitForRegistry();

			expect( queryByText( 'CTAs' ) ).not.toBeInTheDocument();
			expect(
				queryByText( 'Weekly newsletter' )
			).not.toBeInTheDocument();
			expect(
				queryByRole( 'link', { name: /Manage settings/i } )
			).not.toBeInTheDocument();
			expect( mockTrackEvent ).not.toHaveBeenCalledWith(
				'settings_rrm',
				'click_cta_manage_settings_link',
				'newsletter-signup'
			);
		} );

		it( 'should leave the CTA placement settings unchanged', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					...settings,
					configuredCTAs: { 'cta-1': configuredCTA },
				} );

			const { getByText, waitForRegistry } = render( <SettingsEdit />, {
				registry,
				features: [ 'rrmExpressSetup' ],
			} );

			await waitForRegistry();

			expect( getByText( 'CTA Placement' ) ).toBeInTheDocument();
			expect( getByText( 'Display CTAs' ) ).toBeInTheDocument();
		} );
	} );

	describe( 'with the product ID setting', () => {
		it( 'should render the product ID setting', async () => {
			const { container, getByText, waitForRegistry } = render(
				<SettingsEdit />,
				{
					registry,
				}
			);

			await waitForRegistry();

			expect( getByText( 'Default Product ID' ) ).toBeInTheDocument();

			// Ensure the info notice is rendered.
			expect(
				container.querySelector(
					'.googlesitekit-rrm-settings-edit__product-id-info-notice'
				)
			).toBeInTheDocument();
		} );

		it( 'should render the warning notice when the product ID is "openaccess" and the payment option is "subscriptions"', async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setProductID( 'openaccess' );

			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setPaymentOption( 'subscriptions' );

			const { container, getByText, waitForRegistry } = render(
				<SettingsEdit />,
				{
					registry,
				}
			);

			await waitForRegistry();

			expect(
				container.querySelector(
					'.googlesitekit-rrm-settings-edit__product-id-warning-notice'
				)
			).toBeInTheDocument();

			expect(
				getByText(
					'Selecting “open access” will allow your reader to access your content without a subscription'
				)
			).toBeInTheDocument();
		} );

		it( 'should not render the warning notice when the product ID is "openaccess" and the payment option is not "subscriptions"', async () => {
			const { container, waitForRegistry } = render( <SettingsEdit />, {
				registry,
			} );

			await waitForRegistry();

			expect(
				container.querySelector(
					'.googlesitekit-rrm-settings-edit__product-id-warning-notice'
				)
			).not.toBeInTheDocument();
		} );

		it( 'should not render the product ID warning and info notices if they were dismissed', async () => {
			registry
				.dispatch( CORE_USER )
				.receiveGetDismissedItems( [
					RRM_PRODUCT_ID_OPEN_ACCESS_NOTICE_SLUG,
					RRM_PRODUCT_ID_INFO_NOTICE_SLUG,
				] );

			const { container, getByText, waitForRegistry } = render(
				<SettingsEdit />,
				{
					registry,
				}
			);

			await waitForRegistry();

			expect( getByText( 'Default Product ID' ) ).toBeInTheDocument();

			expect(
				container.querySelector(
					'.googlesitekit-rrm-settings-edit__product-id-warning-notice'
				)
			).not.toBeInTheDocument();

			expect(
				container.querySelector(
					'.googlesitekit-rrm-settings-edit__product-id-info-notice'
				)
			).not.toBeInTheDocument();
		} );
	} );

	it( 'should display CTA placement settings', async () => {
		const { getByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect( getByText( 'CTA Placement' ) ).toBeInTheDocument();
	} );

	it( 'should display the snippet mode setting', async () => {
		const { getByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect( getByText( 'Display CTAs' ) ).toBeInTheDocument();
	} );

	it( 'should display the post types setting if snippet mode is set to post_types', async () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setSnippetMode( 'post_types' );

		const { getByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect(
			getByText(
				'Select the content types where you want your CTAs to appear:'
			)
		).toBeInTheDocument();
	} );

	it( 'should not display the post types setting if snippet mode is not set to post_types', async () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setSnippetMode( 'per_post' );

		const { queryByText, waitForRegistry } = render( <SettingsEdit />, {
			registry,
		} );

		await waitForRegistry();

		expect(
			queryByText(
				'Select the content types where you want your CTAs to appear:'
			)
		).not.toBeInTheDocument();
	} );

	it( 'should track an event if snippet mode was changed', async () => {
		fetchMock.postOnce( settingsEndpoint, {
			body: {
				...settings,
				snippetMode: 'per_post',
			},
			status: 200,
		} );

		const { unmount, waitForRegistry } = render( <SettingsEdit />, {
			registry,
			viewContext: VIEW_CONTEXT_SETTINGS,
		} );

		await waitForRegistry();

		await act( async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setSnippetMode( 'per_post' );

			await registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.submitChanges();
		} );

		unmount();

		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'settings_rrm-settings',
			'change_snippet_mode',
			'Specified pages'
		);
	} );

	it( 'should track an event if post types were changed', async () => {
		fetchMock.postOnce( settingsEndpoint, {
			body: {
				...settings,
				postTypes: [ 'post', 'page' ],
			},
			status: 200,
		} );

		const { unmount, waitForRegistry } = render( <SettingsEdit />, {
			registry,
			viewContext: VIEW_CONTEXT_SETTINGS,
		} );

		await waitForRegistry();

		await act( async () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setPostTypes( [ 'post', 'page' ] );

			await registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.submitChanges();
		} );

		unmount();

		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'settings_rrm-settings',
			'change_post_types',
			'Posts, Pages'
		);
	} );
} );
