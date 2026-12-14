/**
 * Tag Manager Feature Discovery registration tests.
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
import {
	CORE_FEATURE_DISCOVERY,
	FEATURE_CATEGORIES,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { createFeatureDiscovery } from '@/js/googlesitekit/feature-discovery';
import { MODULES_TAGMANAGER } from '@/js/modules/tagmanager/datastore/constants';
import { decodeServiceURL } from '@tests/js/mock-accountChooserURL-utils';
import { createTestRegistry, provideUserInfo } from '@tests/js/utils';
import { registerFeatures } from './index';

describe( 'Tag Manager feature discovery registration', () => {
	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry() as Registry;
		provideUserInfo( registry );
		registerFeatures( createFeatureDiscovery( registry ) );
	} );

	function getFeature() {
		return registry
			.select( CORE_FEATURE_DISCOVERY )
			.getFeature( 'tagmanager' );
	}

	it( 'should register the tagmanager feature with the audience and traffic goal categories, in this order', () => {
		expect( getFeature() ).toBeDefined();
		expect( getFeature().goalCategories ).toEqual( [
			FEATURE_CATEGORIES.AUDIENCE,
			FEATURE_CATEGORIES.TRAFFIC,
		] );
	} );

	describe( 'successNotice.cta.getURL', () => {
		it( 'should return the account chooser URL for the connected web container', () => {
			registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
				accountID: '123456',
				internalContainerID: '7890',
			} );

			const url = getFeature().successNotice.cta.getURL(
				registry.select
			);

			expect( url.startsWith( 'https://accounts.google.com/' ) ).toBe(
				true
			);
			expect( decodeServiceURL( url ) ).toBe(
				'https://tagmanager.google.com/#/container/accounts/123456/containers/7890/workspaces?utm_source=sitekit'
			);
		} );

		it( 'should return the account chooser URL for the connected AMP container when there is no web container', () => {
			registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
				accountID: '123456',
				internalContainerID: '',
				internalAMPContainerID: '4321',
			} );

			const url = getFeature().successNotice.cta.getURL(
				registry.select
			);

			expect( decodeServiceURL( url ) ).toBe(
				'https://tagmanager.google.com/#/container/accounts/123456/containers/4321/workspaces?utm_source=sitekit'
			);
		} );

		it( 'should prefer the web container when both containers are connected', () => {
			registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
				accountID: '123456',
				internalContainerID: '7890',
				internalAMPContainerID: '4321',
			} );

			const url = getFeature().successNotice.cta.getURL(
				registry.select
			);

			expect( decodeServiceURL( url ) ).toBe(
				'https://tagmanager.google.com/#/container/accounts/123456/containers/7890/workspaces?utm_source=sitekit'
			);
		} );

		it( 'should return undefined when no container is connected', () => {
			registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
				accountID: '123456',
				internalContainerID: '',
				internalAMPContainerID: '',
			} );

			expect(
				getFeature().successNotice.cta.getURL( registry.select )
			).toBeUndefined();
		} );

		it( 'should return undefined while the settings are not loaded', () => {
			expect(
				getFeature().successNotice.cta.getURL( registry.select )
			).toBeUndefined();
		} );
	} );
} );
