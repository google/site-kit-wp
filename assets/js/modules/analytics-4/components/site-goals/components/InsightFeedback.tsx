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
import { useRef, useState } from '@wordpress/element';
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
	SITE_GOALS_INSIGHT_REASON_CODES,
	SITE_GOALS_INSIGHT_UPVOTE_REASONS,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { ConversionInsight } from '@/js/modules/analytics-4/datastore/types';
import { trackEvent } from '@/js/util';

// The "Is this accurate?" reasons offered after each vote on the insight.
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
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_UPVOTE_REASONS.NEW_FINDING }`,
			label: __(
				'Told me something I hadn’t noticed',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_UPVOTE_REASONS.NEW_FINDING,
		},
		{
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_UPVOTE_REASONS.EXPLAINED_CHANGE }`,
			label: __(
				'Helped me understand why the numbers changed',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_UPVOTE_REASONS.EXPLAINED_CHANGE,
		},
	],
	[ VOTE_DIRECTION_DOWN ]: [
		{
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.NUMBERS_MISMATCH }`,
			label: __(
				'Doesn’t match the numbers shown below',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.NUMBERS_MISMATCH,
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
			id: `site-goals-insight-feedback-${ SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.UNCLEAR_EXPLANATION }`,
			label: __(
				'I didn’t understand why the numbers changed',
				'google-site-kit'
			),
			value: SITE_GOALS_INSIGHT_DOWNVOTE_REASONS.UNCLEAR_EXPLANATION,
		},
	],
};

interface InsightFeedbackProps {
	/** The goal type of the widget: `lead` or `ecommerce`. */
	goalType: GoalType;
	/** The insight the vote is about. */
	insight: ConversionInsight;
}

const InsightFeedback: FC< InsightFeedbackProps > = ( {
	goalType,
	insight,
} ) => {
	const isViewOnly = useViewOnly();
	const viewContext = useViewContext();
	const { interactionID, scenario } = insight;

	const storedVote = useSelect(
		( select: Select ) =>
			interactionID
				? select( MODULES_ANALYTICS_4 ).getConversionInsightVote(
						interactionID
				  )
				: null,
		[ interactionID ]
	);

	const { voteOnConversionInsight } = useDispatch( MODULES_ANALYTICS_4 );

	// The insight takes one vote and one reason, so this mount keeps the
	// direction it sent, and whether it sent a reason.
	const [ sentDirection, setSentDirection ] =
		useState< VoteDirection | null >( null );
	const hasSentReason = useRef( false );

	function handleVote( direction: VoteDirection ) {
		trackEvent(
			`${ viewContext }_site-goals-insight-survey`,
			direction === VOTE_DIRECTION_UP ? 'vote_up' : 'vote_down',
			`${ goalType }:${ scenario }`
		);

		if ( storedVote !== null || sentDirection !== null ) {
			return;
		}

		setSentDirection( direction );
		voteOnConversionInsight( insight, direction );
	}

	function handleSelectFeedback( value: string | undefined ) {
		// A reason of the other thumb would go with the wrong sentiment.
		const isReasonOfSentVote =
			sentDirection !== null &&
			FEEDBACK_OPTIONS[ sentDirection ].some(
				( option ) => option.value === value
			);

		if ( ! value || ! isReasonOfSentVote || hasSentReason.current ) {
			return;
		}

		hasSentReason.current = true;
		voteOnConversionInsight(
			insight,
			sentDirection,
			SITE_GOALS_INSIGHT_REASON_CODES[ value ]
		);
	}

	if (
		isViewOnly ||
		! interactionID ||
		! scenario ||
		storedVote === undefined
	) {
		return null;
	}

	return (
		<ThumbsFeedback
			ariaLabel={ __( 'Is this accurate?', 'google-site-kit' ) }
			feedbackGroup={
				SITE_GOALS_INSIGHT_FEEDBACK_GROUPS_BY_GOAL_TYPE[ goalType ]
			}
			feedbackMenuHeading={ __( 'Is this accurate?', 'google-site-kit' ) }
			feedbackMenuNotice={ __(
				'Your feedback, the generated insight, and associated site metrics will be sent to Google and retained for up to 60 days to help improve Site Kit features',
				'google-site-kit'
			) }
			feedbackMenuPlacement="bottom-end"
			feedbackNamespace={ SITE_GOALS_FEEDBACK_NAMESPACE }
			feedbackOptions={ FEEDBACK_OPTIONS }
			onSelectFeedback={ handleSelectFeedback }
			onVote={ handleVote }
			popperPlacement="bottom-end"
			voteDirection={ sentDirection ?? storedVote }
		/>
	);
};

export default InsightFeedback;
