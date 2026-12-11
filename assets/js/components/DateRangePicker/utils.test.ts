/**
 * DateRangePicker utility function tests.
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
import { getActiveRailSection } from './utils';

describe( 'getActiveRailSection', () => {
	const referenceDate = '2026-08-20';

	it.each( [
		[ 'last-7-days', 7 ],
		[ 'last-28-days', 28 ],
		[ 'last-90-days', 90 ],
	] )( 'should return %s for that preset', ( slug ) => {
		expect(
			getActiveRailSection( { type: 'preset', slug }, referenceDate )
		).toBe( slug );
	} );

	it( 'should return the preset for a custom range with the same dates', () => {
		expect(
			getActiveRailSection(
				{
					type: 'custom',
					startDate: '2026-08-14',
					endDate: '2026-08-20',
				},
				referenceDate
			)
		).toBe( 'last-7-days' );
	} );

	it( 'should return custom for Last 14 days, which the rail does not offer', () => {
		expect(
			getActiveRailSection(
				{ type: 'preset', slug: 'last-14-days' },
				referenceDate
			)
		).toBe( 'custom' );
	} );

	it( 'should return calendarMonth for a past calendar month', () => {
		expect(
			getActiveRailSection(
				{ type: 'calendarMonth', month: '2026-06' },
				referenceDate
			)
		).toBe( 'calendarMonth' );
	} );

	it( 'should return calendarMonth for a custom range covering a whole month', () => {
		expect(
			getActiveRailSection(
				{
					type: 'custom',
					startDate: '2026-04-01',
					endDate: '2026-04-30',
				},
				referenceDate
			)
		).toBe( 'calendarMonth' );
	} );

	it( 'should return calendarMonth for February in a leap year', () => {
		expect(
			getActiveRailSection(
				{
					type: 'custom',
					startDate: '2028-02-01',
					endDate: '2028-02-29',
				},
				'2028-06-15'
			)
		).toBe( 'calendarMonth' );
		expect(
			getActiveRailSection(
				{
					type: 'custom',
					startDate: '2028-02-01',
					endDate: '2028-02-28',
				},
				'2028-06-15'
			)
		).toBe( 'custom' );
	} );

	it( 'should return calendarMonth for the current month ending on the reference date', () => {
		expect(
			getActiveRailSection(
				{ type: 'calendarMonth', month: '2026-08' },
				referenceDate
			)
		).toBe( 'calendarMonth' );
		expect(
			getActiveRailSection(
				{
					type: 'custom',
					startDate: '2026-08-01',
					endDate: '2026-08-20',
				},
				referenceDate
			)
		).toBe( 'calendarMonth' );
	} );

	it( 'should return the preset when a preset also covers a whole month', () => {
		// The 28 days ending on February 28, 2026 are the whole of February.
		expect(
			getActiveRailSection(
				{ type: 'calendarMonth', month: '2026-02' },
				'2026-02-28'
			)
		).toBe( 'last-28-days' );
	} );

	it( 'should return custom for a range that matches no preset and no month', () => {
		expect(
			getActiveRailSection(
				{
					type: 'custom',
					startDate: '2026-05-03',
					endDate: '2026-06-11',
				},
				referenceDate
			)
		).toBe( 'custom' );
	} );

	it( 'should return custom when the start date or the end date is empty', () => {
		expect(
			getActiveRailSection(
				{ type: 'custom', startDate: '', endDate: '2026-08-20' },
				referenceDate
			)
		).toBe( 'custom' );
		expect(
			getActiveRailSection(
				{ type: 'custom', startDate: '2026-08-01', endDate: '' },
				referenceDate
			)
		).toBe( 'custom' );
	} );

	it( 'should return custom when there is no selection', () => {
		expect( getActiveRailSection( undefined, referenceDate ) ).toBe(
			'custom'
		);
	} );
} );
