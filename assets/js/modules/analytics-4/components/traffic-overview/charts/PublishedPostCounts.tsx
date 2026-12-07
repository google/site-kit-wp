/**
 * Traffic Overview chart's post counts on the dots of groups of posts.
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
import {
	Fragment,
	forwardRef,
	useImperativeHandle,
	useState,
} from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { numFmt } from '@/js/util';

export interface PublishedPostCount {
	/** The number of posts of the group. */
	postCount: number;
	/** How far the middle of the group's dot is from the left edge of the chart, in pixels. */
	x: number;
	/** How far the middle of the group's dot is from the top edge of the chart, in pixels. */
	y: number;
}

export interface PublishedPostCountsHandle {
	/** Places a count on the dot of each group, once the chart has drawn the dots. */
	show: ( counts: PublishedPostCount[] ) => void;
}

/**
 * The biggest post count a dot shows. A bigger count shows as "99+", which
 * still fits on the dot.
 */
export const MAX_SHOWN_POST_COUNT = 99;

/**
 * Gets the text of a dot's post count.
 *
 * @since n.e.x.t
 *
 * @param {number} postCount The number of posts of the group.
 * @return {string} The count, or "99+" for a count above `MAX_SHOWN_POST_COUNT`.
 */
function getPostCountText( postCount: number ): string {
	if ( postCount <= MAX_SHOWN_POST_COUNT ) {
		return numFmt( postCount );
	}

	return sprintf(
		/* translators: %s: the biggest post count a dot on the chart shows, "99" */
		__( '%s+', 'google-site-kit' ),
		numFmt( MAX_SHOWN_POST_COUNT )
	);
}

// The counts keep the positions of the dots in their own state: a render of
// the chart would make Google Charts draw it again, and so place them again.
const PublishedPostCounts = forwardRef< PublishedPostCountsHandle >(
	( _props, ref ) => {
		const [ counts, setCounts ] = useState< PublishedPostCount[] >( [] );

		useImperativeHandle( ref, () => ( { show: setCounts } ), [] );

		return (
			<Fragment>
				{ counts.map( ( { postCount, x, y } ) => (
					// The chart's screen-reader text counts the posts of each
					// group, so the count on its dot is hidden from it. The
					// pointer passes through the count to the dot, whose
					// tooltip names the posts.
					<span
						key={ `${ x },${ y }` }
						className="googlesitekit-traffic-overview__post-count"
						style={ { left: x, top: y } }
						aria-hidden="true"
					>
						{ getPostCountText( postCount ) }
					</span>
				) ) }
			</Fragment>
		);
	}
);

export default PublishedPostCounts;
