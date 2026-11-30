/**
 * Reader Revenue Manager express setup `useUpdateExpressSetupCTA` hook tests.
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
import { publications } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	MODULES_READER_REVENUE_MANAGER,
	PUBLICATION_ONBOARDING_STATES,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_STATES,
	CTA_TYPES,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { createTestRegistry, renderHook } from '@tests/js/test-utils';
import useUpdateExpressSetupCTA from './useUpdateExpressSetupCTA';

const settingsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
);
const publicationEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/publication(?:\\?|$)'
);
const ctasEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
);
const updateCTAEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/cta(?:\\?|$)'
);

const updatedCTA = {
	name: 'organizations/ABCD1234/publications/ABCDEFGH/ctas/1',
	type: CTA_TYPES.SURVEY,
	state: CTA_STATES.ACTIVE,
	displayName: 'My survey',
};

const params = {
	ctaID: '1',
	data: {
		displayName: 'My survey',
		state: CTA_STATES.ACTIVE,
		type: CTA_TYPES.SURVEY,
		config: {
			customMessage: 'Tell us about yourself',
			// eslint-disable-next-line sitekit/acronym-case
			questions: [ { presetQuestion: { questionId: 1 } } ],
		},
	},
};

const initialSettings = {
	publicationID: 'ABCDEFGH',
	organizationID: 'ABCD1234',
	publicationOnboardingState:
		PUBLICATION_ONBOARDING_STATES.ONBOARDING_ACTION_REQUIRED,
	publicationOnboardingStateChanged: true,
	productID: 'openaccess',
	productIDs: [],
	paymentOption: '',
	configuredCTAs: {
		1: {
			type: 'survey',
			state: CTA_STATES.DRAFT,
			displayName: 'Survey',
		},
	},
};

// The publication is live once the CTA is published.
const livePublication = {
	...publications[ 0 ],
	onboardingState: PUBLICATION_ONBOARDING_STATES.ONBOARDING_COMPLETE,
};

const requestError = {
	code: 'internal_server_error',
	message: 'Request failed',
	data: { status: 500 },
};

describe( 'useUpdateExpressSetupCTA', () => {
	let registry: Registry;

	// The settings the store held when the save request was sent.
	let settingsAtSave: Record< string, unknown > | undefined;

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( initialSettings );
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );
	} );

	function mockSuccessfulRequests() {
		settingsAtSave = undefined;

		fetchMock.postOnce( updateCTAEndpoint, {
			body: updatedCTA,
			status: 200,
		} );
		fetchMock.getOnce( publicationEndpoint, {
			body: livePublication,
			status: 200,
		} );
		fetchMock.getOnce( ctasEndpoint, {
			body: [ updatedCTA ],
			status: 200,
		} );
		fetchMock.postOnce( settingsEndpoint, ( url, opts ) => {
			settingsAtSave = registry
				.select( MODULES_READER_REVENUE_MANAGER )
				.getSettings();

			return {
				body: JSON.parse( opts.body as string ).data,
				status: 200,
			};
		} );
	}

	function renderUpdateHook() {
		return renderHook( () => useUpdateExpressSetupCTA(), {
			registry,
			features: [ 'rrmExpressSetup', 'rrmSurveyCTA' ],
		} );
	}

	it( 'should request the publication and CTAs once each, then save settings with the onboarding state change cleared', async () => {
		mockSuccessfulRequests();

		const { result } = renderUpdateHook();

		await result.current( params );

		expect( fetchMock ).toHaveFetchedTimes( 1, updateCTAEndpoint );
		expect( fetchMock ).toHaveFetchedTimes( 1, publicationEndpoint );
		expect( fetchMock ).toHaveFetchedTimes( 1, ctasEndpoint );
		expect( fetchMock ).toHaveFetchedTimes( 1, settingsEndpoint );

		const [ , options ] = fetchMock.lastCall( settingsEndpoint ) as [
			string,
			{ body: string }
		];

		expect( JSON.parse( options.body ).data ).toMatchObject( {
			publicationOnboardingStateChanged: false,
		} );
	} );

	it( 'should hold the new onboarding state and configured CTAs in the saved settings', async () => {
		mockSuccessfulRequests();

		const { result } = renderUpdateHook();

		await result.current( params );

		expect( settingsAtSave ).toMatchObject( {
			publicationOnboardingState:
				PUBLICATION_ONBOARDING_STATES.ONBOARDING_COMPLETE,
			publicationOnboardingStateChanged: false,
			configuredCTAs: {
				1: {
					type: 'survey',
					state: CTA_STATES.ACTIVE,
					displayName: 'My survey',
				},
			},
		} );
	} );

	it( 'should resolve to the updated CTA', async () => {
		mockSuccessfulRequests();

		const { result } = renderUpdateHook();

		await expect( result.current( params ) ).resolves.toEqual( {
			response: updatedCTA,
			error: undefined,
		} );
	} );

	it( 'should resolve to the updated CTA when the publication or CTAs request fails', async () => {
		fetchMock.postOnce( updateCTAEndpoint, {
			body: updatedCTA,
			status: 200,
		} );
		fetchMock.getOnce( publicationEndpoint, {
			body: requestError,
			status: 500,
		} );
		fetchMock.getOnce( ctasEndpoint, { body: requestError, status: 500 } );
		fetchMock.postOnce( settingsEndpoint, ( url, opts ) => ( {
			body: JSON.parse( opts.body as string ).data,
			status: 200,
		} ) );

		const { result } = renderUpdateHook();

		const { response, error } = await result.current( params );

		expect( response ).toEqual( updatedCTA );
		expect( error ).toBeUndefined();
		expect( console ).toHaveErrored();
	} );

	it( 'should resolve to the error and make no further requests when updating the CTA fails', async () => {
		fetchMock.postOnce( updateCTAEndpoint, {
			body: requestError,
			status: 500,
		} );

		const { result } = renderUpdateHook();

		const { error } = await result.current( params );

		expect( error ).toMatchObject( requestError );
		expect( fetchMock ).toHaveFetchedTimes( 1 );
		expect( fetchMock ).not.toHaveFetched( publicationEndpoint );
		expect( fetchMock ).not.toHaveFetched( ctasEndpoint );
		expect( fetchMock ).not.toHaveFetched( settingsEndpoint );
		expect( console ).toHaveErrored();
	} );
} );
