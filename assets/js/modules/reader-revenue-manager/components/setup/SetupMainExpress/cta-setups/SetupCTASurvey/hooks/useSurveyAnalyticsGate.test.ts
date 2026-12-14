/**
 * `useSurveyAnalyticsGate` hook tests.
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
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import {
	createTestRegistry,
	freezeFetch,
	provideModules,
	renderHook,
} from '@tests/js/test-utils';
import useSurveyAnalyticsGate from './useSurveyAnalyticsGate';

const checkAccessEndpoint = new RegExp(
	'^/google-site-kit/v1/core/modules/data/check-access'
);

describe( 'useSurveyAnalyticsGate', () => {
	let registry: WPDataRegistry;

	function provideAnalyticsModule( active: boolean, connected: boolean ) {
		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, active, connected },
		] );
	}

	beforeEach( () => {
		registry = createTestRegistry();
	} );

	it.each( [
		[ 'inactive', false, false ],
		[ 'active but not connected', true, false ],
	] )(
		'should return `analytics-not-connected` without checking access when Analytics is %s',
		( _, active, connected ) => {
			provideAnalyticsModule( active, connected );

			const { result } = renderHook( () => useSurveyAnalyticsGate(), {
				registry,
			} );

			expect( result.current ).toEqual( {
				status: 'analytics-not-connected',
			} );
			expect( fetchMock ).not.toHaveFetched( checkAccessEndpoint );
		}
	);

	it( 'should return `pending` while the modules are loading', () => {
		freezeFetch(
			new RegExp( '^/google-site-kit/v1/core/modules/data/list' )
		);

		const { result } = renderHook( () => useSurveyAnalyticsGate(), {
			registry,
		} );

		expect( result.current ).toEqual( { status: 'pending' } );
	} );

	it( 'should return `pending` while the access is being checked', () => {
		provideAnalyticsModule( true, true );
		freezeFetch( checkAccessEndpoint );

		const { result } = renderHook( () => useSurveyAnalyticsGate(), {
			registry,
		} );

		expect( result.current ).toEqual( { status: 'pending' } );
	} );

	it.each( [
		[ 'no-property-access', false ],
		[ 'ready', true ],
	] )(
		'should return `%s` from the access check response',
		async ( status, access ) => {
			provideAnalyticsModule( true, true );
			fetchMock.postOnce( checkAccessEndpoint, {
				body: { access },
				status: 200,
			} );

			const { result, waitForRegistry } = renderHook(
				() => useSurveyAnalyticsGate(),
				{ registry }
			);

			await waitForRegistry();

			expect( result.current ).toEqual( { status } );

			expect( fetchMock ).toHaveFetched( checkAccessEndpoint, {
				body: { data: { slug: MODULE_SLUG_ANALYTICS_4 } },
			} );
		}
	);

	it( 'should return `failed` with the error when the access check fails', async () => {
		const error = {
			code: 'internal_server_error',
			message: 'Internal server error',
			data: { status: 500 },
		};

		provideAnalyticsModule( true, true );
		fetchMock.postOnce( checkAccessEndpoint, {
			body: error,
			status: 500,
		} );

		const { result, waitForRegistry } = renderHook(
			() => useSurveyAnalyticsGate(),
			{ registry }
		);

		await waitForRegistry();

		expect( result.current ).toEqual( { status: 'failed', error } );

		expect( console ).toHaveErrored();
	} );
} );
