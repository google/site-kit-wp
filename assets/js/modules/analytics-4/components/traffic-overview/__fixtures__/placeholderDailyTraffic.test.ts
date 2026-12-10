/**
 * Placeholder daily traffic and published posts tests.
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
import { BenchmarkingDailyTrafficRow } from '@/js/modules/analytics-4/utils/benchmarking/types';
import { getDateString } from '@/js/util';
import {
	getPlaceholderDailyTraffic,
	getPlaceholderPublishedPosts,
} from './placeholderDailyTraffic';

/**
 * Builds the daily traffic with one row for each count, from `2025-01-10` on.
 *
 * @since 1.194.0
 *
 * @param {Array.<number>} visits The visits on each day, oldest first.
 * @return {Array.<Object>} The daily traffic.
 */
function createDailyTraffic( visits: number[] ): BenchmarkingDailyTrafficRow[] {
	return visits.map( ( value, index ) => ( {
		date: getDateString( new Date( 2025, 0, 10 + index ) ),
		visits: value,
		expectedMin: null,
		expectedMax: null,
	} ) );
}

describe( 'getPlaceholderDailyTraffic', () => {
	it( "should give each day of a 28 day range the design's visits for that day", () => {
		const dailyTraffic = getPlaceholderDailyTraffic(
			'2025-01-09',
			'2025-02-05'
		);

		expect( dailyTraffic ).toHaveLength( 28 );
		expect( dailyTraffic[ 0 ] ).toEqual( {
			date: '2025-01-09',
			visits: 39,
			expectedMin: null,
			expectedMax: null,
		} );
		// The dip under the first post.
		expect( dailyTraffic[ 3 ] ).toEqual( {
			date: '2025-01-12',
			visits: 25,
			expectedMin: null,
			expectedMax: null,
		} );
		expect( dailyTraffic[ 27 ] ).toEqual( {
			date: '2025-02-05',
			visits: 152,
			expectedMin: null,
			expectedMax: null,
		} );
	} );

	it( "should stretch the design's visits over a shorter range, keeping its first and last days", () => {
		const dailyTraffic = getPlaceholderDailyTraffic(
			'2025-01-30',
			'2025-02-05'
		);

		expect( dailyTraffic.map( ( { date } ) => date ) ).toEqual( [
			'2025-01-30',
			'2025-01-31',
			'2025-02-01',
			'2025-02-02',
			'2025-02-03',
			'2025-02-04',
			'2025-02-05',
		] );
		// The second day sits halfway between the design's fifth and sixth
		// days, 42 and 41, so it takes 41.5, rounded to 42.
		expect( dailyTraffic.map( ( { visits } ) => visits ) ).toEqual( [
			39, 42, 38, 71, 76, 128, 152,
		] );
	} );

	it( 'should give one row for each day of a 90 day range', () => {
		// The range takes in the March start of daylight saving time, in the
		// time zones that have it.
		const dailyTraffic = getPlaceholderDailyTraffic(
			'2025-01-01',
			'2025-03-31'
		);
		const dates = dailyTraffic.map( ( { date } ) => date );

		expect( dailyTraffic ).toHaveLength( 90 );
		expect( new Set( dates ).size ).toBe( 90 );
		expect( dailyTraffic[ 0 ] ).toEqual( {
			date: '2025-01-01',
			visits: 39,
			expectedMin: null,
			expectedMax: null,
		} );
		expect( dailyTraffic[ 89 ] ).toEqual( {
			date: '2025-03-31',
			visits: 152,
			expectedMin: null,
			expectedMax: null,
		} );
	} );

	it( "should give a range of one day the design's last visits", () => {
		expect(
			getPlaceholderDailyTraffic( '2025-02-05', '2025-02-05' )
		).toEqual( [
			{
				date: '2025-02-05',
				visits: 152,
				expectedMin: null,
				expectedMax: null,
			},
		] );
	} );

	it( 'should give no day a typical range', () => {
		expect(
			getPlaceholderDailyTraffic( '2025-01-09', '2025-02-05' ).filter(
				( { expectedMin, expectedMax } ) =>
					expectedMin !== null || expectedMax !== null
			)
		).toEqual( [] );
	} );
} );

describe( 'getPlaceholderPublishedPosts', () => {
	it( 'should place the dots of three groups 12%, 48% and 75% of the way through the days of the daily traffic, the first a group of three days with more posts than it names', () => {
		// 28 days, from `2025-01-10` to `2025-02-06`, put the dots on the
		// days at the positions 3, 13 and 20.
		const dailyTraffic = createDailyTraffic( Array( 28 ).fill( 10 ) );

		expect( getPlaceholderPublishedPosts( dailyTraffic ) ).toEqual( [
			{
				date: '2025-01-13',
				startDate: '2025-01-13',
				endDate: '2025-01-15',
				postCount: 18,
				posts: [
					{
						date: '2025-01-13',
						title: 'Ice cream is good for your health',
					},
					{
						date: '2025-01-14',
						title: 'The best ice cream shops guide',
					},
					{ date: '2025-01-15', title: 'Eat ice cream every day' },
				],
			},
			{
				date: '2025-01-23',
				startDate: '2025-01-23',
				endDate: '2025-01-23',
				postCount: 1,
				posts: [
					{ date: '2025-01-23', title: 'Why gelato tastes richer' },
				],
			},
			{
				date: '2025-01-30',
				startDate: '2025-01-30',
				endDate: '2025-01-30',
				postCount: 1,
				posts: [
					{
						date: '2025-01-30',
						title: 'Ice cream sandwiches at home',
					},
				],
			},
		] );
	} );

	it( 'should give a post after the last plotted day the last day', () => {
		const dailyTraffic = createDailyTraffic( Array( 2 ).fill( 10 ) );

		expect(
			getPlaceholderPublishedPosts( dailyTraffic )[ 0 ]
		).toMatchObject( {
			date: '2025-01-10',
			endDate: '2025-01-11',
			posts: [
				{ date: '2025-01-10' },
				{ date: '2025-01-11' },
				{ date: '2025-01-11' },
			],
		} );
	} );

	it( 'should give no posts without daily traffic', () => {
		expect( getPlaceholderPublishedPosts() ).toEqual( [] );
		expect( getPlaceholderPublishedPosts( [] ) ).toEqual( [] );
	} );
} );
