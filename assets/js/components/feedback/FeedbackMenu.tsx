/**
 * FeedbackMenu component.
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
import classnames from 'classnames';
import { FC, ReactNode, RefObject } from 'react';
import { useClickAway, useKey } from 'react-use';

/**
 * WordPress dependencies
 */
import { useCallback, useEffect, useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Menu } from 'googlesitekit-components';
import { MenuItem } from '@/js/components/HeaderMenu';
import Typography from '@/js/components/Typography';
import {
	SIZE_LARGE,
	SIZE_SMALL,
	TYPE_LABEL,
} from '@/js/components/Typography/constants';
import P from '@/js/components/Typography/P';
import { useBreakpoint } from '@/js/hooks/useBreakpoint';
import { useKeyInside } from '@/js/hooks/useKeyInside';
import { Corner } from '@/js/material-components';
import { getStickyHeaderHeight } from '@/js/util/scroll';

// The space, in pixels, left between the sticky header and a menu the page
// scrolls to.
const STICKY_HEADER_GAP = 8;

export interface FeedbackMenuOption {
	id: string;
	label: ReactNode;
	value?: string;
}

export interface FeedbackMenuProps {
	id: string;
	isOpen: boolean;
	onClose: () => void;
	onSelect?: ( value: string | undefined ) => void;
	options: FeedbackMenuOption[];
	/**
	 * Where the menu opens. `auto-end` opens it under its anchor, or above the
	 * anchor where the space under it runs out, with the right edges lined up.
	 */
	placement?: 'top-start' | 'top-end' | 'bottom-end' | 'auto-end'; // TODO: Flesh out with more options.
	/**
	 * Space in pixels to keep free next to the anchor when MDC picks the side an
	 * `auto-end` menu opens on, such as the height of a footer that would cover
	 * the menu.
	 */
	anchorMargin?: {
		top?: number;
		bottom?: number;
		left?: number;
		right?: number;
	};
	sourceRef?: RefObject< HTMLButtonElement | HTMLAnchorElement >;
	// eslint-disable-next-line sitekit/acronym-case -- Native DOM type.
	wrapperRef?: RefObject< HTMLElement >;
	/** The heading above the options. */
	heading?: string;
	/** A line below the options, such as how the feedback is used. */
	notice?: string;
}

const FeedbackMenu: FC< FeedbackMenuProps > = ( {
	id,
	isOpen,
	onClose,
	onSelect,
	options,
	placement,
	anchorMargin,
	sourceRef,
	wrapperRef,
	heading = __( 'Help us improve', 'google-site-kit' ),
	notice,
} ) => {
	const breakpoint = useBreakpoint();

	const menuRef = useRef< HTMLDivElement >( null );
	const containerRef = wrapperRef || menuRef;
	const headingID = `${ id }-heading`;
	const noticeID = `${ id }-notice`;

	const onClickAway = useCallback( () => {
		if ( isOpen ) {
			onClose();
		}
	}, [ isOpen, onClose ] );

	const onKeyDown = useCallback(
		( event: KeyboardEvent ) => {
			if ( isOpen ) {
				event.stopPropagation();
				onClose();
				sourceRef?.current?.focus();
			}
		},
		[ isOpen, onClose, sourceRef ]
	);

	const onSelected = useCallback(
		( index: number ) => {
			onSelect?.( options[ index ].value );
			onClose();
			sourceRef?.current?.focus();
		},
		[ onClose, onSelect, options, sourceRef ]
	);

	// A menu above its anchor stays there even without room for it, so its top
	// can open behind the sticky header. MDC places the menu a frame after it
	// renders, so its position is only known once MDC reports it open.
	useEffect( () => {
		const menuElement = menuRef.current;

		if ( ! menuElement || ! placement?.startsWith( 'top' ) ) {
			return () => {};
		}

		function scrollBelowStickyHeader() {
			const hiddenHeight =
				getStickyHeaderHeight( breakpoint ) +
				STICKY_HEADER_GAP -
				( menuElement as HTMLDivElement ).getBoundingClientRect().top;

			if ( hiddenHeight > 0 ) {
				global.scrollBy( { top: -hiddenHeight, behavior: 'smooth' } );
			}
		}

		menuElement.addEventListener(
			'MDCMenuSurface:opened',
			scrollBelowStickyHeader
		);

		return () => {
			menuElement.removeEventListener(
				'MDCMenuSurface:opened',
				scrollBelowStickyHeader
			);
		};
	}, [ breakpoint, placement ] );

	useClickAway( containerRef, onClickAway );

	useKey( 'Escape', onKeyDown );
	useKey( 'Tab', onKeyDown );

	useKeyInside( 'Escape', containerRef, onKeyDown );
	useKeyInside( 'Tab', containerRef, onKeyDown );

	return (
		// @ts-expect-error - The `Menu` component is not typed yet.
		<Menu
			// MDC measures the space for the menu from the corner it is
			// anchored at. A bottom corner makes it measure from the bottom of
			// the anchor, where the menu opens. With the default top corner,
			// MDC would count the anchor's own height as space under it, and
			// keep a menu that runs off the screen under the anchor. The start
			// side doesn't matter, since the `auto-end` class sets the edges.
			anchorCorner={
				placement === 'auto-end' ? Corner.BOTTOM_START : undefined
			}
			anchorMargin={ anchorMargin }
			aria-describedby={ notice ? noticeID : undefined }
			aria-labelledby={ headingID }
			className={ classnames(
				'googlesitekit-feedback-menu',
				placement && `googlesitekit-feedback-menu--${ placement }`,
				{ 'googlesitekit-feedback-menu--has-notice': !! notice }
			) }
			footer={
				!! notice && (
					<P
						className="googlesitekit-feedback-menu__notice"
						id={ noticeID }
						size={ SIZE_SMALL }
					>
						{ notice }
					</P>
				)
			}
			heading={
				<Typography
					as="h3"
					className="googlesitekit-feedback-menu__heading"
					id={ headingID }
					size={ SIZE_LARGE }
					type={ TYPE_LABEL }
				>
					{ heading }
				</Typography>
			}
			id={ id }
			menuOpen={ isOpen }
			onSelected={ onSelected }
			ref={ menuRef }
		>
			{ options.map( ( option ) => (
				<MenuItem
					id={ option.id }
					itemClassName="googlesitekit-feedback-menu__item"
					key={ option.id }
					// @ts-expect-error - The `MenuItem` component is not typed yet.
					label={ option.label }
					labelClassName="googlesitekit-feedback-menu__item-label"
				/>
			) ) }
		</Menu>
	);
};

export default FeedbackMenu;
