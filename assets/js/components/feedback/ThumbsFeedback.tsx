/**
 * ThumbsFeedback component.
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
import { FC, MouseEvent } from 'react';

/**
 * WordPress dependencies
 */
import { useInstanceId } from '@wordpress/compose';
import { Fragment, useCallback, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Button } from 'googlesitekit-components';
import { useDispatch } from 'googlesitekit-data';
import Typography from '@/js/components/Typography';
import Popper, {
	PopperPlacement,
} from '@/js/googlesitekit/components-gm2/Popper';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { useKeyInside } from '@/js/hooks/useKeyInside';
import CloseIcon from '@/svg/icons/close.svg';
import ThumbDownIcon from '@/svg/icons/thumb-down.svg';
import ThumbUpIcon from '@/svg/icons/thumb-up.svg';
import {
	FEEDBACK_KEY_VOTE,
	FEEDBACK_KEY_VOTE_REASON,
	VOTE_DIRECTION_DOWN,
	VOTE_DIRECTION_UP,
	VoteDirection,
} from './constants';
import FeedbackMenu, {
	FeedbackMenuOption,
	FeedbackMenuProps,
} from './FeedbackMenu';

// Use a tighter gap for bottom-placed poppers. Top placement keeps the default (9px).
const BOTTOM_POPPER_OFFSET = 4;

export interface ThumbsFeedbackProps {
	/** The product area the feedback is about. Omit, with `feedbackGroup`, to send nothing to the feedback endpoint. */
	feedbackNamespace?: string;
	/** The item within the namespace the feedback is about. Omit, with `feedbackNamespace`, to send nothing to the feedback endpoint. */
	feedbackGroup?: string;
	onVote?: ( direction: VoteDirection ) => void;
	ariaLabel?: string;
	/** The accessible label of the thumbs-up button. */
	upvoteAriaLabel?: string;
	/** The accessible label of the thumbs-down button. */
	downvoteAriaLabel?: string;
	popperPlacement?: PopperPlacement;
	feedbackMenuPlacement?: FeedbackMenuProps[ 'placement' ];
	/** The space to keep free next to the thumbs when an `auto-end` feedback menu picks its side. */
	feedbackMenuAnchorMargin?: FeedbackMenuProps[ 'anchorMargin' ];
	/** The heading of the feedback menu. */
	feedbackMenuHeading?: FeedbackMenuProps[ 'heading' ];
	/** A line below the options of the feedback menu. */
	feedbackMenuNotice?: FeedbackMenuProps[ 'notice' ];
	voteDirection?: VoteDirection | null;
	feedbackOptions?: Partial< Record< VoteDirection, FeedbackMenuOption[] > >;
	onSelectFeedback?: (
		value: string | undefined,
		direction: VoteDirection | null
	) => void;
	/** Callback run when the thank-you message closes, on its own or by the user. */
	onFeedbackMessageClose?: () => void;
}

/**
 * Renders thumbs-up and thumbs-down buttons that send feedback
 * and show a thank-you popper after the user votes.
 *
 * @since 1.182.0
 * @since 1.192.0 Replaced the `voteID` prop with `feedbackNamespace` and `feedbackGroup`, and send votes to the feedback endpoint instead of triggering a survey.
 * @since 1.194.0 Sent the selected feedback option's value to the feedback endpoint, added the `feedbackMenuPlacement`, `feedbackMenuHeading`, and `feedbackMenuNotice` props, passed `onSelectFeedback` the direction of the menu, and closed an open feedback menu when its thumb is clicked again. Added the `onFeedbackMessageClose` prop, sent a vote and ran `onVote` only when its direction differs from the last vote, and disabled the thumbs once the thank-you message shows.
 * @since n.e.x.t Added the `upvoteAriaLabel`, `downvoteAriaLabel`, and `feedbackMenuAnchorMargin` props, and opened the other thumb's menu when the user switches thumbs while a menu is open.
 *
 * @param props                          Component props.
 * @param props.feedbackNamespace        Optional product area the feedback is about. Without it and `feedbackGroup`, nothing is sent to the feedback endpoint, and only `onVote` and `onSelectFeedback` get the feedback.
 * @param props.feedbackGroup            Optional item within the namespace the feedback is about.
 * @param props.onVote                   Optional callback run after the user votes in a direction other than the last vote's.
 * @param props.ariaLabel                Accessible label for the button group.
 * @param props.upvoteAriaLabel          Accessible label for the thumbs-up button, defaults to `Yes, this was helpful`.
 * @param props.downvoteAriaLabel        Accessible label for the thumbs-down button, defaults to `No, this was not helpful`.
 * @param props.popperPlacement          Popper position, defaults to `top-end`.
 * @param props.feedbackMenuPlacement    Feedback menu position, defaults to `top-start`.
 * @param props.feedbackMenuAnchorMargin Optional space in pixels to keep free next to the thumbs when an `auto-end` feedback menu picks the side it opens on.
 * @param props.feedbackMenuHeading      Feedback menu heading, defaults to `Help us improve`.
 * @param props.feedbackMenuNotice       Optional line below the feedback menu's options.
 * @param props.voteDirection            Controlled vote; null selects neither thumb. Omit to manage selection internally.
 * @param props.feedbackOptions          Feedback options for each vote direction.
 * @param props.onSelectFeedback         Callback run with the chosen option's value, or `undefined` for an option without one, and the direction of its menu. With a namespace and a group, the value is already sent as `vote_reason` feedback.
 * @param props.onFeedbackMessageClose   Optional callback run when the thank-you message closes, on its own or by the user.
 * @return React element.
 */
const ThumbsFeedback: FC< ThumbsFeedbackProps > = ( {
	feedbackNamespace,
	feedbackGroup,
	onVote,
	ariaLabel,
	upvoteAriaLabel = __( 'Yes, this was helpful', 'google-site-kit' ),
	downvoteAriaLabel = __( 'No, this was not helpful', 'google-site-kit' ),
	popperPlacement = 'top-end',
	feedbackMenuPlacement = 'top-start',
	feedbackMenuAnchorMargin,
	feedbackMenuHeading,
	feedbackMenuNotice,
	voteDirection,
	feedbackOptions,
	onSelectFeedback,
	onFeedbackMessageClose,
} ) => {
	const { sendFeedback } = useDispatch( CORE_USER );

	const sendsFeedback = !! feedbackNamespace && !! feedbackGroup;

	const [ feedbackDirection, setFeedbackDirection ] =
		useState< VoteDirection | null >( null );

	const [ internalDirection, setInternalDirection ] =
		useState< VoteDirection | null >( null );

	const selectedDirection =
		voteDirection === undefined ? internalDirection : voteDirection;

	// eslint-disable-next-line sitekit/acronym-case
	const [ anchorElement, setAnchorElement ] = useState< HTMLElement | null >(
		null
	);
	const [ voteCount, setVoteCount ] = useState( 0 );
	// Once the thank-you message shows, the feedback is complete, and the
	// thumbs take no more clicks.
	const [ isFeedbackComplete, setIsFeedbackComplete ] = useState( false );

	const wrapperRef = useRef< HTMLDivElement >( null );
	const sourceRef = useRef< HTMLButtonElement | null >( null );
	// The direction of the user's last vote.
	const lastVoteDirectionRef = useRef< VoteDirection | null >( null );

	const menuID = useInstanceId(
		ThumbsFeedback,
		'thumbs-feedback-menu'
	) as string;

	const isFeedbackMenuOpen = feedbackDirection !== null;

	const selectedFeedbackOptions = feedbackDirection
		? feedbackOptions?.[ feedbackDirection ]
		: undefined;

	const closeFeedbackMenu = useCallback( () => {
		setFeedbackDirection( null );
	}, [] );

	const selectFeedback = useCallback(
		( value: string | undefined ) => {
			closeFeedbackMenu();

			if ( value && sendsFeedback ) {
				sendFeedback( {
					namespace: feedbackNamespace,
					group: feedbackGroup,
					key: FEEDBACK_KEY_VOTE_REASON,
					value,
				} );
			}

			setAnchorElement( wrapperRef.current );
			setVoteCount( ( count ) => count + 1 );
			setIsFeedbackComplete( true );

			onSelectFeedback?.( value, feedbackDirection );
		},
		[
			closeFeedbackMenu,
			feedbackDirection,
			feedbackGroup,
			feedbackNamespace,
			onSelectFeedback,
			sendFeedback,
			sendsFeedback,
		]
	);

	function handleVote( direction: VoteDirection ) {
		return ( event: MouseEvent< HTMLButtonElement > ) => {
			// The thumbs are only `aria-disabled`, so they keep the focus and
			// the user can still close the thank-you message with Escape. A
			// click from the keyboard still reaches them, and is ignored here.
			if ( isFeedbackComplete ) {
				return;
			}

			// MDC closes the open menu on any click outside it, the thumb that
			// opened it included. Unless this component closes the menu as
			// well, it still counts the menu as open, and the next click on the
			// thumb doesn't open it again. This click only closes the menu, so
			// it sends no vote.
			if ( feedbackDirection === direction ) {
				closeFeedbackMenu();
				return;
			}

			// Closing the feedback menu without picking a reason leaves the
			// thumbs enabled, so the user can click the same thumb again to
			// pick the reason they skipped. That click opens the menu again,
			// but is no new vote: it sends nothing and doesn't run `onVote`.
			const isNewVote = lastVoteDirectionRef.current !== direction;

			if ( isNewVote ) {
				lastVoteDirectionRef.current = direction;

				if ( sendsFeedback ) {
					sendFeedback( {
						namespace: feedbackNamespace,
						group: feedbackGroup,
						key: FEEDBACK_KEY_VOTE,
						value: direction,
					} );
				}

				if ( voteDirection === undefined ) {
					setInternalDirection( direction );
				}
			}

			const hasFeedbackOptions =
				!! feedbackOptions?.[ direction ]?.length;

			sourceRef.current = event.currentTarget;

			setAnchorElement( hasFeedbackOptions ? null : wrapperRef.current );
			setFeedbackDirection( hasFeedbackOptions ? direction : null );
			setVoteCount( ( count ) => count + 1 );
			setIsFeedbackComplete( ! hasFeedbackOptions );

			if ( isNewVote ) {
				onVote?.( direction );
			}
		};
	}

	function handleClose() {
		setAnchorElement( null );
		onFeedbackMessageClose?.();
	}

	function handleEscape( event: KeyboardEvent ) {
		if ( anchorElement ) {
			event.stopPropagation();
			handleClose();
		}
	}

	useKeyInside( 'Escape', wrapperRef, handleEscape );

	const isUpvote = selectedDirection === VOTE_DIRECTION_UP;
	const isDownvote = selectedDirection === VOTE_DIRECTION_DOWN;

	const hasUpvoteFeedbackOptions = !! feedbackOptions?.up?.length;
	const hasDownvoteFeedbackOptions = !! feedbackOptions?.down?.length;

	const isUpvoteFeedbackMenuOpen =
		hasUpvoteFeedbackOptions && feedbackDirection === VOTE_DIRECTION_UP;

	const isDownvoteFeedbackMenuOpen =
		hasDownvoteFeedbackOptions && feedbackDirection === VOTE_DIRECTION_DOWN;

	const popperOffset = popperPlacement.startsWith( 'bottom' )
		? BOTTOM_POPPER_OFFSET
		: undefined;

	return (
		<Fragment>
			<div
				className={ classnames( 'googlesitekit-thumbs-feedback', {
					'mdc-menu-surface--anchor': !! feedbackOptions,
					'googlesitekit-thumbs-feedback--voted':
						selectedDirection !== null,
					'googlesitekit-thumbs-feedback--complete':
						isFeedbackComplete,
				} ) }
				role="group"
				aria-label={
					ariaLabel ??
					__( 'Is this section helpful?', 'google-site-kit' )
				}
				ref={ wrapperRef }
			>
				<Button
					// @ts-expect-error - The `Button` component is not typed yet.
					icon={ <ThumbUpIcon width={ 20 } height={ 20 } /> }
					aria-label={ upvoteAriaLabel }
					aria-controls={
						hasUpvoteFeedbackOptions ? menuID : undefined
					}
					aria-expanded={
						hasUpvoteFeedbackOptions
							? isUpvoteFeedbackMenuOpen
							: undefined
					}
					aria-haspopup={
						hasUpvoteFeedbackOptions ? 'menu' : undefined
					}
					aria-pressed={ isUpvote }
					aria-disabled={ isFeedbackComplete }
					className={ classnames(
						'googlesitekit-thumbs-feedback__button',
						'googlesitekit-thumbs-feedback__button--up'
					) }
					onClick={ handleVote( VOTE_DIRECTION_UP ) }
					tertiary
					hideTooltipTitle
				/>
				<Button
					// @ts-expect-error - The `Button` component is not typed yet.
					icon={ <ThumbDownIcon width={ 20 } height={ 20 } /> }
					aria-label={ downvoteAriaLabel }
					aria-controls={
						hasDownvoteFeedbackOptions ? menuID : undefined
					}
					aria-expanded={
						hasDownvoteFeedbackOptions
							? isDownvoteFeedbackMenuOpen
							: undefined
					}
					aria-haspopup={
						hasDownvoteFeedbackOptions ? 'menu' : undefined
					}
					aria-pressed={ isDownvote }
					aria-disabled={ isFeedbackComplete }
					className={ classnames(
						'googlesitekit-thumbs-feedback__button',
						'googlesitekit-thumbs-feedback__button--down'
					) }
					onClick={ handleVote( VOTE_DIRECTION_DOWN ) }
					tertiary
					hideTooltipTitle
				/>
				{ !! selectedFeedbackOptions?.length && (
					<FeedbackMenu
						// The menu only opens when it mounts or when `isOpen`
						// turns `true`, which it already is when the user
						// switches thumbs. A key per direction mounts a new
						// menu for the other thumb, so that one opens too.
						key={ feedbackDirection }
						heading={ feedbackMenuHeading }
						id={ menuID }
						isOpen={ isFeedbackMenuOpen }
						notice={ feedbackMenuNotice }
						onClose={ closeFeedbackMenu }
						onSelect={ selectFeedback }
						placement={ feedbackMenuPlacement }
						anchorMargin={ feedbackMenuAnchorMargin }
						options={ selectedFeedbackOptions }
						sourceRef={ sourceRef }
						wrapperRef={ wrapperRef }
					/>
				) }
			</div>
			<Popper
				anchorElement={ anchorElement }
				onClose={ handleClose }
				placement={ popperPlacement }
				resetKey={ voteCount }
				offset={ popperOffset }
				className="googlesitekit-thumbs-feedback__popper"
			>
				<Typography
					type="body"
					size="small"
					role="status"
					className="googlesitekit-thumbs-feedback__popper-text"
				>
					{ __( 'Thanks for the feedback!', 'google-site-kit' ) }
				</Typography>
				<Button
					// @ts-expect-error - The `Button` component is not typed yet.
					icon={ <CloseIcon width={ 11 } height={ 11 } /> }
					aria-label={ __(
						'Close feedback message',
						'google-site-kit'
					) }
					className="googlesitekit-thumbs-feedback__popper-close"
					onClick={ handleClose }
					hideTooltipTitle
				/>
			</Popper>
		</Fragment>
	);
};

export default ThumbsFeedback;
