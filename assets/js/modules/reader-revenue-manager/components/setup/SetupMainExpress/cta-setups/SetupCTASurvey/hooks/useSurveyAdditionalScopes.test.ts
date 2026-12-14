/**
 * `useSurveyAdditionalScopes` hook tests.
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
	EDIT_SCOPE,
	MODULES_ANALYTICS_4,
} from '@/js/modules/analytics-4/datastore/constants';
import { SURVEY_CUSTOM_DIMENSIONS } from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	createTestRegistry,
	freezeFetch,
	provideModules,
	provideUserAuthentication,
	renderHook,
} from '@tests/js/test-utils';
import useSurveyAdditionalScopes from './useSurveyAdditionalScopes';

const PROPERTY_ID = '123456';

const customDimensionsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/custom-dimensions'
);

describe( 'useSurveyAdditionalScopes', () => {
	let registry: WPDataRegistry;

	function providePropertyDimensions( dimensions: string[] ) {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetCustomDimensions( dimensions, {
				propertyID: PROPERTY_ID,
			} );
	}

	beforeEach( () => {
		registry = createTestRegistry();
		provideModules( registry );
		provideUserAuthentication( registry, { grantedScopes: [] } );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			propertyID: PROPERTY_ID,
			availableCustomDimensions: [],
		} );
	} );

	it( 'should return `undefined` without reading the dimensions while disabled', () => {
		const { result } = renderHook(
			() => useSurveyAdditionalScopes( false ),
			{ registry }
		);

		expect( result.current ).toBeUndefined();
		expect( fetchMock ).not.toHaveFetched( customDimensionsEndpoint );
	} );

	it( 'should return `undefined` while the dimensions are loading', () => {
		freezeFetch( customDimensionsEndpoint );

		const { result } = renderHook(
			() => useSurveyAdditionalScopes( true ),
			{ registry }
		);

		expect( result.current ).toBeUndefined();
	} );

	it( 'should return `undefined` while the granted scopes are loading', () => {
		registry = createTestRegistry();
		provideModules( registry );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			propertyID: PROPERTY_ID,
		} );
		providePropertyDimensions( [] );
		freezeFetch(
			new RegExp( '^/google-site-kit/v1/core/user/data/authentication' )
		);

		const { result } = renderHook(
			() => useSurveyAdditionalScopes( true ),
			{ registry }
		);

		expect( result.current ).toBeUndefined();
	} );

	it( 'should return the edit scope when a dimension is missing and the scope is not granted', () => {
		providePropertyDimensions( SURVEY_CUSTOM_DIMENSIONS.slice( 1 ) );

		const { result } = renderHook(
			() => useSurveyAdditionalScopes( true ),
			{ registry }
		);

		expect( result.current ).toEqual( [ EDIT_SCOPE ] );
	} );

	it( 'should return the same array across renders', () => {
		providePropertyDimensions( [] );

		const { result, rerender } = renderHook(
			() => useSurveyAdditionalScopes( true ),
			{ registry }
		);
		const firstResult = result.current;
		rerender();

		expect( result.current ).toBe( firstResult );
	} );

	it( 'should return no scopes when all the survey dimensions exist', () => {
		providePropertyDimensions( SURVEY_CUSTOM_DIMENSIONS );

		const { result } = renderHook(
			() => useSurveyAdditionalScopes( true ),
			{ registry }
		);

		expect( result.current ).toEqual( [] );
	} );

	it( 'should return no scopes when the edit scope is already granted', () => {
		provideUserAuthentication( registry, {
			grantedScopes: [ EDIT_SCOPE ],
		} );
		providePropertyDimensions( [] );

		const { result } = renderHook(
			() => useSurveyAdditionalScopes( true ),
			{ registry }
		);

		expect( result.current ).toEqual( [] );
	} );

	it( 'should return no scopes when reading the dimensions fails', async () => {
		fetchMock.getOnce( customDimensionsEndpoint, {
			body: {
				code: 'internal_server_error',
				message: 'Internal server error',
				data: { status: 500 },
			},
			status: 500,
		} );

		const { result, waitForRegistry } = renderHook(
			() => useSurveyAdditionalScopes( true ),
			{ registry }
		);

		await waitForRegistry();

		expect( result.current ).toEqual( [] );

		expect( console ).toHaveErrored();
	} );
} );
