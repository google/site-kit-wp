/**
 * Placeholder daily traffic and published posts.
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
import type { PublishedPostsGroup } from '@/js/modules/analytics-4/components/traffic-overview/utils';
import type { BenchmarkingDailyTrafficRow } from '@/js/modules/analytics-4/utils/benchmarking/types';
import { getDateString, stringToDate } from '@/js/util';

/**
 * The visits the design plots for each of its 28 days, oldest first. They
 * climb from about 40 a day to about 150, with a dip under the first post.
 */
const PLACEHOLDER_DAILY_VISITS = [
	39, 33, 66, 25, 42, 41, 72, 39, 44, 38, 31, 57, 36, 55, 87, 66, 73, 61, 76,
	84, 70, 112, 134, 121, 145, 71, 141, 152,
];

/**
 * The placeholder groups of posts: how far through the plotted days each
 * group's dot sits, as in the design, and its posts, each with how many days
 * after the dot's day it was published, and its title, which names the landing
 * page of a placeholder key factor card.
 */
// The first group has more posts than its tooltip names, published over three
// days, as in the design.
const PLACEHOLDER_POSTS = [
	{
		position: 0.12,
		postCount: 18,
		posts: [
			{ dayOffset: 0, title: 'Ice cream is good for your health' },
			{ dayOffset: 1, title: 'The best ice cream shops guide' },
			{ dayOffset: 2, title: 'Eat ice cream every day' },
		],
	},
	{
		position: 0.48,
		postCount: 1,
		posts: [ { dayOffset: 0, title: 'Why gelato tastes richer' } ],
	},
	{
		position: 0.75,
		postCount: 1,
		posts: [ { dayOffset: 0, title: 'Ice cream sandwiches at home' } ],
	},
];

/**
 * Gets the visits the design plots, for the stories and tests of the Typical
 * Traffic Overview chart.
 *
 * The design's 28 days of visits stretch or shrink to cover the range, so the
 * line keeps the design's shape over a range of any length. No day has a
 * typical range.
 *
 * @since n.e.x.t
 *
 * @param {string} startDate The range's first day, as `YYYY-MM-DD`.
 * @param {string} endDate   The range's last day, as `YYYY-MM-DD`.
 * @return {Array.<Object>} One row for each day of the range, oldest first, each with null bounds.
 */
export function getPlaceholderDailyTraffic(
	startDate: string,
	endDate: string
): BenchmarkingDailyTrafficRow[] {
	const dates: string[] = [];

	// The date walks a day at a time, like the dates of the decoded response,
	// so a daylight-saving change inside the range skips no day.
	for (
		const date = stringToDate( startDate );
		getDateString( date ) <= endDate;
		date.setDate( date.getDate() + 1 )
	) {
		dates.push( getDateString( date ) );
	}

	const lastPosition = PLACEHOLDER_DAILY_VISITS.length - 1;

	return dates.map( ( date, index ) => {
		// How far through the design's days the day sits. A day between two of
		// them takes a value on the straight line between theirs.
		const position =
			dates.length > 1
				? ( index * lastPosition ) / ( dates.length - 1 )
				: lastPosition;
		const before = PLACEHOLDER_DAILY_VISITS[ Math.floor( position ) ];
		const after = PLACEHOLDER_DAILY_VISITS[ Math.ceil( position ) ];

		return {
			date,
			visits: Math.round(
				before +
					( position - Math.floor( position ) ) * ( after - before )
			),
			expectedMin: null,
			expectedMax: null,
		};
	} );
}

/**
 * Gets the groups of posts the design marks, for the stories and tests of the
 * Typical Traffic Overview chart.
 *
 * @since n.e.x.t
 *
 * @param {Array.<Object>} [dailyTraffic] Optional. The visits on each day, oldest first.
 * @return {Array.<Object>} Three groups of days of the daily traffic with posts, or none when it has no days.
 */
export function getPlaceholderPublishedPosts(
	dailyTraffic: BenchmarkingDailyTrafficRow[] = []
): PublishedPostsGroup[] {
	if ( ! dailyTraffic.length ) {
		return [];
	}

	const lastIndex = dailyTraffic.length - 1;

	return PLACEHOLDER_POSTS.map( ( { position, postCount, posts } ) => {
		const dotIndex = Math.round( position * lastIndex );

		// A post after the last plotted day takes the last day.
		function getDate( dayOffset: number ) {
			return dailyTraffic[ Math.min( dotIndex + dayOffset, lastIndex ) ]
				.date;
		}

		return {
			date: getDate( 0 ),
			startDate: getDate( 0 ),
			endDate: getDate( posts[ posts.length - 1 ].dayOffset ),
			postCount,
			posts: posts.map( ( { dayOffset, title } ) => ( {
				date: getDate( dayOffset ),
				title,
			} ) ),
		};
	} );
}
