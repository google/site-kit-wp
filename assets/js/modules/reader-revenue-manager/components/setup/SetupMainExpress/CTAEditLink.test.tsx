/**
 * Reader Revenue Manager express setup CTA edit link tests.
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
import { CTA_TYPES } from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { providePublication } from '@/js/modules/reader-revenue-manager/utils/test-utils';
import { decodeServiceURL } from '@tests/js/mock-accountChooserURL-utils';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	createTestRegistry,
	fireEvent,
	provideUserInfo,
	render,
} from '@tests/js/test-utils';
import CTAEditLink from './CTAEditLink';

const mockTrackEvent = jest.fn();

jest.mock(
	'@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks/useExpressSetupTrackEvent',
	() => ( {
		__esModule: true,
		default: () => mockTrackEvent,
	} )
);

// eslint-disable-next-line sitekit/acronym-case -- `Id` is the identifier used by the API.
const PUBLICATION_ID = publications[ 0 ].publicationId;

describe( 'CTAEditLink', () => {
	mockLocation();

	let registry: WPDataRegistry;

	beforeEach( () => {
		mockTrackEvent.mockClear();

		registry = createTestRegistry();
		provideUserInfo( registry );
		providePublication( registry, publications[ 0 ] );

		global.location.href =
			'http://example.com/?cta=survey&step=setup-complete';
	} );

	// eslint-disable-next-line sitekit/acronym-case -- `HTMLElement` is a DOM type.
	function getLinkURL( link: HTMLElement ) {
		return new URL(
			decodeServiceURL( link.getAttribute( 'href' ) as string ) as string
		);
	}

	it.each( [
		[ CTA_TYPES.NEWSLETTER_SIGNUP, 'newsletter' ],
		[ CTA_TYPES.SURVEY, 'survey' ],
	] )(
		'links a %s CTA to its edit screen in the Publisher Center, in a new tab',
		( ctaType, segment ) => {
			const { getByRole } = render(
				<CTAEditLink
					eventName="click_edit_content_link"
					ctaID="a1b2c3"
					ctaType={ ctaType }
				>
					Publisher Center
				</CTAEditLink>,
				{ registry }
			);

			const link = getByRole( 'link', { name: /Publisher Center/ } );
			const url = getLinkURL( link );

			expect( url.pathname ).toBe(
				`/reader-revenue-manager/content-access/ctas/${ segment }/a1b2c3`
			);
			expect( url.searchParams.get( 'publication' ) ).toBe(
				PUBLICATION_ID
			);
			expect( link ).toHaveAttribute( 'target', '_blank' );
		}
	);

	it( 'links to the newsletter CTA edit screen when no CTA type is given', () => {
		const { getByRole } = render(
			<CTAEditLink eventName="click_edit_content_link" ctaID="a1b2c3">
				Publisher Center
			</CTAEditLink>,
			{ registry }
		);

		expect(
			getLinkURL( getByRole( 'link', { name: /Publisher Center/ } ) )
				.pathname
		).toBe(
			'/reader-revenue-manager/content-access/ctas/newsletter/a1b2c3'
		);
	} );

	it( 'links to the publication overview when there is no CTA ID', () => {
		const { getByRole } = render(
			<CTAEditLink
				eventName="click_edit_content_link"
				ctaType={ CTA_TYPES.SURVEY }
			>
				Publisher Center
			</CTAEditLink>,
			{ registry }
		);

		const link = getByRole( 'link', { name: /Publisher Center/ } );

		expect( getLinkURL( link ).pathname ).toBe(
			'/reader-revenue-manager/content-access/overview'
		);
		expect( link ).toHaveAttribute( 'target', '_blank' );
	} );

	it.each( [
		[ 'with a CTA ID', 'a1b2c3' ],
		[ 'without a CTA ID', undefined ],
	] )( 'tracks the given event when clicked, %s', ( _, ctaID ) => {
		const { getByRole } = render(
			<CTAEditLink
				eventName="click_edit_content_link"
				ctaID={ ctaID }
				ctaType={ CTA_TYPES.SURVEY }
			>
				Publisher Center
			</CTAEditLink>,
			{ registry }
		);

		const link = getByRole( 'link', { name: /Publisher Center/ } );

		// jsdom can't navigate, so keep the click from trying to.
		link.addEventListener( 'click', ( event ) => event.preventDefault() );

		fireEvent.click( link );

		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'click_edit_content_link',
			'setup-complete'
		);
	} );
} );
