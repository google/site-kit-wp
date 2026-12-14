/**
 * Reader Revenue Manager express setup "View on your site" CTA tests.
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
import { publications } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_STATES,
	CTA_TYPES,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	createTestRegistry,
	fireEvent,
	freezeFetch,
	provideSiteInfo,
	render,
} from '@tests/js/test-utils';
import ViewOnSiteCTA from './ViewOnSiteCTA';

const mockTrackEvent = jest.fn();

jest.mock(
	'@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks/useExpressSetupTrackEvent',
	() => ( {
		__esModule: true,
		default: () => mockTrackEvent,
	} )
);

/* eslint-disable sitekit/acronym-case -- `Id` is the identifier used by the API. */
const PUBLICATION_PARAMS = {
	organizationID: publications[ 0 ].organizationId,
	publicationID: publications[ 0 ].publicationId,
};
/* eslint-enable sitekit/acronym-case */

const CTA_NAME_PREFIX = `organizations/${ PUBLICATION_PARAMS.organizationID }/publications/${ PUBLICATION_PARAMS.publicationID }/ctas`;

// The CTA being set up, identified by the `ctaID` query argument.
const surveyCTA = {
	name: `${ CTA_NAME_PREFIX }/a1b2c3`,
	type: CTA_TYPES.SURVEY,
	state: CTA_STATES.ACTIVE,
};

const otherActiveCTA = {
	name: `${ CTA_NAME_PREFIX }/d4e5f6`,
	type: CTA_TYPES.NEWSLETTER_SIGNUP,
	state: CTA_STATES.ACTIVE,
};

describe( 'ViewOnSiteCTA', () => {
	mockLocation();

	let registry: WPDataRegistry;
	let openSpy: jest.SpyInstance;

	function setupRegistry( {
		ctas = [ surveyCTA ] as object[],
		snippetMode = 'sitewide',
	} = {} ) {
		registry = createTestRegistry();
		provideSiteInfo( registry );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( {
				...PUBLICATION_PARAMS,
				snippetMode,
				postTypes: [],
			} );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTAs( ctas, PUBLICATION_PARAMS );
	}

	beforeEach( () => {
		mockTrackEvent.mockClear();

		openSpy = jest.spyOn( global, 'open' ).mockImplementation( () => null );

		global.location.href =
			'http://example.com/?cta=survey&step=setup-complete&ctaID=a1b2c3';

		setupRegistry();
	} );

	afterEach( () => {
		openSpy.mockRestore();
	} );

	it( 'renders when the publication has no other active CTAs', () => {
		const { getByRole } = render( <ViewOnSiteCTA />, { registry } );

		expect(
			getByRole( 'button', { name: /View on your site/i } )
		).toBeInTheDocument();
	} );

	it( 'renders nothing when the publication has another active CTA', () => {
		setupRegistry( { ctas: [ otherActiveCTA, surveyCTA ] } );

		const { container } = render( <ViewOnSiteCTA />, { registry } );

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders nothing while the CTAs are loading', () => {
		registry = createTestRegistry();
		provideSiteInfo( registry );
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( {
				...PUBLICATION_PARAMS,
				snippetMode: 'sitewide',
				postTypes: [],
			} );
		freezeFetch(
			new RegExp(
				'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
			)
		);

		const { container } = render( <ViewOnSiteCTA />, { registry } );

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders nothing when there is no URL to view', () => {
		setupRegistry( { snippetMode: 'per_post' } );

		const { container } = render( <ViewOnSiteCTA />, { registry } );

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'opens the URL in a new tab and tracks the click', () => {
		const { getByRole } = render( <ViewOnSiteCTA />, { registry } );

		expect( global.open ).not.toHaveBeenCalled();
		expect( mockTrackEvent ).not.toHaveBeenCalled();

		fireEvent.click(
			getByRole( 'button', { name: /View on your site/i } )
		);

		expect( global.open ).toHaveBeenCalledWith(
			'http://example.com',
			'_blank'
		);
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'click_view_on_your_site_link',
			'setup-complete'
		);
	} );
} );
