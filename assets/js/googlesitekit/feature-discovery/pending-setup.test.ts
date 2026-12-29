/**
 * Feature Discovery pending setup tests.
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
import { type Registry, type Select } from 'googlesitekit-data';
import { getItem } from '@/js/googlesitekit/api/cache';
import { createTestRegistry, provideSiteInfo } from '@tests/js/test-utils';
import {
	FEATURE_DISCOVERY_SETUP_CACHE_KEY,
	FEATURE_DISCOVERY_SETUP_QUERY_ARG,
	consumePendingSetup,
	getFeatureDiscoverySetupQueryArgs,
	getPendingSetupReturnURL,
	isFeatureDiscoverySetupURL,
	setPendingSetup,
	transferPendingSetup,
} from './pending-setup';

describe( 'feature-discovery pending setup', () => {
	afterEach( async () => {
		global.history.replaceState( {}, '', '/' );
		await consumePendingSetup();
	} );

	describe( 'setPendingSetup and consumePendingSetup', () => {
		it( 'should return the stored record', async () => {
			await setPendingSetup( 'adsense', '/whats-new' );

			expect( await consumePendingSetup() ).toEqual( {
				featureSlug: 'adsense',
				returnTab: '/whats-new',
			} );
		} );

		it( 'should delete the record so it can only be consumed once', async () => {
			await setPendingSetup( 'adsense', '/whats-new' );

			await consumePendingSetup();

			expect( await consumePendingSetup() ).toBeNull();
			expect(
				( await getItem( FEATURE_DISCOVERY_SETUP_CACHE_KEY ) ).cacheHit
			).toBe( false );
		} );

		it( 'should return null when there is no record', async () => {
			expect( await consumePendingSetup() ).toBeNull();
		} );
	} );

	describe( 'getFeatureDiscoverySetupQueryArgs', () => {
		it( 'should return the query arg naming the feature', () => {
			expect( getFeatureDiscoverySetupQueryArgs( 'adsense' ) ).toEqual( {
				featureDiscoverySetup: 'adsense',
			} );
		} );
	} );

	describe( 'isFeatureDiscoverySetupURL', () => {
		it( 'should return true when the URL names the feature', () => {
			global.history.replaceState(
				{},
				'',
				`/?${ FEATURE_DISCOVERY_SETUP_QUERY_ARG }=adsense`
			);

			expect( isFeatureDiscoverySetupURL( 'adsense' ) ).toBe( true );
		} );

		it( 'should return false when the URL names another feature', () => {
			global.history.replaceState(
				{},
				'',
				`/?${ FEATURE_DISCOVERY_SETUP_QUERY_ARG }=ads`
			);

			expect( isFeatureDiscoverySetupURL( 'adsense' ) ).toBe( false );
		} );

		it( 'should return false when the URL has no query arg', () => {
			expect( isFeatureDiscoverySetupURL( 'adsense' ) ).toBe( false );
		} );
	} );

	describe( 'getPendingSetupReturnURL', () => {
		let registry: Registry;

		beforeEach( () => {
			registry = createTestRegistry();
			provideSiteInfo( registry );

			global.history.replaceState(
				{},
				'',
				`/?${ FEATURE_DISCOVERY_SETUP_QUERY_ARG }=adsense`
			);
		} );

		it( 'should return the hub URL when both the record and the URL name the feature', async () => {
			await setPendingSetup( 'adsense', '/whats-new' );

			const url = await getPendingSetupReturnURL(
				registry.select as Select,
				'adsense'
			);

			expect( url ).toBe(
				'http://example.com/wp-admin/admin.php?page=googlesitekit-features'
			);
		} );

		it( 'should return undefined when the record belongs to another feature', async () => {
			await setPendingSetup( 'ads', '/whats-new' );

			expect(
				await getPendingSetupReturnURL(
					registry.select as Select,
					'adsense'
				)
			).toBeUndefined();
		} );

		it( 'should return undefined when the URL has no query arg', async () => {
			global.history.replaceState( {}, '', '/' );

			await setPendingSetup( 'adsense', '/whats-new' );

			expect(
				await getPendingSetupReturnURL(
					registry.select as Select,
					'adsense'
				)
			).toBeUndefined();
		} );

		it( 'should return undefined when the URL names another feature', async () => {
			global.history.replaceState(
				{},
				'',
				`/?${ FEATURE_DISCOVERY_SETUP_QUERY_ARG }=ads`
			);

			await setPendingSetup( 'adsense', '/whats-new' );

			expect(
				await getPendingSetupReturnURL(
					registry.select as Select,
					'adsense'
				)
			).toBeUndefined();
		} );

		it( 'should return undefined when there is no record', async () => {
			expect(
				await getPendingSetupReturnURL(
					registry.select as Select,
					'adsense'
				)
			).toBeUndefined();
		} );

		it( 'should not delete the record it reads', async () => {
			await setPendingSetup( 'adsense', '/whats-new' );

			await getPendingSetupReturnURL(
				registry.select as Select,
				'adsense'
			);

			expect(
				( await getItem( FEATURE_DISCOVERY_SETUP_CACHE_KEY ) ).cacheHit
			).toBe( true );
		} );
	} );

	describe( 'transferPendingSetup', () => {
		it( 'should move the record to the new feature with the same return tab', async () => {
			await setPendingSetup( 'tagmanager', '/whats-new' );

			await transferPendingSetup( 'tagmanager', 'analytics' );

			expect( await consumePendingSetup() ).toEqual( {
				featureSlug: 'analytics',
				returnTab: '/whats-new',
			} );
		} );

		it( 'should leave the record as it is when it belongs to another feature', async () => {
			await setPendingSetup( 'ads', '/all-services' );

			await transferPendingSetup( 'tagmanager', 'analytics' );

			expect( await consumePendingSetup() ).toEqual( {
				featureSlug: 'ads',
				returnTab: '/all-services',
			} );
		} );

		it( 'should not save a record when there is none', async () => {
			await transferPendingSetup( 'tagmanager', 'analytics' );

			expect(
				( await getItem( FEATURE_DISCOVERY_SETUP_CACHE_KEY ) ).cacheHit
			).toBe( false );
		} );
	} );
} );
