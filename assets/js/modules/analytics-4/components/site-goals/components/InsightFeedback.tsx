/**
 * Site Goals insight feedback.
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
import { useCallback } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import {
	VOTE_DIRECTION_DOWN,
	VOTE_DIRECTION_UP,
	VoteDirection,
} from '@/js/components/feedback/constants';
import { FeedbackMenuOption } from '@/js/components/feedback/FeedbackMenu';
import ThumbsFeedback from '@/js/components/feedback/ThumbsFeedback';
import useViewContext from '@/js/hooks/useViewContext';
import useViewOnly from '@/js/hooks/useViewOnly';
import {
	SITE_GOALS_FEEDBACK_NAMESPACE,
	SITE_GOALS_INSIGHT_DOWNVOTE_REASONS,
	SITE_GOALS_INSIGHT_FEEDBACK_GROUPS_BY_GOAL_TYPE,
	SITE_GOALS_INSIGHT_UPVOTE_REASONS,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { ConversionInsight } from '@/js/modules/analytics-4/datastore/types';
import { trackEvent } from '@/js/util';

// The vote each reason belongs to, and the code the Site Kit service takes
// for it, by the reason's `vote_reason` feedback value.
const REASONS_BY_VALUE: Record<
	string,
	{ direction: VoteDirection; code: string }
> = {
	[ SITE_GOALS_INSIGHT_UPVOTE_REASONS.SAVED_TIME ]: {
		direction: VOTE_DIRECTION_UP,
		code: 'SAVED_TIME',
	},
	[ SITE_GOALS_INSIGHT_UPVOTE_REASONS.FOUND_NEW_TREND ]: {
		direction: VOTE_DIRECTION_UP,
		code: 'FOUND_NEW_TREND',
	},
	[ SITE_GOALS_INSIGHT_UPVOTE_REASONS.CLEAR_EXPLANATION ]: {
		direction: VOTE_DIRECTION_UP,
		code: 'CLEAR_EXPLANATION',
	},
	[ SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.INACCURATE_DATA ]: {
		direction: VOTE_DIRECTION_DOWN,
		code: 'INACCURATE_DATA',
	},
	[ SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.TOO_OBVIOUS ]: {
		direction: VOTE_DIRECTION_DOWN,
		code: 'TOO_OBVIOUS',
	},
	[ SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.TOO_VAGUE ]: {
		direction: VOTE_DIRECTION_DOWN,
		code: 'TOO_VAGUE',
	},
};

// The reasons offered after a vote on an insight.
const FEEDBACK_OPTIONS: Record< VoteDirection, FeedbackMenuOption[] > = {
	[ VOTE_DIRECTION_UP ]: [
		{
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_UPVOTE_REASONS.SAVED_TIME }`,
			label: __(
				'Saved me time — I didn’t have to dig through the numbers',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_UPVOTE_REASONS.SAVED_TIME,
		},
		{
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_UPVOTE_REASONS.FOUND_NEW_TREND }`,
			label: __(
				'Told me something I hadn’t noticed',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_UPVOTE_REASONS.FOUND_NEW_TREND,
		},
		{
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_UPVOTE_REASONS.CLEAR_EXPLANATION }`,
			label: __(
				'Helped me understand why the numbers changed',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_UPVOTE_REASONS.CLEAR_EXPLANATION,
		},
	],
	[ VOTE_DIRECTION_DOWN ]: [
		{
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.INACCURATE_DATA }`,
			label: __(
				'Doesn’t match the numbers shown below',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.INACCURATE_DATA,
		},
		{
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.TOO_OBVIOUS }`,
			label: __(
				'Too obvious / Just restates the numbers',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.TOO_OBVIOUS,
		},
		{
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.TOO_VAGUE }`,
			label: __(
				'I didn’t understand why the numbers changed',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.TOO_VAGUE,
		},
	],
};

interface InsightFeedbackProps {
	/** The goal type of the widget: `lead` or `ecommerce`. */
	goalType: GoalType;
	/** The insight the vote is on. */
	insight: ConversionInsight;
}

const InsightFeedback: FC< InsightFeedbackProps > = ( {
	goalType,
	insight,
} ) => {
	const viewOnly = useViewOnly();
	const viewContext = useViewContext();

	const { interactionID, scenario } = insight;

	// The service links a vote to the insight by its `interactionID` and
	// `scenario`, and takes it only from a user who connected their own
	// Google account, so the view-only dashboard has no thumbs.
	const vote = useSelect(
		( select: Select ) =>
			! viewOnly && interactionID && scenario
				? select( MODULES_ANALYTICS_4 ).getConversionInsightVote(
						interactionID
				  )
				: undefined,
		[ viewOnly, interactionID, scenario ]
	);

	const { voteOnConversionInsight } = useDispatch( MODULES_ANALYTICS_4 );

	const onVote = useCallback(
		( direction: VoteDirection ) => {
			trackEvent(
				`${ viewContext }_site-goals-insight-survey`,
				direction === VOTE_DIRECTION_UP ? 'vote_up' : 'vote_down',
				`${ goalType }:${ insight.scenario }`
			);

			voteOnConversionInsight( insight, direction );
		},
		[ goalType, insight, viewContext, voteOnConversionInsight ]
	);

	// The menu of reasons builds a new MDC menu whenever this callback
	// changes, which moves the keyboard focus out of the menu, so the
	// callback only changes with the insight.
	const onSelectFeedback = useCallback(
		( value: string | undefined ) => {
			// Every option has a value, so `value` is always one of the
			// reasons.
			const { direction, code } = REASONS_BY_VALUE[ value as string ];

			voteOnConversionInsight( insight, direction, code );
		},
		[ insight, voteOnConversionInsight ]
	);

	// The vote is `undefined` on the view-only dashboard and for an insight
	// without an `interactionID` or `scenario`, which get no thumbs, and
	// while the vote kept from an earlier page load is not known yet, when a
	// click could send a second vote.
	if ( vote === undefined ) {
		return null;
	}

	const question = __( 'Is this accurate?', 'google-site-kit' );

	return (
		<ThumbsFeedback
			ariaLabel={ question }
			feedbackNamespace={ SITE_GOALS_FEEDBACK_NAMESPACE }
			feedbackGroup={
				SITE_GOALS_INSIGHT_FEEDBACK_GROUPS_BY_GOAL_TYPE[ goalType ]
			}
			feedbackOptions={ FEEDBACK_OPTIONS }
			feedbackMenuHeading={ question }
			feedbackMenuNotice={ __(
				'Your feedback, the generated insight, and associated site metrics will be sent to Google and retained for up to 60 days to help improve Site Kit features',
				'google-site-kit'
			) }
			feedbackMenuPlacement="bottom-end"
			popperPlacement="bottom-end"
			onVote={ onVote }
			onSelectFeedback={ onSelectFeedback }
			voteDirection={ vote }
		/>
	);
};

export default InsightFeedback;
