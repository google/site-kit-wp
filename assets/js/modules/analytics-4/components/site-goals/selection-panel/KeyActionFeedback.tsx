/**
 * Site Goals Selection Panel KeyActionFeedback component.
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
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import {
	VOTE_DIRECTION_DOWN,
	VOTE_DIRECTION_UP,
	VoteDirection,
} from '@/js/components/feedback/constants';
import { FeedbackMenuOption } from '@/js/components/feedback/FeedbackMenu';
import ThumbsFeedback from '@/js/components/feedback/ThumbsFeedback';
import Typography from '@/js/components/Typography';
import useViewContext from '@/js/hooks/useViewContext';
import {
	SITE_GOALS_FEEDBACK_NAMESPACE,
	SITE_GOALS_PANEL_DOWNVOTE_REASONS,
	SITE_GOALS_PANEL_FEEDBACK_GROUPS_BY_GOAL_TYPE,
	SITE_GOALS_PANEL_UPVOTE_REASONS,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { trackEvent } from '@/js/util';

// The "Help us improve" reasons offered after voting on "Is this a key action?".
const FEEDBACK_OPTIONS: Record< VoteDirection, FeedbackMenuOption[] > = {
	[ VOTE_DIRECTION_UP ]: [
		{
			id: `site-goals-key-action-feedback-${ SITE_GOALS_PANEL_UPVOTE_REASONS.MATTERS_MOST }`,
			label: __( 'It’s what matters most', 'google-site-kit' ),
			value: SITE_GOALS_PANEL_UPVOTE_REASONS.MATTERS_MOST,
		},
		{
			id: `site-goals-key-action-feedback-${ SITE_GOALS_PANEL_UPVOTE_REASONS.ONLY_SOME_MATTER }`,
			label: __( 'Only some of them matter', 'google-site-kit' ),
			value: SITE_GOALS_PANEL_UPVOTE_REASONS.ONLY_SOME_MATTER,
		},
		{
			id: `site-goals-key-action-feedback-${ SITE_GOALS_PANEL_UPVOTE_REASONS.OTHER_ACTIONS_MATTER }`,
			label: __( 'Other actions matter too', 'google-site-kit' ),
			value: SITE_GOALS_PANEL_UPVOTE_REASONS.OTHER_ACTIONS_MATTER,
		},
	],
	[ VOTE_DIRECTION_DOWN ]: [
		{
			id: `site-goals-key-action-feedback-${ SITE_GOALS_PANEL_DOWNVOTE_REASONS.MISSING_OR_WRONG }`,
			label: __( 'Some are missing or wrong', 'google-site-kit' ),
			value: SITE_GOALS_PANEL_DOWNVOTE_REASONS.MISSING_OR_WRONG,
		},
		{
			id: `site-goals-key-action-feedback-${ SITE_GOALS_PANEL_DOWNVOTE_REASONS.CALL_OR_EMAIL_INSTEAD }`,
			label: __( 'People call or email instead', 'google-site-kit' ),
			value: SITE_GOALS_PANEL_DOWNVOTE_REASONS.CALL_OR_EMAIL_INSTEAD,
		},
		{
			id: `site-goals-key-action-feedback-${ SITE_GOALS_PANEL_DOWNVOTE_REASONS.SOMETHING_ELSE_MATTERS_MORE }`,
			label: __( 'Something else matters more', 'google-site-kit' ),
			value: SITE_GOALS_PANEL_DOWNVOTE_REASONS.SOMETHING_ELSE_MATTERS_MORE,
		},
	],
};

// MDC measures the space below the thumbs down to the edge of the window. This
// margin takes off the part the menu can't use: the panel's sticky footer (89px)
// and the gap the `auto-end` placement keeps from the thumbs (10px).
const FEEDBACK_MENU_ANCHOR_MARGIN = { bottom: 89 + 10 };

interface KeyActionFeedbackProps {
	goalType: GoalType;
}

/**
 * Renders the "Is this a key action?" thumbs feedback for a goal type in the
 * Site Goals selection panel, with a "Help us improve" menu of reasons after
 * each vote.
 *
 * @since 1.194.0
 * @since n.e.x.t Named the thumbs with the answers to the question, and opened the menu above the thumbs when it doesn't fit below them.
 *
 * @param props          Component props.
 * @param props.goalType Goal type (`ecommerce` or `lead`).
 * @return React element.
 */
const KeyActionFeedback: FC< KeyActionFeedbackProps > = ( { goalType } ) => {
	const viewContext = useViewContext();

	const primaryEventSlug = useSelect(
		( select: Select ) =>
			select( MODULES_ANALYTICS_4 ).getPrimaryActionEventSlug( goalType ),
		[ goalType ]
	) as string | undefined;

	function handleVote( direction: VoteDirection ) {
		trackEvent(
			`${ viewContext }_site-goals-key-action-survey`,
			direction === VOTE_DIRECTION_UP ? 'vote_up' : 'vote_down',
			primaryEventSlug
		);
	}

	return (
		<div className="googlesitekit-site-goals-selection-panel__primary-action-row-feedback">
			<Typography
				type="body"
				size="small"
				className="googlesitekit-site-goals-selection-panel__primary-action-row-prompt"
			>
				{ __( 'Is this a key action?', 'google-site-kit' ) }
			</Typography>
			<ThumbsFeedback
				feedbackNamespace={ SITE_GOALS_FEEDBACK_NAMESPACE }
				feedbackGroup={
					SITE_GOALS_PANEL_FEEDBACK_GROUPS_BY_GOAL_TYPE[ goalType ]
				}
				feedbackOptions={ FEEDBACK_OPTIONS }
				onVote={ handleVote }
				ariaLabel={ __( 'Is this a key action?', 'google-site-kit' ) }
				upvoteAriaLabel={ __(
					'Yes, this is a key action',
					'google-site-kit'
				) }
				downvoteAriaLabel={ __(
					'No, this is not a key action',
					'google-site-kit'
				) }
				popperPlacement="bottom-end"
				feedbackMenuPlacement="auto-end"
				feedbackMenuAnchorMargin={ FEEDBACK_MENU_ANCHOR_MARGIN }
			/>
		</div>
	);
};

export default KeyActionFeedback;
