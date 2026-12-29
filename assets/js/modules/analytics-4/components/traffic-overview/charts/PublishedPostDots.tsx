/**
 * PublishedPostDots component.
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
	useRef,
	useState,
} from '@wordpress/element';
import { _n, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import VisuallyHidden from '@/js/components/VisuallyHidden';
import { getPublishedPostsDotRadius } from '@/js/modules/analytics-4/components/traffic-overview/utils';
import { formatDate, numFmt } from '@/js/util';
import type { PublishedPostTooltipGroup } from './PublishedPostTooltip';

export interface PublishedPostDot {
	/** The group of posts the dot marks, as its tooltip shows them, with the first day they were published on and the position of the dot. */
	group: PublishedPostTooltipGroup;
	/** The last day the group's posts were published on, as `YYYY-MM-DD`. */
	endDate: string;
}

export interface PublishedPostDotsHandle {
	/** Puts a button on the dot of each group, once the chart has drawn the dots. */
	show: ( dots: PublishedPostDot[] ) => void;
	/** Gets the button on the dot after the given button's dot, if there is one. */
	getNext: ( button: HTMLButtonElement ) => HTMLButtonElement | undefined;
	/** Marks the button on the dot the tooltip is open over, given the group the tooltip shows, or `null` once it closes. */
	setOpenGroup: ( group: PublishedPostTooltipGroup | null ) => void;
}

export interface PublishedPostDotsProps {
	/** The ID of the tooltip, which the button on the dot it is open over points at. */
	tooltipID: string;
	/** Opens the tooltip of a group, from the button on its dot. */
	onOpen: (
		group: PublishedPostTooltipGroup,
		button: HTMLButtonElement
	) => void;
	/** Called when the button on a dot loses the focus. */
	onBlur: () => void;
}

/**
 * Gets the name of the button on a group's dot: its number of posts and the
 * days they were published on.
 *
 * @since n.e.x.t
 *
 * @param {Object} dot The dot.
 * @return {string} The name, such as "4 posts published from January 15, 2025 to January 16, 2025".
 */
function getDotName( dot: PublishedPostDot ): string {
	const {
		group: { postCount, startDate },
		endDate,
	} = dot;

	if ( startDate === endDate ) {
		return sprintf(
			/* translators: 1: the number of posts published on a day, such as "4". 2: the day, such as "January 15, 2025" */
			_n(
				'%1$s post published on %2$s',
				'%1$s posts published on %2$s',
				postCount,
				'google-site-kit'
			),
			numFmt( postCount ),
			formatDate( startDate, { month: 'long' } )
		);
	}

	return sprintf(
		/* translators: 1: the number of posts published over a few days, such as "4". 2: the first of those days, such as "January 15, 2025". 3: the last of those days, such as "January 16, 2025" */
		_n(
			'%1$s post published from %2$s to %3$s',
			'%1$s posts published from %2$s to %3$s',
			postCount,
			'google-site-kit'
		),
		numFmt( postCount ),
		formatDate( startDate, { month: 'long' } ),
		formatDate( endDate, { month: 'long' } )
	);
}

// The buttons let the keyboard open the tooltip of a dot, which the pointer
// opens by moving onto the dot. They keep the positions of the dots in their
// own state, as the post counts do: a render of the chart would make Google
// Charts draw it again, and so place them again. They are keyed by their
// group's first day rather than by their position, so a button keeps its
// focus when the chart is drawn again at a new size and moves its dot.
const PublishedPostDots = forwardRef<
	PublishedPostDotsHandle,
	PublishedPostDotsProps
>( ( { tooltipID, onOpen, onBlur }, ref ) => {
	const [ dots, setDots ] = useState< PublishedPostDot[] >( [] );
	// The group the tooltip shows, over its dot, while it is open.
	const [ openGroup, setOpenGroup ] =
		useState< PublishedPostTooltipGroup | null >( null );
	// The buttons, in the order of their dots.
	const buttonsRef = useRef< ( HTMLButtonElement | null )[] >( [] );

	useImperativeHandle(
		ref,
		() => ( {
			show: setDots,
			setOpenGroup,
			getNext( button ) {
				const buttons = buttonsRef.current;
				const index = buttons.indexOf( button );

				if ( index === -1 ) {
					return undefined;
				}

				return buttons[ index + 1 ] ?? undefined;
			},
		} ),
		[]
	);

	return (
		<Fragment>
			{ dots.map( ( dot, index ) => {
				const { group } = dot;
				const size = 2 * getPublishedPostsDotRadius( group.postCount );
				// The tooltip is open over the dot of its group, whether the
				// keyboard or the pointer opened it.
				const isOpen = openGroup?.startDate === group.startDate;

				return (
					// The pointer passes through the button to the dot, so only
					// the keyboard uses it, and its focus ring shows on the dot.
					<button
						key={ group.startDate }
						ref={ ( button ) => {
							buttonsRef.current[ index ] = button;
						} }
						type="button"
						className="googlesitekit-traffic-overview__post-dot"
						style={ {
							left: group.x,
							top: group.y,
							width: size,
							height: size,
						} }
						onClick={ ( event ) =>
							onOpen( group, event.currentTarget )
						}
						onBlur={ onBlur }
						// The button tells screen readers that it opens a
						// dialog, and which dialog is open while it is.
						aria-haspopup="dialog"
						aria-expanded={ isOpen || undefined }
						aria-controls={ isOpen ? tooltipID : undefined }
					>
						<VisuallyHidden>{ getDotName( dot ) }</VisuallyHidden>
					</button>
				);
			} ) }
		</Fragment>
	);
} );

export default PublishedPostDots;
