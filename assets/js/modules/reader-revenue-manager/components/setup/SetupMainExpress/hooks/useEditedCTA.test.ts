/**
 * Reader Revenue Manager express setup `useEditedCTA` hook tests.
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
import { EXPRESS_SETUP_SCOPES } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import {
	draftSurveyCTA,
	publications,
} from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	EXPRESS_SETUP_CTAS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { type CTA } from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	actHook as act,
	createTestRegistry,
	freezeFetch,
	provideUserAuthentication,
	renderHook,
	untilResolved,
	waitFor,
} from '@tests/js/test-utils';
import useCTAID from './useCTAID';
import useEditedCTA from './useEditedCTA';
import useStep from './useStep';

const CTA_ID = '5c3027196-gh6d';

/* eslint-disable sitekit/acronym-case -- `Id` is the identifier used by the API. */
const PUBLICATION_PARAMS = {
	organizationID: publications[ 0 ].organizationId,
	publicationID: publications[ 0 ].publicationId,
};
/* eslint-enable sitekit/acronym-case */

const ctaEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/cta\\b'
);

const activeSurveyCTA = { ...draftSurveyCTA, state: 'ACTIVE' } as CTA;

describe( 'useEditedCTA', () => {
	mockLocation();

	let registry: Registry;
	let fillForm: jest.Mock;

	function renderUseEditedCTA() {
		return renderHook(
			() => {
				const editedCTA = useEditedCTA( EXPRESS_SETUP_CTAS.SURVEY, {
					fillForm,
				} );
				const [ ctaID, setCTAID ] = useCTAID();
				const [ step ] = useStep();

				return { editedCTA, ctaID, setCTAID, step };
			},
			{ registry }
		);
	}

	function connectPublication( publicationID = PUBLICATION_PARAMS ) {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( publicationID );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );
	}

	function provideCTA( cta: CTA | null ) {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTA( cta, {
				...PUBLICATION_PARAMS,
				ctaID: CTA_ID,
			} );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getPublicationCTA', [
				PUBLICATION_PARAMS.organizationID,
				PUBLICATION_PARAMS.publicationID,
				CTA_ID,
			] );
	}

	beforeEach( () => {
		registry = createTestRegistry() as Registry;
		fillForm = jest.fn();

		provideUserAuthentication( registry, {
			grantedScopes: EXPRESS_SETUP_SCOPES,
		} );

		global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }`;
	} );

	describe( 'while the CTA is not known yet', () => {
		it( 'should return undefined, and read nothing, while a required scope is missing', () => {
			provideUserAuthentication( registry, { grantedScopes: [] } );
			connectPublication();

			const { result } = renderUseEditedCTA();

			expect( result.current.editedCTA ).toBeUndefined();
			expect( fetchMock ).not.toHaveFetched( ctaEndpoint );
		} );

		it( 'should return undefined while the CTA loads', async () => {
			connectPublication();
			freezeFetch( ctaEndpoint );

			const { result } = renderUseEditedCTA();

			await waitFor( () => {
				expect( fetchMock ).toHaveFetched( ctaEndpoint );
			} );

			expect( result.current.editedCTA ).toBeUndefined();
		} );

		it( 'should return undefined, and keep the ctaID, after reading the CTA fails', async () => {
			connectPublication();
			fetchMock.getOnce( ctaEndpoint, {
				body: {
					code: 500,
					message: 'Internal error',
					data: { status: 500 },
				},
				status: 500,
			} );

			const { result } = renderUseEditedCTA();

			await act( async () => {
				await untilResolved(
					registry,
					MODULES_READER_REVENUE_MANAGER
				).getPublicationCTA(
					PUBLICATION_PARAMS.organizationID,
					PUBLICATION_PARAMS.publicationID,
					CTA_ID
				);
			} );

			expect( console ).toHaveErrored();
			expect( result.current.editedCTA ).toBeUndefined();
			expect( result.current.ctaID ).toBe( CTA_ID );
			expect( fillForm ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'when there is nothing to edit', () => {
		it( 'should return null with no ctaID', () => {
			global.location.href = 'http://example.com/?cta=survey';
			connectPublication();

			const { result } = renderUseEditedCTA();

			expect( result.current.editedCTA ).toBeNull();
			expect( fillForm ).not.toHaveBeenCalled();
			expect( fetchMock ).not.toHaveFetched( ctaEndpoint );
		} );

		it.each( [
			[ 'the CTA does not exist', null ],
			[
				'the CTA is of another type',
				{ ...draftSurveyCTA, type: 'NEWSLETTER_SIGNUP' } as CTA,
			],
			[
				'the CTA is in STATE_UNSPECIFIED',
				{
					...draftSurveyCTA,
					state: 'STATE_UNSPECIFIED',
				} as unknown as CTA,
			],
		] )(
			'should return null and remove the ctaID when %s',
			async ( _, cta ) => {
				connectPublication();
				provideCTA( cta );

				const { result } = renderUseEditedCTA();

				await waitFor( () => {
					expect( result.current.editedCTA ).toBeNull();
				} );

				expect( result.current.ctaID ).toBeUndefined();
				expect( global.location.href ).not.toContain( 'ctaID' );
				expect( fillForm ).not.toHaveBeenCalled();
			}
		);

		it( 'should return null and remove the ctaID when no publication is connected', async () => {
			connectPublication( { organizationID: '', publicationID: '' } );

			const { result } = renderUseEditedCTA();

			await waitFor( () => {
				expect( result.current.editedCTA ).toBeNull();
			} );

			expect( result.current.ctaID ).toBeUndefined();
			expect( global.location.href ).not.toContain( 'ctaID' );
			expect( fetchMock ).not.toHaveFetched( ctaEndpoint );
		} );
	} );

	describe( 'a draft CTA', () => {
		beforeEach( () => {
			connectPublication();
			provideCTA( draftSurveyCTA );
		} );

		it( 'should fill the form once and return the CTA, keeping the ctaID', async () => {
			const { result } = renderUseEditedCTA();

			await waitFor( () => {
				expect( result.current.editedCTA ).toEqual( draftSurveyCTA );
			} );

			expect( fillForm ).toHaveBeenCalledTimes( 1 );
			expect( fillForm ).toHaveBeenCalledWith( draftSurveyCTA );
			expect( result.current.ctaID ).toBe( CTA_ID );
		} );

		it( 'should not set a step when none is requested', async () => {
			const { result } = renderUseEditedCTA();

			await waitFor( () => {
				expect( result.current.editedCTA ).toEqual( draftSurveyCTA );
			} );

			expect( result.current.step ).toBeUndefined();
		} );

		it( 'should clear the setup complete step', async () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }&step=setup-complete`;

			const { result } = renderUseEditedCTA();

			await waitFor( () => {
				expect( result.current.editedCTA ).toEqual( draftSurveyCTA );
			} );

			expect( result.current.step ).toBeUndefined();
			expect( global.location.href ).not.toContain( 'step=' );
		} );

		it( 'should keep any other requested step', async () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }&step=survey-questions`;

			const { result } = renderUseEditedCTA();

			await waitFor( () => {
				expect( result.current.editedCTA ).toEqual( draftSurveyCTA );
			} );

			expect( result.current.step ).toBe( 'survey-questions' );
		} );
	} );

	describe( 'an active CTA', () => {
		beforeEach( () => {
			connectPublication();
			provideCTA( activeSurveyCTA );
		} );

		it( 'should fill the form once, return the CTA and open the setup complete step when no step is requested', async () => {
			const { result } = renderUseEditedCTA();

			await waitFor( () => {
				expect( result.current.editedCTA ).toEqual( activeSurveyCTA );
			} );

			expect( fillForm ).toHaveBeenCalledTimes( 1 );
			expect( fillForm ).toHaveBeenCalledWith( activeSurveyCTA );
			expect( result.current.ctaID ).toBe( CTA_ID );
			expect( result.current.step ).toBe( 'setup-complete' );
		} );

		it( 'should keep a requested step', async () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }&step=survey-cta`;

			const { result } = renderUseEditedCTA();

			await waitFor( () => {
				expect( result.current.editedCTA ).toEqual( activeSurveyCTA );
			} );

			expect( result.current.step ).toBe( 'survey-cta' );
		} );
	} );

	describe( 'once settled', () => {
		it( 'should keep returning null when a ctaID is set later', () => {
			global.location.href = 'http://example.com/?cta=survey';
			connectPublication();

			const { result } = renderUseEditedCTA();

			expect( result.current.editedCTA ).toBeNull();

			act( () => {
				result.current.setCTAID( CTA_ID );
			} );

			expect( result.current.ctaID ).toBe( CTA_ID );
			expect( result.current.editedCTA ).toBeNull();
			expect( fetchMock ).not.toHaveFetched( ctaEndpoint );
		} );

		it( 'should keep returning the CTA, without filling the form again, when it is read again', async () => {
			connectPublication();
			provideCTA( draftSurveyCTA );

			const { result } = renderUseEditedCTA();

			await waitFor( () => {
				expect( result.current.editedCTA ).toEqual( draftSurveyCTA );
			} );

			const updatedCTA = { ...draftSurveyCTA, displayName: 'Updated' };
			fetchMock.getOnce( ctaEndpoint, { body: updatedCTA, status: 200 } );

			act( () => {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.invalidateResolution( 'getPublicationCTA', [
						PUBLICATION_PARAMS.organizationID,
						PUBLICATION_PARAMS.publicationID,
						CTA_ID,
					] );
			} );

			act( () => {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetPublicationCTA( updatedCTA, {
						...PUBLICATION_PARAMS,
						ctaID: CTA_ID,
					} );
			} );

			expect( result.current.editedCTA ).toEqual( draftSurveyCTA );
			expect( fillForm ).toHaveBeenCalledTimes( 1 );
		} );
	} );
} );
