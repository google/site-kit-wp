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
import type { FocusEvent, ForwardedRef } from 'react';

/**
 * WordPress dependencies
 */
import { useInstanceId } from '@wordpress/compose';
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
	/** The first day the group's posts were published on, as `YYYY-MM-DD`, which tells the group apart from the others. */
	startDate: string;
	/** How far the middle of the group's dot is from the left edge of the chart, in pixels. */
	x: number;
	/** How far the middle of the group's dot is from the top edge of the chart, in pixels. */
	y: number;
}

export interface PublishedPostTooltipShowOptions {
	/**
	 * The dot the keyboard opened the tooltip from. The tooltip moves the
	 * focus to its first post, and back to the dot when Escape closes it.
	 * Without it, as when the pointer opens the tooltip, the focus stays
	 * where it is.
	 */
	returnFocusTo?: HTMLButtonElement;
}

export interface PublishedPostTooltipHandle {
	/** Opens the tooltip over the dot of a group of days with published posts. Without `returnFocusTo`, as from the pointer, it leaves a tooltip the keyboard opened as it is while the focus is in it. */
	show: (
		group: PublishedPostTooltipGroup,
		options?: PublishedPostTooltipShowOptions
	) => void;
	/** Closes the tooltip after a short delay, unless the pointer or the focus moves onto it first. A tooltip the keyboard opened stays open while the focus is in it. */
	hide: () => void;
}

export interface PublishedPostTooltipProps {
	/** The ID of the tooltip, which the button on the dot it is open over points at. */
	id?: string;
	/** Gets the button on the dot after the given dot, if there is one. Tab moves the focus on to it from the last post of a tooltip the keyboard opened from the given dot. */
	getNextDot?: ( dot: HTMLButtonElement ) => HTMLButtonElement | undefined;
	/** Called with the group the tooltip shows when it opens or shows another group, and with `null` when it closes. */
	onGroupChange?: ( group: PublishedPostTooltipGroup | null ) => void;
}

/**
 * How long the tooltip stays open after the pointer leaves its dot, in
 * milliseconds. The pointer crosses other days on its way to the tooltip's
 * links, so the tooltip waits for it.
 */
export const PUBLISHED_POST_TOOLTIP_HIDE_DELAY = 300;

const PublishedPostTooltip = forwardRef(
	(
		{ id, getNextDot, onGroupChange }: PublishedPostTooltipProps,
		ref: ForwardedRef< PublishedPostTooltipHandle >
	) => {
		const [ group, setGroup ] =
			useState< PublishedPostTooltipGroup | null >( null );
		// How far the card moves sideways from the middle of the dot to stay
		// inside the chart, in pixels. The caret moves back by as much, so it
		// still points at the dot.
		const [ shift, setShift ] = useState( 0 );

		const headingID = useInstanceId(
			PublishedPostTooltip,
			'googlesitekit-traffic-overview__post-tooltip-heading'
		) as string;

		const tooltipRef = useRef< HTMLDivElement >( null );
		const hideTimeoutRef = useRef< ReturnType< typeof setTimeout > >();
		// The dot the keyboard opened the tooltip from, if it did.
		const returnFocusToRef = useRef< HTMLButtonElement >();
		// Whether the tooltip moves the focus into itself once it renders.
		const shouldFocusRef = useRef( false );

		// Whether the keyboard opened the tooltip and the focus is still in it.
		// The pointer that moves over the chart then leaves the tooltip as it
		// is: showing another group in it, or closing it, would take the focus
		// away from its posts, and from the dot that Escape gives it back to.
		// A tooltip the pointer opened doesn't stay so, even when one of its
		// posts has the focus, as after a click that opens the post in another
		// tab.
		const hasKeyboardFocus = useCallback(
			() =>
				!! returnFocusToRef.current &&
				!! tooltipRef.current?.contains(
					global.document.activeElement
				),
			[]
		);

		const cancelHide = useCallback( () => {
			clearTimeout( hideTimeoutRef.current );
		}, [] );

		const hide = useCallback( () => {
			clearTimeout( hideTimeoutRef.current );
			hideTimeoutRef.current = setTimeout( () => {
				if ( ! hasKeyboardFocus() ) {
					setGroup( null );
				}
			}, PUBLISHED_POST_TOOLTIP_HIDE_DELAY );
		}, [ hasKeyboardFocus ] );

		useImperativeHandle(
			ref,
			() => ( {
				show( nextGroup, { returnFocusTo } = {} ) {
					if ( ! returnFocusTo && hasKeyboardFocus() ) {
						return;
					}

					cancelHide();
					returnFocusToRef.current = returnFocusTo;
					shouldFocusRef.current = !! returnFocusTo;
					setGroup( nextGroup );
				},
				hide,
			} ),
			[ cancelHide, hasKeyboardFocus, hide ]
		);

		// A tooltip the keyboard opened gets the focus once it renders: its
		// first post's link, or the tooltip itself when no post has a link.
		useEffect( () => {
			const tooltip = tooltipRef.current;

			if ( ! group || ! tooltip || ! shouldFocusRef.current ) {
				return;
			}

			shouldFocusRef.current = false;
			(
				tooltip.querySelector< HTMLAnchorElement >( 'a[href]' ) ??
				tooltip
			).focus();
		}, [ group ] );

		// Escape closes the tooltip, however it opened, and gives the focus
		// back to its dot when the focus was in it.
		useEffect( () => {
			function handleKeyDown( event: KeyboardEvent ) {
				if ( ! group || event.key !== 'Escape' ) {
					return;
				}

				const hasFocus = !! tooltipRef.current?.contains(
					global.document.activeElement
				);

				cancelHide();
				setGroup( null );

				if ( hasFocus ) {
					returnFocusToRef.current?.focus();
				}
			}

			global.document.addEventListener( 'keydown', handleKeyDown );

			return () => {
				global.document.removeEventListener( 'keydown', handleKeyDown );
			};
		}, [ group, cancelHide ] );

		// The tooltip comes after all the dots, so the keyboard that leaves a
		// tooltip it opened moves on as though the tooltip came right after
		// its dot: Tab from its last post on to the next dot, and Shift+Tab
		// from its first post back to its dot. After the last dot, Tab leaves
		// the chart, as it would from that dot.
		useEffect( () => {
			const tooltip = tooltipRef.current;

			if ( ! group || ! tooltip ) {
				return () => {};
			}

			function handleTabKeyDown( event: KeyboardEvent ) {
				const dot = returnFocusToRef.current;

				if ( event.key !== 'Tab' || ! dot || ! tooltip ) {
					return;
				}

				// The focus leaves the tooltip from its first post backwards,
				// and from its last post forwards. The tooltip has the focus
				// itself when no post has a link.
				const links = tooltip.querySelectorAll( 'a[href]' );
				const edge = event.shiftKey
					? links[ 0 ]
					: links[ links.length - 1 ];

				if ( event.target !== ( edge ?? tooltip ) ) {
					return;
				}

				const nextFocus = event.shiftKey ? dot : getNextDot?.( dot );

				if ( ! nextFocus ) {
					return;
				}

				event.preventDefault();
				nextFocus.focus();

				// The tooltip closes at once, as with Escape, so its dot opens
				// it again rather than find it open without the focus.
				cancelHide();
				setGroup( null );
			}

			tooltip.addEventListener( 'keydown', handleTabKeyDown );

			return () => {
				tooltip.removeEventListener( 'keydown', handleTabKeyDown );
			};
		}, [ group, getNextDot, cancelHide ] );

		// The button on the dot the tooltip is open over tells screen readers
		// that its dialog is open.
		useEffect( () => {
			onGroupChange?.( group );
		}, [ group, onGroupChange ] );

		function handleBlur( event: FocusEvent< HTMLDivElement > ) {
			// The focus that moves from one post to another keeps it open.
			if (
				! event.currentTarget.contains( event.relatedTarget as Node )
			) {
				hide();
			}
		}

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
				id={ id }
				className="googlesitekit-traffic-overview__post-tooltip"
				style={ {
					left: group.x + shift,
					// The tip of the caret touches the outside of the dot's edge.
					top:
						group.y - getPublishedPostsDotRadius( group.postCount ),
				} }
				onMouseEnter={ cancelHide }
				onMouseLeave={ hide }
				onFocus={ cancelHide }
				onBlur={ handleBlur }
				// A dialog that doesn't hold the focus: the keyboard can open
				// it from a dot and leave it, as the pointer can.
				role="dialog"
				aria-labelledby={ headingID }
				// The tooltip takes the focus itself when it has no link.
				tabIndex={ -1 }
			>
				<div className="googlesitekit-traffic-overview__post-tooltip-card">
					<Typography
						as="p"
						id={ headingID }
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
