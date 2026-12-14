/**
 * Traffic Overview chart's screen-reader text for a group of published posts.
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
 * External dependencies
 */
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { Fragment } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import VisuallyHidden from '@/js/components/VisuallyHidden';
import { PublishedPostsGroup } from '@/js/modules/analytics-4/components/traffic-overview/utils';
import { formatDate, numFmt } from '@/js/util';

export interface PublishedPostsScreenReaderTextProps {
	/** The group of published posts, whose dot is on the day the text follows. */
	group: PublishedPostsGroup;
}

/**
 * Formats a day as the chart's screen-reader text names it, such as "January
 * 15, 2025".
 *
 * @since 1.194.0
 *
 * @param {string} date The day, as `YYYY-MM-DD`.
 * @return {string} The formatted day.
 */
function formatDay( date: string ): string {
	return formatDate( date, { month: 'long' } );
}

// Each post the dot's tooltip names is read with the day it was published on,
// and the posts it doesn't name are read as a count, with the days they were
// published over.
const PublishedPostsScreenReaderText: FC<
	PublishedPostsScreenReaderTextProps
> = ( { group: { startDate, endDate, postCount, posts } } ) => {
	const morePostCount = postCount - posts.length;

	return (
		<Fragment>
			{ posts.map( ( { date, title }, index ) => (
				// Keyed by position: two posts of one group can share a title,
				// and nothing here reorders them.
				<VisuallyHidden key={ index }>
					{ sprintf(
						/* translators: 1: a day, such as "January 15, 2025". 2: the title of the post published on that day */
						__( 'Post published on %1$s: %2$s', 'google-site-kit' ),
						formatDay( date ),
						title
					) }
				</VisuallyHidden>
			) ) }
			{ morePostCount > 0 && startDate === endDate && (
				<VisuallyHidden>
					{ sprintf(
						/* translators: 1: a day, such as "January 15, 2025". 2: the number of other posts published on that day, such as "15" */
						_n(
							'%2$s more post published on %1$s',
							'%2$s more posts published on %1$s',
							morePostCount,
							'google-site-kit'
						),
						formatDay( startDate ),
						numFmt( morePostCount )
					) }
				</VisuallyHidden>
			) }
			{ morePostCount > 0 && startDate !== endDate && (
				<VisuallyHidden>
					{ sprintf(
						/* translators: 1: the first of a few days, such as "January 13, 2025". 2: the last of those days, such as "January 15, 2025". 3: the number of other posts published over those days, such as "15" */
						_n(
							'%3$s more post published from %1$s to %2$s',
							'%3$s more posts published from %1$s to %2$s',
							morePostCount,
							'google-site-kit'
						),
						formatDay( startDate ),
						formatDay( endDate ),
						numFmt( morePostCount )
					) }
				</VisuallyHidden>
			) }
		</Fragment>
	);
};

export default PublishedPostsScreenReaderText;
