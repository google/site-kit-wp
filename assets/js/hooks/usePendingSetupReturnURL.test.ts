/**
 * `usePendingSetupReturnURL` hook tests.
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
import { ALL_SERVICES_TAB_PATH } from '@/js/components/feature-discovery/constants';
import { setItem } from '@/js/googlesitekit/api/cache';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import {
	FEATURE_DISCOVERY_SETUP_CACHE_KEY,
	consumePendingSetup,
	setPendingSetup,
} from '@/js/googlesitekit/feature-discovery/pending-setup';
import { actHook, createTestRegistry, renderHook } from '@tests/js/test-utils';
import { provideSiteInfo } from '@tests/js/utils';
import usePendingSetupReturnURL from './usePendingSetupReturnURL';

/**
 * Lets the hook's pending asynchronous work settle.
 *
 * @since n.e.x.t
 *
 * @return {Promise<void>} Resolves once pending promises have settled.
 */
async function settle(): Promise< void > {
	await actHook( async () => {
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
	} );
}

describe( 'usePendingSetupReturnURL', () => {
	const featureSlug = 'test-feature';

	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideSiteInfo( registry );

		// Marks the current URL as a setup the hub launched for the feature.
		global.history.replaceState(
			{},
			'',
			`/?featureDiscoverySetup=${ featureSlug }`
		);
	} );

	afterEach( async () => {
		global.history.replaceState( {}, '', '/' );
		await consumePendingSetup();
	} );

	it( 'should return the hub URL when the pending setup belongs to the feature', async () => {
		await setPendingSetup( featureSlug, ALL_SERVICES_TAB_PATH );

		const { result } = renderHook(
			() => usePendingSetupReturnURL( featureSlug ),
			{ registry }
		);

		expect( result.current ).toBeUndefined();

		await settle();

		expect( result.current ).toBe(
			registry.select( CORE_SITE ).getAdminURL( 'googlesitekit-features' )
		);
	} );

	it( 'should leave the pending setup in place for the hub to consume', async () => {
		await setPendingSetup( featureSlug, ALL_SERVICES_TAB_PATH );

		renderHook( () => usePendingSetupReturnURL( featureSlug ), {
			registry,
		} );

		await settle();

		expect( await consumePendingSetup() ).toEqual( {
			featureSlug,
			returnTab: ALL_SERVICES_TAB_PATH,
		} );
	} );

	it.each( [
		[ 'there is no pending setup', () => Promise.resolve() ],
		[
			'the pending setup has expired',
			() =>
				setItem(
					FEATURE_DISCOVERY_SETUP_CACHE_KEY,
					{ featureSlug, returnTab: ALL_SERVICES_TAB_PATH },
					{
						// Saved two hours ago, with a TTL of one hour.
						timestamp: Math.round( Date.now() / 1000 ) - 7200, // eslint-disable-line sitekit/no-direct-date
						ttl: 3600,
					}
				),
		],
		[
			'the pending setup belongs to another feature',
			() => setPendingSetup( 'another-feature', ALL_SERVICES_TAB_PATH ),
		],
		[
			'the URL does not mark the setup as launched from the hub',
			() => {
				global.history.replaceState( {}, '', '/' );
				return setPendingSetup( featureSlug, ALL_SERVICES_TAB_PATH );
			},
		],
	] )(
		'should return undefined when %s',
		async ( _, providePendingSetup ) => {
			await providePendingSetup();

			const { result } = renderHook(
				() => usePendingSetupReturnURL( featureSlug ),
				{ registry }
			);

			await settle();

			expect( result.current ).toBeUndefined();
		}
	);

	it( 'should return undefined without a feature slug', async () => {
		await setPendingSetup( featureSlug, ALL_SERVICES_TAB_PATH );

		const { result } = renderHook( () => usePendingSetupReturnURL(), {
			registry,
		} );

		await settle();

		expect( result.current ).toBeUndefined();
	} );
} );
