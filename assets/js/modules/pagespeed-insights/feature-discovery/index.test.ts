/**
 * PageSpeed Insights Feature Discovery registration tests.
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
import { Registry, Select } from '@/js/googlesitekit-data';
import { CORE_FEATURE_DISCOVERY } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import type { Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { createFeatureDiscovery } from '@/js/googlesitekit/feature-discovery';
import { createTestRegistry, provideSiteInfo } from '@tests/js/utils';
import { registerFeatures } from './index';

describe( 'PageSpeed Insights feature discovery', () => {
	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		provideSiteInfo( registry );

		registerFeatures( createFeatureDiscovery( registry ) );
	} );

	it( 'should link the success notice CTA to the speed section of the dashboard', () => {
		const feature: Feature = registry
			.select( CORE_FEATURE_DISCOVERY )
			.getFeature( 'pagespeed-insights' );

		expect(
			feature.successNotice?.cta?.getURL?.( registry.select as Select )
		).toBe(
			'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard#speed'
		);
	} );
} );
