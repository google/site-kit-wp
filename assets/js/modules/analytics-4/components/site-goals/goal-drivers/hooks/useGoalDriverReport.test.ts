/**
 * The useGoalDriverReport hook tests.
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
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { createTestRegistry, renderHook } from '@tests/js/test-utils';
import useGoalDriverReport from './useGoalDriverReport';

describe( 'useGoalDriverReport', () => {
	it( 'should build the report options once, for the 28 days that end on the day before the reference date', () => {
		const registry = createTestRegistry();
		registry.dispatch( CORE_USER ).setReferenceDate( '2020-09-08' );
		const buildReportOptions = jest.fn();
		const mapRows = jest.fn( () => [] );

		const { rerender } = renderHook(
			() =>
				useGoalDriverReport( {
					id: 'cities',
					goalType: 'ecommerce',
					primaryEvent: 'purchase',
					buildReportOptions,
					mapRows,
				} ),
			{ registry }
		);
		rerender();

		expect( buildReportOptions ).toHaveBeenCalledTimes( 1 );
		expect( buildReportOptions ).toHaveBeenCalledWith(
			expect.objectContaining( {
				dates: { startDate: '2020-08-11', endDate: '2020-09-07' },
			} )
		);
	} );
} );
