/**
 * Reader Revenue Manager express setup `useRefreshExpressSetupSettings` hook tests.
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
import useRefreshExpressSetupSettings from './useRefreshExpressSetupSettings';

const settingsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
);
const publicationEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/publication(?:\\?|$)'
);
const ctasEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
);

const cta = {
	name: 'organizations/ABCD1234/publications/ABCDEFGH/ctas/1',
	type: CTA_TYPES.NEWSLETTER_SIGNUP,
	state: CTA_STATES.ACTIVE,
	displayName: 'Newsletter signup',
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
};

// The publication is live once it has an active CTA.
const livePublication = {
	...publications[ 0 ],
	onboardingState: PUBLICATION_ONBOARDING_STATES.ONBOARDING_COMPLETE,
};

const requestError = {
	code: 'internal_server_error',
	message: 'Request failed',
	data: { status: 500 },
};

describe( 'useRefreshExpressSetupSettings', () => {
	let registry: Registry;

	// The settings the store held when the save request was sent.
	let settingsAtSave: Record< string, unknown > | undefined;

	beforeEach( () => {
		registry = createTestRegistry();

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( initialSettings );
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );

		settingsAtSave = undefined;
	} );

	function mockSaveSettings() {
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

	function mockSuccessfulRequests() {
		fetchMock.getOnce( publicationEndpoint, {
			body: livePublication,
			status: 200,
		} );
		fetchMock.getOnce( ctasEndpoint, {
			body: [ cta ],
			status: 200,
		} );
		mockSaveSettings();
	}

	function renderRefreshHook(
		options?: Parameters< typeof useRefreshExpressSetupSettings >[ 0 ]
	) {
		return renderHook( () => useRefreshExpressSetupSettings( options ), {
			registry,
			features: [ 'rrmExpressSetup' ],
		} );
	}

	it( 'should request the publication and CTAs once each, then save settings with the onboarding state change cleared', async () => {
		mockSuccessfulRequests();

		const { result } = renderRefreshHook();

		await result.current();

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

	it( 'should hold the onboarding state and configured CTAs from the responses in the saved settings', async () => {
		mockSuccessfulRequests();

		const { result } = renderRefreshHook();

		await result.current();

		expect( settingsAtSave ).toMatchObject( {
			publicationOnboardingState:
				PUBLICATION_ONBOARDING_STATES.ONBOARDING_COMPLETE,
			publicationOnboardingStateChanged: false,
			configuredCTAs: {
				1: {
					type: 'newsletter-signup',
					state: CTA_STATES.ACTIVE,
					displayName: 'Newsletter signup',
				},
			},
		} );
	} );

	it( 'should request the publication and CTAs without saving the settings when saveSettings is false', async () => {
		fetchMock.getOnce( publicationEndpoint, {
			body: livePublication,
			status: 200,
		} );
		fetchMock.getOnce( ctasEndpoint, {
			body: [ cta ],
			status: 200,
		} );

		const { result } = renderRefreshHook( { saveSettings: false } );

		await result.current();

		expect( fetchMock ).toHaveFetchedTimes( 1, publicationEndpoint );
		expect( fetchMock ).toHaveFetchedTimes( 1, ctasEndpoint );
		expect( fetchMock ).not.toHaveFetched( settingsEndpoint );
		expect(
			registry
				.select( MODULES_READER_REVENUE_MANAGER )
				.getPublicationOnboardingStateChanged()
		).toBe( true );
	} );

	it( 'should still save the settings when the publication or CTAs request fails', async () => {
		fetchMock.getOnce( publicationEndpoint, {
			body: requestError,
			status: 500,
		} );
		fetchMock.getOnce( ctasEndpoint, { body: requestError, status: 500 } );
		mockSaveSettings();

		const { result } = renderRefreshHook();

		await expect( result.current() ).resolves.toBeUndefined();

		expect( fetchMock ).toHaveFetchedTimes( 1, settingsEndpoint );
		expect( settingsAtSave ).toMatchObject( {
			publicationOnboardingStateChanged: false,
		} );
		expect( console ).toHaveErrored();
	} );
} );
