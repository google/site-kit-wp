/**
 * Reader Revenue Manager express setup utility tests.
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
import { getSetupErrorEventLabel } from './utils';

describe( 'getSetupErrorEventLabel', () => {
	it.each( [
		[ 'insufficientPermissions', { reason: 'insufficientPermissions' } ],
		[ 'forbidden', { reason: 'forbidden' } ],
	] )(
		'returns `insufficient-permissions` for the %s reason',
		( _, data ) => {
			expect(
				getSetupErrorEventLabel( {
					code: 'test_error',
					message: 'Test error',
					data: { status: 403, ...data },
				} )
			).toBe( 'insufficient-permissions' );
		}
	);

	it.each( [
		[ 'the 429 status', { status: 429 } ],
		[ 'the rateLimitExceeded reason', { reason: 'rateLimitExceeded' } ],
		[
			'the userRateLimitExceeded reason',
			{ reason: 'userRateLimitExceeded' },
		],
		[ 'the quotaExceeded reason', { reason: 'quotaExceeded' } ],
	] )( 'returns `quota-exceeded` for %s', ( _, data ) => {
		expect(
			getSetupErrorEventLabel( {
				code: 'test_error',
				message: 'Test error',
				data,
			} )
		).toBe( 'quota-exceeded' );
	} );

	it.each( [
		[
			'a server error',
			{
				code: 'internal_server_error',
				message: 'Internal server error',
				data: { status: 500 },
			},
		],
		[ 'an error with no data', { code: 'test_error', message: 'Test' } ],
		[ 'no error', undefined ],
	] )( 'returns `generic` for %s', ( _, error ) => {
		expect( getSetupErrorEventLabel( error ) ).toBe( 'generic' );
	} );
} );
