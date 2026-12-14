/**
 * Reader Revenue Manager express setup `useHasPreExistingCTAs` hook tests.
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
import { providePublication } from '@/js/modules/reader-revenue-manager/utils/test-utils';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	createTestRegistry,
	muteFetch,
	renderHook,
} from '@tests/js/test-utils';
import useHasPreExistingCTAs from './useHasPreExistingCTAs';

/* eslint-disable sitekit/acronym-case -- `Id` is the identifier used by the API. */
const ORGANIZATION_ID = publications[ 0 ].organizationId;
const PUBLICATION_ID = publications[ 0 ].publicationId;
/* eslint-enable sitekit/acronym-case */

const PUBLICATION_PARAMS = {
	organizationID: ORGANIZATION_ID,
	publicationID: PUBLICATION_ID,
};

describe( 'useHasPreExistingCTAs', () => {
	mockLocation();

	let registry: WPDataRegistry;

	const ctasEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
	);

	// The CTA being set up, identified by the `ctaID` query argument.
	const cta = {
		name: `organizations/ABCD1234/publications/${ PUBLICATION_ID }/ctas/9d2418415-ab3a`,
		type: CTA_TYPES.NEWSLETTER_SIGNUP,
		state: CTA_STATES.ACTIVE,
	};

	const otherActiveCTA = {
		name: `organizations/ABCD1234/publications/${ PUBLICATION_ID }/ctas/8j8152411-cd4b`,
		type: CTA_TYPES.NEWSLETTER_SIGNUP,
		state: CTA_STATES.ACTIVE,
	};

	const otherDraftCTA = {
		name: `organizations/ABCD1234/publications/${ PUBLICATION_ID }/ctas/7k7041311-ef5c`,
		type: CTA_TYPES.SURVEY,
		state: CTA_STATES.DRAFT,
	};

	function receiveCTAs( ctas: object[] ) {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTAs( ctas, PUBLICATION_PARAMS );
	}

	beforeEach( () => {
		registry = createTestRegistry();
		providePublication( registry, publications[ 0 ] );

		global.location.href =
			'http://example.com/?cta=newsletter-signup&step=setup-complete&ctaID=9d2418415-ab3a';
	} );

	it( 'returns undefined while the CTAs are loading', () => {
		muteFetch( ctasEndpoint );

		const { result, unmount } = renderHook( () => useHasPreExistingCTAs(), {
			registry,
		} );

		expect( result.current ).toBeUndefined();

		unmount();
	} );

	it( 'returns false when there are no CTAs', () => {
		receiveCTAs( [] );

		const { result } = renderHook( () => useHasPreExistingCTAs(), {
			registry,
		} );

		expect( result.current ).toBe( false );
	} );

	it( 'returns false when there is only the CTA being set up', () => {
		receiveCTAs( [ cta ] );

		const { result } = renderHook( () => useHasPreExistingCTAs(), {
			registry,
		} );

		expect( result.current ).toBe( false );
	} );

	it( 'returns false when the other CTAs are not active', () => {
		receiveCTAs( [ cta, otherDraftCTA ] );

		const { result } = renderHook( () => useHasPreExistingCTAs(), {
			registry,
		} );

		expect( result.current ).toBe( false );
	} );

	it( 'returns false when another CTA has no state', () => {
		receiveCTAs( [
			cta,
			{ name: otherActiveCTA.name, type: otherActiveCTA.type },
		] );

		const { result } = renderHook( () => useHasPreExistingCTAs(), {
			registry,
		} );

		expect( result.current ).toBe( false );
	} );

	it( 'returns true when there is another active CTA', () => {
		receiveCTAs( [ cta, otherDraftCTA, otherActiveCTA ] );

		const { result } = renderHook( () => useHasPreExistingCTAs(), {
			registry,
		} );

		expect( result.current ).toBe( true );
	} );

	it( 'counts every active CTA when there is no `ctaID` query argument', () => {
		global.location.href =
			'http://example.com/?cta=newsletter-signup&step=setup-complete';

		receiveCTAs( [ cta ] );

		const { result } = renderHook( () => useHasPreExistingCTAs(), {
			registry,
		} );

		expect( result.current ).toBe( true );
	} );
} );
