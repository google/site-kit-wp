/**
 * Traffic Overview chart's published post tooltip.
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
import { clamp } from 'lodash';

/**
 * WordPress dependencies
 */
import {
	forwardRef,
	useCallback,
	useEffect,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import Link from '@/js/components/Link';
import Typography from '@/js/components/Typography';
import {
	SIZE_MEDIUM,
	SIZE_SMALL,
	TYPE_BODY,
	TYPE_LABEL,
} from '@/js/components/Typography/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import {
	PublishedPost,
	getPublishedPostsDotRadius,
} from '@/js/modules/analytics-4/components/traffic-overview/utils';
import { getLocale, numFmt, stringToDate } from '@/js/util';
import ChartTooltipCaret from '@/svg/icons/chart-tooltip-caret.svg';

export interface PublishedPostTooltipGroup {
	/** The posts of the group with the most visits, the most visited first, which the tooltip names, each with the day it was published on. */
	posts: PublishedPost[];
	/** The number of posts of the group, which can be more than `posts` lists. */
	postCount: number;
	/** How far the middle of the group's dot is from the left edge of the chart, in pixels. */
	x: number;
	/** How far the middle of the group's dot is from the top edge of the chart, in pixels. */
	y: number;
}

export interface PublishedPostTooltipHandle {
	/** Opens the tooltip over the dot of a group of days with published posts. */
	show: ( group: PublishedPostTooltipGroup ) => void;
	/** Closes the tooltip after a short delay, unless the pointer moves onto it first. */
	hide: () => void;
}

/**
 * How long the tooltip stays open after the pointer leaves its dot, in
 * milliseconds. The pointer crosses other days on its way to the tooltip's
 * links, so the tooltip waits for it.
 */
export const PUBLISHED_POST_TOOLTIP_HIDE_DELAY = 300;

const PublishedPostTooltip = forwardRef< PublishedPostTooltipHandle >(
	( _props, ref ) => {
		const [ group, setGroup ] =
			useState< PublishedPostTooltipGroup | null >( null );
		// How far the card moves sideways from the middle of the dot to stay
		// inside the chart, in pixels. The caret moves back by as much, so it
		// still points at the dot.
		const [ shift, setShift ] = useState( 0 );

		const tooltipRef = useRef< HTMLDivElement >( null );
		const hideTimeoutRef = useRef< ReturnType< typeof setTimeout > >();

		const cancelHide = useCallback( () => {
			clearTimeout( hideTimeoutRef.current );
		}, [] );

		const hide = useCallback( () => {
			clearTimeout( hideTimeoutRef.current );
			hideTimeoutRef.current = setTimeout(
				() => setGroup( null ),
				PUBLISHED_POST_TOOLTIP_HIDE_DELAY
			);
		}, [] );

		useImperativeHandle(
			ref,
			() => ( {
				show( nextGroup ) {
					cancelHide();
					setGroup( nextGroup );
				},
				hide,
			} ),
			[ cancelHide, hide ]
		);

		// A close still pending when the chart goes away is dropped.
		useEffect( () => cancelHide, [ cancelHide ] );

		useLayoutEffect( () => {
			const tooltip = tooltipRef.current;
			const chart = tooltip?.offsetParent;

			if ( ! group || ! tooltip || ! chart ) {
				return;
			}

			const left = group.x - tooltip.offsetWidth / 2;

			setShift(
				clamp( left, 0, chart.clientWidth - tooltip.offsetWidth ) - left
			);
		}, [ group ] );

		const detailsURLs = useSelect(
			( select: Select ) =>
				group?.posts.map( ( { url } ) =>
					url
						? select( CORE_SITE ).getAdminURL(
								'googlesitekit-dashboard',
								{ permaLink: url }
						  )
						: undefined
				),
			[ group ]
		);

		const dateFormatter = useMemo(
			() =>
				new Intl.DateTimeFormat( getLocale(), {
					month: 'short',
					day: 'numeric',
				} ),
			[]
		);

		if ( ! group ) {
			return null;
		}

		const morePostCount = group.postCount - group.posts.length;

		return (
			<div
				ref={ tooltipRef }
				className="googlesitekit-traffic-overview__post-tooltip"
				style={ {
					left: group.x + shift,
					// The tip of the caret touches the outside of the dot's edge.
					top:
						group.y - getPublishedPostsDotRadius( group.postCount ),
				} }
				onMouseEnter={ cancelHide }
				onMouseLeave={ hide }
			>
				<div className="googlesitekit-traffic-overview__post-tooltip-card">
					<Typography
						as="p"
						type={ TYPE_LABEL }
						size={ SIZE_MEDIUM }
						className="googlesitekit-traffic-overview__post-tooltip-heading"
					>
						{ sprintf(
							/* translators: %s: the number of posts published over a few days, such as "18" */
							_n(
								'%s post',
								'%s posts',
								group.postCount,
								'google-site-kit'
							),
							numFmt( group.postCount )
						) }
					</Typography>
					<ul className="googlesitekit-traffic-overview__post-tooltip-posts">
						{ group.posts.map( ( { date, title }, index ) => (
							// Keyed by position: two posts of one group can share a
							// title, and nothing here reorders them.
							<li
								key={ index }
								className="googlesitekit-traffic-overview__post-tooltip-post"
							>
								<Typography
									as="span"
									type={ TYPE_BODY }
									size={ SIZE_SMALL }
									className="googlesitekit-traffic-overview__post-tooltip-date"
								>
									{ dateFormatter.format(
										stringToDate( date )
									) }
								</Typography>
								{ detailsURLs?.[ index ] ? (
									<Link
										className="googlesitekit-traffic-overview__post-tooltip-title"
										href={ detailsURLs[ index ] }
										// The title is cut to one line, so hovering
										// it shows the whole of it.
										title={ title }
									>
										{ title }
									</Link>
								) : (
									<Typography
										as="span"
										type={ TYPE_LABEL }
										size={ SIZE_SMALL }
										className="googlesitekit-traffic-overview__post-tooltip-title"
										title={ title }
									>
										{ title }
									</Typography>
								) }
							</li>
						) ) }
					</ul>
					{ morePostCount > 0 && (
						<Typography
							as="p"
							type={ TYPE_BODY }
							size={ SIZE_SMALL }
							className="googlesitekit-traffic-overview__post-tooltip-more"
						>
							{ sprintf(
								/* translators: %s: the number of posts of the group that the tooltip doesn't name, such as "15" */
								__( '+%s more', 'google-site-kit' ),
								numFmt( morePostCount )
							) }
						</Typography>
					) }
				</div>
				<div
					className="googlesitekit-traffic-overview__post-tooltip-caret"
					style={ { transform: `translateX(${ -shift }px)` } }
				>
					<ChartTooltipCaret width={ 13 } height={ 7 } />
				</div>
			</div>
		);
	}
);

export default PublishedPostTooltip;
