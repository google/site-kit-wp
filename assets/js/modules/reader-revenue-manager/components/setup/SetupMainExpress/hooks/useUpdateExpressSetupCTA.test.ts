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
import {
	CTA_STATES,
	CTA_TYPES,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { createTestRegistry, renderHook } from '@tests/js/test-utils';
import useRefreshExpressSetupSettings from './useRefreshExpressSetupSettings';
import useUpdateExpressSetupCTA from './useUpdateExpressSetupCTA';

jest.mock( './useRefreshExpressSetupSettings', () => jest.fn() );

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

const requestError = {
	code: 'internal_server_error',
	message: 'Request failed',
	data: { status: 500 },
};

describe( 'useUpdateExpressSetupCTA', () => {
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
		fetchMock.postOnce( updateCTAEndpoint, {
			body: updatedCTA,
			status: 200,
		} );
	}

	function renderUpdateHook(
		options?: Parameters< typeof useUpdateExpressSetupCTA >[ 0 ]
	) {
		return renderHook( () => useUpdateExpressSetupCTA( options ), {
			registry,
			features: [ 'rrmExpressSetup', 'rrmSurveyCTA' ],
		} );
	}

	it( 'should refresh the express setup settings once after updating the CTA', async () => {
		mockSuccessfulRequests();

		const { result } = renderUpdateHook();

		await result.current( params );

		expect( fetchMock ).toHaveFetchedTimes( 1, updateCTAEndpoint );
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
			renderUpdateHook( options );

			expect( useRefreshExpressSetupSettings ).toHaveBeenCalledWith(
				expected
			);
		}
	);

	it( 'should resolve to the updated CTA', async () => {
		mockSuccessfulRequests();

		const { result } = renderUpdateHook();

		await expect( result.current( params ) ).resolves.toEqual( {
			response: updatedCTA,
			error: undefined,
		} );
	} );

	it( 'should resolve to the error and not refresh the express setup settings when updating the CTA fails', async () => {
		fetchMock.postOnce( updateCTAEndpoint, {
			body: requestError,
			status: 500,
		} );

		const { result } = renderUpdateHook();

		const { error } = await result.current( params );

		expect( error ).toMatchObject( requestError );
		expect( fetchMock ).toHaveFetchedTimes( 1 );
		expect( refreshExpressSetupSettings ).not.toHaveBeenCalled();
		expect( console ).toHaveErrored();
	} );
} );
