/**
 * Traffic Overview `useTypicalTrafficGatheringData` hook tests.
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
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { createBenchmarkingResponse } from '@/js/modules/analytics-4/components/traffic-overview/test-utils';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { availabilityWithoutTraffic } from '@/js/modules/analytics-4/datastore/__factories__/benchmarking';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { createTestRegistry, renderHook } from '@tests/js/test-utils';
import { freezeFetch, provideModules, provideSiteInfo } from '@tests/js/utils';
import { useTypicalTrafficGatheringData } from './useTypicalTrafficGatheringData';

describe( 'useTypicalTrafficGatheringData', () => {
	let registry: WPDataRegistry;

	const response = createBenchmarkingResponse( '2025-01-08', '2025-02-04' );

	// The site has no day with recorded traffic up to the end of the range.
	const responseWithoutTraffic = {
		...response,
		availability: availabilityWithoutTraffic,
	};

	beforeEach( () => {
		registry = createTestRegistry();
		registry.dispatch( CORE_USER ).setReferenceDate( '2025-02-05' );
		registry.dispatch( CORE_USER ).setDateRange( 'last-28-days' );
		provideSiteInfo( registry );
		provideModules( registry, [
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: true,
				connected: true,
				shareable: true,
			},
		] );
	} );

	it( 'should return `undefined` until it is known whether the property is gathering data, even when the response has no recorded traffic', async () => {
		// `isGatheringData()` requests a report to find out, which never
		// arrives.
		freezeFetch(
			new RegExp( '^/google-site-kit/v1/modules/analytics-4/data/report' )
		);

		const { result, waitForRegistry } = renderHook(
			() => useTypicalTrafficGatheringData( responseWithoutTraffic ),
			{ registry }
		);

		await waitForRegistry();

		expect( result.current ).toBeUndefined();
	} );

	it.each( [
		[ 'no benchmarking response', undefined ],
		[ 'a response with recorded traffic', response ],
		[ 'a response without recorded traffic', responseWithoutTraffic ],
	] )(
		'should return `true` while the property is gathering data, with %s',
		async ( _, benchmarkingResponse ) => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveIsGatheringData( true );

			const { result, waitForRegistry } = renderHook(
				() => useTypicalTrafficGatheringData( benchmarkingResponse ),
				{ registry }
			);

			await waitForRegistry();

			expect( result.current ).toBe( true );
		}
	);

	it.each( [
		[ 'no benchmarking response, as on the entity dashboard', undefined ],
		[ 'a response with recorded traffic', response ],
	] )(
		'should return `false` once the property has finished gathering data, with %s',
		async ( _, benchmarkingResponse ) => {
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveIsGatheringData( false );

			const { result, waitForRegistry } = renderHook(
				() => useTypicalTrafficGatheringData( benchmarkingResponse ),
				{ registry }
			);

			await waitForRegistry();

			expect( result.current ).toBe( false );
		}
	);

	it( 'should return `true` when Analytics has no data for the property yet, though it has finished gathering data, as the response says when the site has no recorded traffic', async () => {
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveIsGatheringData( false );

		const { result, waitForRegistry } = renderHook(
			() => useTypicalTrafficGatheringData( responseWithoutTraffic ),
			{ registry }
		);

		await waitForRegistry();

		expect( result.current ).toBe( true );
	} );
} );
