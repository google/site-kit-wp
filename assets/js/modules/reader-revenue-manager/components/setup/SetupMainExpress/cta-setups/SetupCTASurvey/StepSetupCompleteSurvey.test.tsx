/**
 * Reader Revenue Manager survey setup completion details tests.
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
import StepSetupCompleteSurvey from './StepSetupCompleteSurvey';

/* eslint-disable sitekit/acronym-case -- `Id` is the identifier used by the API. */
const PUBLICATION_PARAMS = {
	organizationID: publications[ 0 ].organizationId,
	publicationID: publications[ 0 ].publicationId,
};
/* eslint-enable sitekit/acronym-case */

const CTA_ID = 'a1b2c3';

const CTA_NAME_PREFIX = `organizations/${ PUBLICATION_PARAMS.organizationID }/publications/${ PUBLICATION_PARAMS.publicationID }/ctas`;

const REPORT_URL = 'https://lookerstudio.google.com/reporting/1';

const surveyCTA = {
	name: `${ CTA_NAME_PREFIX }/${ CTA_ID }`,
	type: CTA_TYPES.SURVEY,
	state: CTA_STATES.ACTIVE,
	surveyConfig: {
		questions: [],
		// eslint-disable-next-line sitekit/acronym-case -- `Url` is the identifier used by the API.
		reportUrl: REPORT_URL,
	},
};

const otherActiveCTA = {
	name: `${ CTA_NAME_PREFIX }/d4e5f6`,
	type: CTA_TYPES.NEWSLETTER_SIGNUP,
	state: CTA_STATES.ACTIVE,
};

const otherDraftCTA = {
	name: `${ CTA_NAME_PREFIX }/g7h8i9`,
	type: CTA_TYPES.SURVEY,
	state: CTA_STATES.DRAFT,
	surveyConfig: {
		questions: [],
		// eslint-disable-next-line sitekit/acronym-case -- `Url` is the identifier used by the API.
		reportUrl: 'https://lookerstudio.google.com/reporting/2',
	},
};

// The survey setup is only available with the `rrmSurveyCTA` feature flag.
const FEATURES = [ 'rrmSurveyCTA' ];

const SETUP_COMPLETE_URL = `http://example.com/?cta=survey&step=setup-complete&ctaID=${ CTA_ID }`;

describe( 'StepSetupCompleteSurvey', () => {
	mockLocation();

	let registry: WPDataRegistry;

	function setupRegistry( ctas: object[] = [ surveyCTA ] ) {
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

	it( 'renders each section in order, without "Display order" when there is no other active CTA', () => {
		setupRegistry( [ surveyCTA, otherDraftCTA ] );

		const { getAllByRole } = render( <StepSetupCompleteSurvey />, {
			registry,
			features: FEATURES,
		} );

		expect(
			getAllByRole( 'heading' ).map( ( { textContent } ) => textContent )
		).toEqual( [
			'Responses',
			'Placement',
			'Targeting',
			'Content',
			"Don't see it on your site?",
		] );
	} );

	it( 'renders the "Display order" section when there is another active CTA', () => {
		setupRegistry( [ otherActiveCTA, surveyCTA ] );

		const { getAllByRole, container } = render(
			<StepSetupCompleteSurvey />,
			{ registry, features: FEATURES }
		);

		expect(
			getAllByRole( 'heading' ).map( ( { textContent } ) => textContent )
		).toEqual( [
			'Responses',
			'Display order',
			'Placement',
			'Targeting',
			'Content',
			"Don't see it on your site?",
		] );

		expect( container ).toHaveTextContent(
			'Because you already have other CTAs active, this new survey will be displayed last. You can reorder your CTAs at any time in the Publisher Center'
		);
	} );

	it( 'does not render the "Responses" section when the survey has no report URL', () => {
		setupRegistry( [ { ...surveyCTA, surveyConfig: { questions: [] } } ] );

		const { queryByRole } = render( <StepSetupCompleteSurvey />, {
			registry,
			features: FEATURES,
		} );

		expect(
			queryByRole( 'heading', { name: 'Responses' } )
		).not.toBeInTheDocument();
	} );

	it( 'reads the report URL from the survey CTA identified by `ctaID`', () => {
		global.location.href =
			'http://example.com/?cta=survey&step=setup-complete&ctaID=g7h8i9';
		setupRegistry( [ surveyCTA, otherDraftCTA ] );

		const { container } = render( <StepSetupCompleteSurvey />, {
			registry,
			features: FEATURES,
		} );

		expect(
			getSection( container, 'Responses' ).getByRole( 'link', {
				name: /Data Studio/,
			} )
		).toHaveAttribute(
			'href',
			'https://lookerstudio.google.com/reporting/2'
		);
	} );

	describe( 'links', () => {
		let container: HTMLElement; // eslint-disable-line sitekit/acronym-case

		beforeEach( () => {
			setupRegistry( [ otherActiveCTA, surveyCTA ] );

			( { container } = render( <StepSetupCompleteSurvey />, {
				registry,
				features: FEATURES,
			} ) );
		} );

		it( 'links "Data Studio" to the survey responses report in a new tab, with the external link icon', () => {
			const link = getSection( container, 'Responses' ).getByRole(
				'link',
				{ name: /Data Studio/ }
			);

			const section = getSectionElement( container, 'Responses' );

			expect( section ).toHaveTextContent(
				'You can view your survey responses in Data Studio'
			);
			expect( section ).toHaveTextContent(
				"If you don't see responses, get help"
			);
			// The help text starts on a new line.
			expect( section.querySelector( 'br' ) ).toBeInTheDocument();
			expect( link ).toHaveAttribute( 'href', REPORT_URL );
			expect( link ).toHaveAttribute( 'target', '_blank' );
			expect( link.querySelector( 'svg' ) ).toBeInTheDocument();
		} );

		it( 'links "get help" to the survey responses documentation in a new tab, without the external link icon', () => {
			const link = getSection( container, 'Responses' ).getByRole(
				'link',
				{ name: /get help/ }
			);

			expect( link ).toHaveAttribute(
				'href',
				expect.stringContaining( 'doc=rrm-survey-responses' )
			);
			expect( link ).toHaveAttribute( 'target', '_blank' );
			expect( link.querySelector( 'svg' ) ).not.toBeInTheDocument();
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
				'To change where the survey appears on your site, go to Site Kit settings.'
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

		it( 'links the "Targeting" section to the Publisher Center overview in a new tab, with the external link icon', () => {
			const link = getSection( container, 'Targeting' ).getByRole(
				'link',
				{ name: /Publisher Center/ }
			);
			const url = getServiceURL( link );

			expect(
				getSectionElement( container, 'Targeting' )
			).toHaveTextContent(
				'Your survey is shown to all readers. To show it to specific visitors only, set targeting rules in Publisher Center'
			);
			expect( url.pathname ).toBe(
				'/reader-revenue-manager/content-access/overview'
			);
			expect( url.searchParams.get( 'publication' ) ).toBe(
				PUBLICATION_PARAMS.publicationID
			);
			expect( link ).toHaveAttribute( 'target', '_blank' );
			expect( link.querySelector( 'svg' ) ).toBeInTheDocument();
		} );

		it( 'links the "Content" section to the survey CTA in the Publisher Center in a new tab, with the external link icon', () => {
			const link = getSection( container, 'Content' ).getByRole( 'link', {
				name: /Publisher Center/,
			} );
			const url = getServiceURL( link );

			expect(
				getSectionElement( container, 'Content' )
			).toHaveTextContent(
				'You can edit the content of the CTA any time in Publisher Center'
			);
			expect( url.pathname ).toBe(
				`/reader-revenue-manager/content-access/ctas/survey/${ CTA_ID }`
			);
			expect( url.searchParams.get( 'publication' ) ).toBe(
				PUBLICATION_PARAMS.publicationID
			);
			expect( link ).toHaveAttribute( 'target', '_blank' );
			expect( link.querySelector( 'svg' ) ).toBeInTheDocument();
		} );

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

				setupRegistry( [ otherActiveCTA, surveyCTA ] );
			} );

			afterEach( () => {
				trackEventSpy.mockRestore();
			} );

			it.each( [
				[ 'Responses', /Data Studio/, 'click_view_responses_link' ],
				[ 'Responses', /get help/, 'click_responses_help_link' ],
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
				[
					'Targeting',
					/Publisher Center/,
					'click_set_targeting_rules_link',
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
					const { container } = render( <StepSetupCompleteSurvey />, {
						registry,
						features: FEATURES,
						viewContext,
					} );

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
						`${ viewContext }_rrm-express-setup_survey`,
						action,
						'setup-complete'
					);
				}
			);
		}
	);
} );
