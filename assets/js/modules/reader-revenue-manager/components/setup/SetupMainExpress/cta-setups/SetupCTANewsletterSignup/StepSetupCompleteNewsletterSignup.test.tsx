/**
 * Reader Revenue Manager newsletter signup setup completion details tests.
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
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import {
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MODULE_SETUP,
} from '@/js/googlesitekit/constants';
import { publications } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_STATES,
	CTA_TYPES,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import * as tracking from '@/js/util/tracking';
import { decodeServiceURL } from '@tests/js/mock-accountChooserURL-utils';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	createTestRegistry,
	fireEvent,
	provideSiteInfo,
	provideUserInfo,
	render,
	within,
} from '@tests/js/test-utils';
import StepSetupCompleteNewsletterSignup from './StepSetupCompleteNewsletterSignup';

/* eslint-disable sitekit/acronym-case -- `Id` is the identifier used by the API. */
const PUBLICATION_PARAMS = {
	organizationID: publications[ 0 ].organizationId,
	publicationID: publications[ 0 ].publicationId,
};
/* eslint-enable sitekit/acronym-case */

const CTA_ID = 'a1b2c3';

const CTA_NAME_PREFIX = `organizations/${ PUBLICATION_PARAMS.organizationID }/publications/${ PUBLICATION_PARAMS.publicationID }/ctas`;

const newsletterCTA = {
	name: `${ CTA_NAME_PREFIX }/${ CTA_ID }`,
	type: CTA_TYPES.NEWSLETTER_SIGNUP,
	state: CTA_STATES.ACTIVE,
};

const otherActiveCTA = {
	name: `${ CTA_NAME_PREFIX }/d4e5f6`,
	type: CTA_TYPES.NEWSLETTER_SIGNUP,
	state: CTA_STATES.ACTIVE,
};

// A saved survey draft, which doesn't count as another active CTA.
const otherDraftCTA = {
	name: `${ CTA_NAME_PREFIX }/g7h8i9`,
	type: CTA_TYPES.SURVEY,
	state: CTA_STATES.DRAFT,
};

const SETUP_COMPLETE_URL = `http://example.com/?cta=newsletter-signup&step=setup-complete&ctaID=${ CTA_ID }`;

describe( 'StepSetupCompleteNewsletterSignup', () => {
	mockLocation();

	let registry: WPDataRegistry;

	function setupRegistry( ctas: object[] = [ newsletterCTA ] ) {
		registry = createTestRegistry();
		provideSiteInfo( registry );
		provideUserInfo( registry );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( PUBLICATION_PARAMS );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTAs( ctas, PUBLICATION_PARAMS );
	}

	/* eslint-disable sitekit/acronym-case -- `HTMLElement` is a DOM type. */
	function getSectionElement( container: HTMLElement, title: string ) {
		return within( container ).getByRole( 'heading', { name: title } )
			.parentElement as HTMLElement;
	}

	function getSection( container: HTMLElement, title: string ) {
		return within( getSectionElement( container, title ) );
	}

	function getServiceURL( link: HTMLElement ) {
		return new URL(
			decodeServiceURL( link.getAttribute( 'href' ) as string ) as string
		);
	}
	/* eslint-enable sitekit/acronym-case */

	beforeEach( () => {
		global.location.href = SETUP_COMPLETE_URL;

		setupRegistry();
	} );

	it( 'renders each section in order, without "Display order" when there is no other active CTA, ignoring a saved survey draft', () => {
		setupRegistry( [ newsletterCTA, otherDraftCTA ] );

		const { getAllByRole } = render(
			<StepSetupCompleteNewsletterSignup />,
			{
				registry,
			}
		);

		expect(
			getAllByRole( 'heading' ).map( ( { textContent } ) => textContent )
		).toEqual( [ 'Placement', 'Content', "Don't see it on your site?" ] );
	} );

	it( 'links the "Content" section to the Publisher Center overview when there is no `ctaID`', () => {
		global.location.href =
			'http://example.com/?cta=newsletter-signup&step=setup-complete';

		const { container } = render( <StepSetupCompleteNewsletterSignup />, {
			registry,
		} );

		expect(
			getServiceURL(
				getSection( container, 'Content' ).getByRole( 'link', {
					name: /Publisher Center/,
				} )
			).pathname
		).toBe( '/reader-revenue-manager/content-access/overview' );
	} );

	it( 'renders the "Display order" section when there is another active CTA', () => {
		setupRegistry( [ otherActiveCTA, newsletterCTA ] );

		const { getAllByRole, container } = render(
			<StepSetupCompleteNewsletterSignup />,
			{ registry }
		);

		expect(
			getAllByRole( 'heading' ).map( ( { textContent } ) => textContent )
		).toEqual( [
			'Display order',
			'Placement',
			'Content',
			"Don't see it on your site?",
		] );

		expect( container ).toHaveTextContent(
			'Because you already have other CTAs active, this new form will be displayed last. You can reorder your CTAs at any time in the Publisher Center'
		);
	} );

	describe( 'links', () => {
		let container: HTMLElement; // eslint-disable-line sitekit/acronym-case

		beforeEach( () => {
			setupRegistry( [ otherActiveCTA, newsletterCTA ] );

			( { container } = render( <StepSetupCompleteNewsletterSignup />, {
				registry,
			} ) );
		} );

		it( 'links the "Display order" section to the Publisher Center overview in a new tab, with the external link icon', () => {
			const link = getSection( container, 'Display order' ).getByRole(
				'link',
				{ name: /Publisher Center/ }
			);
			const url = getServiceURL( link );

			expect( url.pathname ).toBe(
				'/reader-revenue-manager/content-access/overview'
			);
			expect( url.searchParams.get( 'publication' ) ).toBe(
				PUBLICATION_PARAMS.publicationID
			);
			expect( link ).toHaveAttribute( 'target', '_blank' );
			expect( link.querySelector( 'svg' ) ).toBeInTheDocument();
		} );

		it( 'links "Site Kit settings" to the module settings in the same tab, without the external link icon', () => {
			const link = getSection( container, 'Placement' ).getByRole(
				'link',
				{ name: 'Site Kit settings' }
			);

			expect(
				getSectionElement( container, 'Placement' )
			).toHaveTextContent(
				'To change where the form appears on your site, go to Site Kit settings.'
			);
			expect( link ).toHaveAttribute(
				'href',
				expect.stringContaining(
					'#connected-services/reader-revenue-manager/edit'
				)
			);
			expect( link ).not.toHaveAttribute( 'target' );
			expect( link.querySelector( 'svg' ) ).not.toBeInTheDocument();
		} );

		it.each( [
			[
				'Content',
				'You can edit the content of the CTA any time in Publisher Center',
			],
		] )(
			'links the "%s" section to the newsletter CTA in the Publisher Center in a new tab, with the external link icon',
			( title, text ) => {
				const link = getSection( container, title ).getByRole( 'link', {
					name: /Publisher Center/,
				} );
				const url = getServiceURL( link );

				expect(
					getSectionElement( container, title )
				).toHaveTextContent( text );
				expect( url.pathname ).toBe(
					`/reader-revenue-manager/content-access/ctas/newsletter/${ CTA_ID }`
				);
				expect( url.searchParams.get( 'publication' ) ).toBe(
					PUBLICATION_PARAMS.publicationID
				);
				expect( link ).toHaveAttribute( 'target', '_blank' );
				expect( link.querySelector( 'svg' ) ).toBeInTheDocument();
			}
		);

		it( 'links "contact support" to the plugin support forum in a new tab, without the external link icon', () => {
			const title = "Don't see it on your site?";
			const link = getSection( container, title ).getByRole( 'link', {
				name: /contact support/,
			} );

			expect( getSectionElement( container, title ) ).toHaveTextContent(
				"If you're still having trouble, contact support"
			);
			expect( link ).toHaveAttribute(
				'href',
				'https://wordpress.org/support/plugin/google-site-kit/'
			);
			expect( link ).toHaveAttribute( 'target', '_blank' );
			expect( link.querySelector( 'svg' ) ).not.toBeInTheDocument();
		} );
	} );

	describe.each( [ VIEW_CONTEXT_MAIN_DASHBOARD, VIEW_CONTEXT_MODULE_SETUP ] )(
		'click tracking in %s',
		( viewContext ) => {
			let trackEventSpy: jest.SpyInstance;

			beforeEach( () => {
				trackEventSpy = jest
					.spyOn( tracking, 'trackEvent' )
					.mockImplementation( () => Promise.resolve() );

				setupRegistry( [ otherActiveCTA, newsletterCTA ] );
			} );

			afterEach( () => {
				trackEventSpy.mockRestore();
			} );

			it.each( [
				[
					'Display order',
					/Publisher Center/,
					'click_change_display_order_link',
				],
				[
					'Placement',
					/Site Kit settings/,
					'click_change_placement_settings_link',
				],
				[ 'Content', /Publisher Center/, 'click_edit_content_link' ],
				[
					"Don't see it on your site?",
					/contact support/,
					'click_contact_support_link',
				],
			] )(
				'tracks a click on the "%s" section\'s %s link as %s',
				( title, name, action ) => {
					const { container } = render(
						<StepSetupCompleteNewsletterSignup />,
						{
							registry,
							viewContext,
						}
					);

					const link = getSection( container, title ).getByRole(
						'link',
						{ name }
					);

					// jsdom can't navigate, so keep the click from trying to.
					link.addEventListener( 'click', ( event ) =>
						event.preventDefault()
					);

					expect( trackEventSpy ).not.toHaveBeenCalled();

					fireEvent.click( link );

					expect( trackEventSpy ).toHaveBeenCalledTimes( 1 );
					expect( trackEventSpy ).toHaveBeenCalledWith(
						`${ viewContext }_rrm-express-setup_newsletter-signup`,
						action,
						'setup-complete'
					);
				}
			);
		}
	);
} );
