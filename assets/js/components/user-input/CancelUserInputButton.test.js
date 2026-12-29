/**
 * CancelUserInputButton component tests.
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
import { ALL_SERVICES_TAB_PATH } from '@/js/components/feature-discovery/constants';
import { setItem } from '@/js/googlesitekit/api/cache';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import {
	FEATURE_DISCOVERY_SETUP_CACHE_KEY,
	consumePendingSetup,
	setPendingSetup,
} from '@/js/googlesitekit/feature-discovery/pending-setup';
import { KEY_METRICS_FEATURE_SLUG } from '@/js/modules/analytics-4/feature-discovery/constants';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideSiteInfo,
	render,
} from '@tests/js/test-utils';
import CancelUserInputButton from './CancelUserInputButton';

describe( 'CancelUserInputButton', () => {
	mockLocation();

	let registry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideSiteInfo( registry );

		// Marks the questionnaire as launched from the hub for Key Metrics.
		global.location.href = `http://example.com/wp-admin/admin.php?page=googlesitekit-user-input&featureDiscoverySetup=${ KEY_METRICS_FEATURE_SLUG }`;
	} );

	afterEach( async () => {
		await consumePendingSetup();
	} );

	async function renderAndClickCancel() {
		const { getByRole } = render( <CancelUserInputButton />, {
			registry,
		} );

		// Let the pending setup lookup, which runs on mount, settle before
		// clicking.
		// eslint-disable-next-line require-await
		await act( async () => {
			await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
		} );

		fireEvent.click( getByRole( 'button', { name: 'Cancel' } ) );
	}

	it( 'should return to the hub when the pending setup belongs to Key Metrics', async () => {
		await setPendingSetup(
			KEY_METRICS_FEATURE_SLUG,
			ALL_SERVICES_TAB_PATH
		);

		await renderAndClickCancel();

		expect( global.location.assign ).toHaveBeenCalledWith(
			registry.select( CORE_SITE ).getAdminURL( 'googlesitekit-features' )
		);
	} );

	it.each( [
		[ 'there is no pending setup', () => Promise.resolve() ],
		[
			'the pending setup has expired',
			() =>
				setItem(
					FEATURE_DISCOVERY_SETUP_CACHE_KEY,
					{
						featureSlug: KEY_METRICS_FEATURE_SLUG,
						returnTab: ALL_SERVICES_TAB_PATH,
					},
					{
						// Saved two hours ago, with a TTL of one hour.
						timestamp: Math.round( Date.now() / 1000 ) - 7200, // eslint-disable-line sitekit/no-direct-date
						ttl: 3600,
					}
				),
		],
		[
			'the pending setup belongs to another feature',
			() => setPendingSetup( 'analytics', ALL_SERVICES_TAB_PATH ),
		],
		[
			'the URL does not mark the setup as launched from the hub',
			() => {
				global.location.href =
					'http://example.com/wp-admin/admin.php?page=googlesitekit-user-input';
				return setPendingSetup(
					KEY_METRICS_FEATURE_SLUG,
					ALL_SERVICES_TAB_PATH
				);
			},
		],
	] )(
		'should return to the dashboard when %s',
		async ( _, providePendingSetup ) => {
			await providePendingSetup();

			await renderAndClickCancel();

			expect( global.location.assign ).toHaveBeenCalledWith(
				registry
					.select( CORE_SITE )
					.getAdminURL( 'googlesitekit-dashboard' )
			);
		}
	);
} );
