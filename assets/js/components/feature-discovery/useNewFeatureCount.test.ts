/**
 * New feature count hook tests.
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
import {
	CORE_FEATURE_DISCOVERY,
	FEATURE_CATEGORIES,
	FEATURE_EFFORTS,
	FEATURE_SETUP_TYPES,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { withConnected } from '@/js/googlesitekit/modules/datastore/__fixtures__';
import {
	FEATURE_COUNT_CACHE_KEY,
	FEATURE_COUNT_CACHE_TTL,
} from '@/js/util/features-badge';
import {
	createTestRegistry,
	provideModules,
	provideUserInfo,
	renderHook,
} from '@tests/js/test-utils';
import useNewFeatureCount from './useNewFeatureCount';

describe( 'useNewFeatureCount', () => {
	let registry: Registry;
	let isEnabled: jest.Mock;

	function storeCache( calculatedAt: number, count = 5 ) {
		localStorage.setItem(
			FEATURE_COUNT_CACHE_KEY,
			JSON.stringify( {
				connectedModules: [ 'search-console' ],
				count,
				pluginVersion: global.GOOGLESITEKIT_VERSION,
				userID: 1,
				calculatedAt,
			} )
		);
	}

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		provideUserInfo( registry );
		provideModules( registry, withConnected( 'search-console' ) );

		registry
			.dispatch( CORE_USER )
			.receiveInitialSiteKitVersion( '1.187.0' );
		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetExpirableItems( {} );

		isEnabled = jest.fn( () => false );

		registry
			.dispatch( CORE_FEATURE_DISCOVERY )
			.registerFeature( 'test-feature', {
				title: 'Test feature',
				shortDescription: 'A test feature.',
				effort: FEATURE_EFFORTS.LOW,
				goalCategories: [ FEATURE_CATEGORIES.AUDIENCE ],
				addedInVersion: '1.187.0',
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled,
				},
			} );
	} );

	it( 'should return a fresh cached count without calculating it', () => {
		storeCache( Date.now() );

		const { result } = renderHook(
			() => useNewFeatureCount( { enabled: true } ),
			{
				registry,
				features: [ 'featureDiscoveryHub' ],
			}
		);

		expect( result.current ).toBe( 5 );
		expect( isEnabled ).not.toHaveBeenCalled();
	} );

	it( 'should calculate the count when the cached count is stale', () => {
		storeCache( Date.now() - FEATURE_COUNT_CACHE_TTL * 1000 );

		const { result } = renderHook(
			() => useNewFeatureCount( { enabled: true } ),
			{
				registry,
				features: [ 'featureDiscoveryHub' ],
			}
		);

		expect( result.current ).toBe( 1 );
	} );

	it( 'should calculate the count with `ignoreCache`, even when the cached count is fresh', () => {
		storeCache( Date.now() );

		const { result } = renderHook(
			() => useNewFeatureCount( { enabled: true, ignoreCache: true } ),
			{
				registry,
				features: [ 'featureDiscoveryHub' ],
			}
		);

		expect( result.current ).toBe( 1 );
	} );
} );
