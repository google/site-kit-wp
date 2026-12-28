/**
 * Site Goals date range utilities tests.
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
import { Registry, Select } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { createTestRegistry } from '@tests/js/test-utils';
import {
	selectSiteGoalsDateRangeDates,
	selectSiteGoalsDateRangeDays,
} from './dateRange';

describe( 'Site Goals date range', () => {
	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry();
		registry.dispatch( CORE_USER ).setReferenceDate( '2025-02-05' );
	} );

	describe( 'selectSiteGoalsDateRangeDates', () => {
		it( 'should end "Last 28 days" on the day before the reference date', () => {
			registry.dispatch( CORE_USER ).setDateRange( 'last-28-days' );

			expect(
				selectSiteGoalsDateRangeDates( registry.select as Select )
			).toEqual( { startDate: '2025-01-08', endDate: '2025-02-04' } );
		} );

		it( 'should compare "Last 28 days" with the 28 days before it when `compare` is true', () => {
			registry.dispatch( CORE_USER ).setDateRange( 'last-28-days' );

			expect(
				selectSiteGoalsDateRangeDates( registry.select as Select, {
					compare: true,
				} )
			).toEqual( {
				startDate: '2025-01-08',
				endDate: '2025-02-04',
				compareStartDate: '2024-12-11',
				compareEndDate: '2025-01-07',
			} );
		} );

		it( 'should end the current month on the day before the reference date', () => {
			registry.dispatch( CORE_USER ).setDateRangeSelection( {
				type: 'calendarMonth',
				month: '2025-02',
			} );

			expect(
				selectSiteGoalsDateRangeDates( registry.select as Select )
			).toEqual( { startDate: '2025-02-01', endDate: '2025-02-04' } );
		} );

		it( 'should return only the day before the reference date for the current month on its first day', () => {
			registry.dispatch( CORE_USER ).setReferenceDate( '2025-02-01' );
			registry.dispatch( CORE_USER ).setDateRangeSelection( {
				type: 'calendarMonth',
				month: '2025-02',
			} );

			expect(
				selectSiteGoalsDateRangeDates( registry.select as Select )
			).toEqual( { startDate: '2025-01-31', endDate: '2025-01-31' } );
		} );

		it( 'should end a custom range that ends today on the day before', () => {
			registry.dispatch( CORE_USER ).setDateRangeSelection( {
				type: 'custom',
				startDate: '2025-01-09',
				endDate: '2025-02-05',
			} );

			expect(
				selectSiteGoalsDateRangeDates( registry.select as Select )
			).toEqual( { startDate: '2025-01-09', endDate: '2025-02-04' } );
		} );

		it( 'should return only the day before the reference date for a custom range of today alone', () => {
			registry.dispatch( CORE_USER ).setDateRangeSelection( {
				type: 'custom',
				startDate: '2025-02-05',
				endDate: '2025-02-05',
			} );

			expect(
				selectSiteGoalsDateRangeDates( registry.select as Select )
			).toEqual( { startDate: '2025-02-04', endDate: '2025-02-04' } );
		} );

		it( 'should keep a custom range that ends before the reference date', () => {
			registry.dispatch( CORE_USER ).setDateRangeSelection( {
				type: 'custom',
				startDate: '2025-01-01',
				endDate: '2025-02-04',
			} );

			expect(
				selectSiteGoalsDateRangeDates( registry.select as Select )
			).toEqual( { startDate: '2025-01-01', endDate: '2025-02-04' } );
		} );
	} );

	describe( 'selectSiteGoalsDateRangeDays', () => {
		it( 'should return 28 for "Last 28 days"', () => {
			registry.dispatch( CORE_USER ).setDateRange( 'last-28-days' );

			expect(
				selectSiteGoalsDateRangeDays( registry.select as Select )
			).toBe( 28 );
		} );

		it( 'should return 27 for a 28-day custom range that ends today', () => {
			registry.dispatch( CORE_USER ).setDateRangeSelection( {
				type: 'custom',
				startDate: '2025-01-09',
				endDate: '2025-02-05',
			} );

			expect(
				selectSiteGoalsDateRangeDays( registry.select as Select )
			).toBe( 27 );
		} );

		it( 'should return 1 for a custom range of today alone', () => {
			registry.dispatch( CORE_USER ).setDateRangeSelection( {
				type: 'custom',
				startDate: '2025-02-05',
				endDate: '2025-02-05',
			} );

			expect(
				selectSiteGoalsDateRangeDays( registry.select as Select )
			).toBe( 1 );
		} );
	} );
} );
