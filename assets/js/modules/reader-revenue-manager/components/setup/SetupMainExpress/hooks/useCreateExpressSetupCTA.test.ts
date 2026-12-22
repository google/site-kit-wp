/**
 * Reader Revenue Manager express setup `useCreateExpressSetupCTA` hook tests.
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
 * External dependencies
 */
import { mocked } from 'jest-mock';

/**
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import {
	MODULES_READER_REVENUE_MANAGER,
	PUBLICATION_ONBOARDING_STATES,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { CTA_TYPES } from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	actHook as act,
	createTestRegistry,
	renderHook,
} from '@tests/js/test-utils';
import useCreateExpressSetupCTA from './useCreateExpressSetupCTA';
import useRefreshExpressSetupSettings from './useRefreshExpressSetupSettings';

jest.mock( './useRefreshExpressSetupSettings', () => jest.fn() );

const createCTAEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/create-cta'
);

const createdCTA = {
	name: 'organizations/ABCD1234/publications/ABCDEFGH/ctas/1',
	type: CTA_TYPES.NEWSLETTER_SIGNUP,
	state: 'ACTIVE',
	displayName: 'Newsletter signup',
};

const params = {
	data: {
		displayName: 'Newsletter signup',
		type: CTA_TYPES.NEWSLETTER_SIGNUP,
		config: { nameRequired: false },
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
};

describe( 'useCreateExpressSetupCTA', () => {
	mockLocation();

	let registry: Registry;
	let refreshExpressSetupSettings: jest.Mock;

	beforeEach( () => {
		registry = createTestRegistry();

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( initialSettings );
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );

		refreshExpressSetupSettings = jest.fn().mockResolvedValue( undefined );
		mocked( useRefreshExpressSetupSettings ).mockReturnValue(
			refreshExpressSetupSettings
		);
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	function mockSuccessfulRequests() {
		fetchMock.postOnce( createCTAEndpoint, {
			body: createdCTA,
			status: 200,
		} );
	}

	it( 'should refresh the express setup settings once after creating the CTA', async () => {
		mockSuccessfulRequests();

		const { result } = renderHook( () => useCreateExpressSetupCTA(), {
			registry,
			features: [ 'rrmExpressSetup' ],
		} );

		await result.current( params );

		expect( fetchMock ).toHaveFetchedTimes( 1, createCTAEndpoint );
		expect( refreshExpressSetupSettings ).toHaveBeenCalledTimes( 1 );
	} );

	it.each( [
		[ 'no options', undefined, {} ],
		[
			'the given options',
			{ saveSettings: false },
			{ saveSettings: false },
		],
	] )(
		'should pass %s to useRefreshExpressSetupSettings',
		( _, options, expected ) => {
			renderHook( () => useCreateExpressSetupCTA( options ), {
				registry,
				features: [ 'rrmExpressSetup' ],
			} );

			expect( useRefreshExpressSetupSettings ).toHaveBeenCalledWith(
				expected
			);
		}
	);

	it( 'should resolve to the created CTA', async () => {
		mockSuccessfulRequests();

		const { result } = renderHook( () => useCreateExpressSetupCTA(), {
			registry,
			features: [ 'rrmExpressSetup' ],
		} );

		await expect( result.current( params ) ).resolves.toEqual( {
			response: createdCTA,
			error: undefined,
		} );
	} );

	it( 'should resolve to the error and not refresh the express setup settings when creating the CTA fails', async () => {
		const error = {
			code: 'internal_server_error',
			message: 'CTA creation failed',
			data: { status: 500 },
		};

		fetchMock.postOnce( createCTAEndpoint, { body: error, status: 500 } );

		const { result } = renderHook( () => useCreateExpressSetupCTA(), {
			registry,
			features: [ 'rrmExpressSetup' ],
		} );

		const { error: createError } = await result.current( params );

		expect( createError ).toMatchObject( error );
		expect( fetchMock ).toHaveFetchedTimes( 1 );
		expect( refreshExpressSetupSettings ).not.toHaveBeenCalled();
		expect( console ).toHaveErrored();
	} );

	describe( 'ctaID', () => {
		it( 'should set the ctaID query argument from the created CTA name', async () => {
			global.location.href = 'http://example.com/?cta=newsletter-signup';
			mockSuccessfulRequests();

			const { result } = renderHook( () => useCreateExpressSetupCTA(), {
				registry,
				features: [ 'rrmExpressSetup' ],
			} );

			await act( async () => {
				await result.current( params );
			} );

			expect( global.location.href ).toContain( 'ctaID=1' );
		} );

		it( 'should not set the ctaID query argument when the response has no usable identifier', async () => {
			global.location.href = 'http://example.com/?cta=newsletter-signup';

			fetchMock.postOnce( createCTAEndpoint, {
				body: { type: CTA_TYPES.NEWSLETTER_SIGNUP },
				status: 200,
			} );

			const { result } = renderHook( () => useCreateExpressSetupCTA(), {
				registry,
				features: [ 'rrmExpressSetup' ],
			} );

			await act( async () => {
				await result.current( params );
			} );

			expect( global.location.href ).not.toContain( 'ctaID' );
		} );

		it( 'should not set the ctaID query argument when creating the CTA fails', async () => {
			global.location.href = 'http://example.com/?cta=newsletter-signup';

			fetchMock.postOnce( createCTAEndpoint, {
				body: {
					code: 'internal_server_error',
					message: 'CTA creation failed',
					data: { status: 500 },
				},
				status: 500,
			} );

			const { result } = renderHook( () => useCreateExpressSetupCTA(), {
				registry,
				features: [ 'rrmExpressSetup' ],
			} );

			await act( async () => {
				await result.current( params );
			} );

			expect( global.location.href ).not.toContain( 'ctaID' );
			expect( console ).toHaveErrored();
		} );
	} );
} );
