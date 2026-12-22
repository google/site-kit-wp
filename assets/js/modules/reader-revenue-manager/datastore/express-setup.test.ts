/**
 * `modules/reader-revenue-manager` data store: express setup tests.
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
	createTestRegistry,
	freezeFetch,
	provideUserAuthentication,
} from '@tests/js/utils';
import {
	EXPRESS_SETUP_SCOPES,
	MODULES_READER_REVENUE_MANAGER,
	READONLY_SCOPE,
} from './constants';

describe( 'modules/reader-revenue-manager express setup', () => {
	let registry: WPDataRegistry;

	beforeEach( () => {
		registry = createTestRegistry();
	} );

	describe( 'selectors', () => {
		describe( 'hasExpressSetupScopes', () => {
			it( 'should return `undefined` while the granted scopes are loading', () => {
				freezeFetch(
					new RegExp(
						'^/google-site-kit/v1/core/user/data/authentication'
					)
				);

				expect(
					registry
						.select( MODULES_READER_REVENUE_MANAGER )
						.hasExpressSetupScopes()
				).toBeUndefined();
			} );

			it.each( [
				[ 'false when no express setup scope is granted', [], false ],
				[
					'false when only some express setup scopes are granted',
					[ READONLY_SCOPE ],
					false,
				],
				[
					'true when every express setup scope is granted',
					EXPRESS_SETUP_SCOPES,
					true,
				],
			] )( 'should return %s', ( _, grantedScopes, expected ) => {
				provideUserAuthentication( registry, { grantedScopes } );

				expect(
					registry
						.select( MODULES_READER_REVENUE_MANAGER )
						.hasExpressSetupScopes()
				).toBe( expected );
			} );
		} );
	} );
} );
