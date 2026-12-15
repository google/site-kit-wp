/**
 * TrafficInsightFeedback component.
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
import { useCallback, useState } from '@wordpress/element';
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
import ThumbsFeedback, {
	ThumbsFeedbackProps,
} from '@/js/components/feedback/ThumbsFeedback';
import useViewContext from '@/js/hooks/useViewContext';
import useViewOnly from '@/js/hooks/useViewOnly';
import { TRAFFIC_INSIGHT_DOWNVOTE_REASONS } from '@/js/modules/analytics-4/components/traffic-overview/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import {
	BenchmarkingInsight,
	BenchmarkingInsightPart,
} from '@/js/modules/analytics-4/utils/benchmarking/types';
import { trackEvent } from '@/js/util';

// The "What seems off?" reasons offered after a thumbs down on each part of
// the insight. A thumbs up asks for no reason.
const FEEDBACK_OPTIONS_BY_PART: Record<
	BenchmarkingInsightPart,
	NonNullable< ThumbsFeedbackProps[ 'feedbackOptions' ] >
> = {
	analysis: {
		[ VOTE_DIRECTION_DOWN ]: [
			{
				id: `traffic-insight-feedback-${ TRAFFIC_INSIGHT_DOWNVOTE_REASONS.INACCURATE_DATA }`,
				label: __(
					'My traffic didn’t change like this',
					'google-site-kit'
				),
				value: TRAFFIC_INSIGHT_DOWNVOTE_REASONS.INACCURATE_DATA,
			},
			{
				id: `traffic-insight-feedback-${ TRAFFIC_INSIGHT_DOWNVOTE_REASONS.HARD_TO_UNDERSTAND }`,
				label: __( 'Hard to understand', 'google-site-kit' ),
				value: TRAFFIC_INSIGHT_DOWNVOTE_REASONS.HARD_TO_UNDERSTAND,
			},
			{
				id: `traffic-insight-feedback-${ TRAFFIC_INSIGHT_DOWNVOTE_REASONS.TOO_OBVIOUS }`,
				label: __( 'Too obvious to be useful', 'google-site-kit' ),
				value: TRAFFIC_INSIGHT_DOWNVOTE_REASONS.TOO_OBVIOUS,
			},
		],
	},
	driver: {
		[ VOTE_DIRECTION_DOWN ]: [
			{
				id: `traffic-insight-feedback-${ TRAFFIC_INSIGHT_DOWNVOTE_REASONS.MISSING_DRIVER }`,
				label: __(
					'Leaves out an important traffic source or page',
					'google-site-kit'
				),
				value: TRAFFIC_INSIGHT_DOWNVOTE_REASONS.MISSING_DRIVER,
			},
			{
				id: `traffic-insight-feedback-${ TRAFFIC_INSIGHT_DOWNVOTE_REASONS.TOO_OBVIOUS }`,
				label: __( 'Too obvious to be useful', 'google-site-kit' ),
				value: TRAFFIC_INSIGHT_DOWNVOTE_REASONS.TOO_OBVIOUS,
			},
			{
				id: `traffic-insight-feedback-${ TRAFFIC_INSIGHT_DOWNVOTE_REASONS.HARD_TO_UNDERSTAND }`,
				label: __( 'Too hard to understand', 'google-site-kit' ),
				value: TRAFFIC_INSIGHT_DOWNVOTE_REASONS.HARD_TO_UNDERSTAND,
			},
		],
	},
};

export interface TrafficInsightFeedbackProps {
	/** The insight the vote is about. */
	insight: BenchmarkingInsight;
	/** The part of the insight the thumbs are on. */
	part: BenchmarkingInsightPart;
}

const TrafficInsightFeedback: FC< TrafficInsightFeedbackProps > = ( {
	insight,
	part,
} ) => {
	const viewContext = useViewContext();
	const isViewOnly = useViewOnly();
	const { interactionID, scenario } = insight;

	const vote = useSelect(
		( select: Select ) =>
			interactionID
				? select( MODULES_ANALYTICS_4 ).getBenchmarkingInsightVote(
						interactionID,
						part
				  )
				: null,
		[ interactionID, part ]
	);

	// The generation the user is voting on with these thumbs, from the
	// vote until the thank-you message closes. The thumbs show for it while
	// the user picks a reason and reads the message.
	const [ votingInteractionID, setVotingInteractionID ] = useState<
		string | null
	>( null );

	const { voteOnBenchmarkingInsight } = useDispatch( MODULES_ANALYTICS_4 );

	// `Menu` builds its MDC menu again whenever its `onSelected` callback
	// changes, which opens the menu again and moves the focus to its list,
	// so this callback stays the same across renders.
	const handleSelectFeedback = useCallback(
		( value: string | undefined, direction: VoteDirection | null ) => {
			if ( ! value || ! direction ) {
				return;
			}

			// The Site Kit service accepts only its own code for the reason,
			// which is the option's value in capitals, such as `TOO_OBVIOUS`
			// for `too_obvious`. The store sends one reason for each vote it
			// sends, so picking a reason again sends nothing.
			voteOnBenchmarkingInsight(
				insight,
				part,
				direction,
				value.toUpperCase()
			);
		},
		[ insight, part, voteOnBenchmarkingInsight ]
	);

	// The `benchmarking-insight-feedback` datapoint sends the vote with the
	// user's own Google account, so it refuses a user of the view-only
	// dashboard, who hasn't connected one. The service links a vote to the
	// generation that wrote the text by the insight's `interactionID` and
	// `scenario`, and refuses a vote without them. The thumbs wait for the
	// dismissed items, which keep the user's vote, so they never show no
	// vote first and the kept one a moment later. Once the user votes, the
	// thumbs stay for the reason menu and the thank-you message, and hide
	// when the message closes. A vote kept from an earlier load hides them
	// until it expires, two days later, and the user can vote again.
	if (
		isViewOnly ||
		! interactionID ||
		! scenario ||
		vote === undefined ||
		( vote !== null && votingInteractionID !== interactionID )
	) {
		return null;
	}

	function handleVote( direction: VoteDirection ) {
		// `ThumbsFeedback` tracks no event of its own, so the vote is tracked
		// here, with the part of the insight it is on as the label.
		trackEvent(
			`${ viewContext }_traffic-insights-survey`,
			direction === VOTE_DIRECTION_UP ? 'vote_up' : 'vote_down',
			part
		);

		setVotingInteractionID( interactionID );

		// The store sends a vote only when its direction differs from the
		// current one, so the same thumb again sends nothing to the Site Kit
		// service, and the other thumb changes the vote.
		voteOnBenchmarkingInsight( insight, part, direction );
	}

	function handleFeedbackMessageClose() {
		setVotingInteractionID( null );
	}

	return (
		<div className="googlesitekit-traffic-overview__insight-notice-feedback">
			<ThumbsFeedback
				// The panel keeps the insight of each date range it has shown,
				// so going back to a range shows its text again without the
				// placeholder in between. Each generation gets its own thumbs,
				// so a vote never shows on text the user didn't vote on.
				key={ interactionID }
				// The thumbs get no feedback namespace or group: a vote and its
				// reason go only to the `benchmarking-insight-feedback`
				// datapoint, and nothing is sent to the general feedback
				// endpoint.
				feedbackOptions={ FEEDBACK_OPTIONS_BY_PART[ part ] }
				feedbackMenuHeading={ __(
					'What seems off?',
					'google-site-kit'
				) }
				feedbackMenuNotice={ __(
					'Your feedback, the generated insight, and associated site metrics will be sent to Google and retained for up to 60 days to help improve Site Kit features.',
					'google-site-kit'
				) }
				// The design opens the menu above the thumbs. The analysis
				// notice sits too close to the top of the widget, which cuts
				// off what reaches past its edges, so its menu opens below the
				// thumbs instead. The driver notice has the chart above it,
				// which leaves room for the menu.
				feedbackMenuPlacement={
					part === 'driver' ? 'top-end' : 'bottom-end'
				}
				popperPlacement="bottom-end"
				onSelectFeedback={ handleSelectFeedback }
				onVote={ handleVote }
				onFeedbackMessageClose={ handleFeedbackMessageClose }
				voteDirection={ vote }
			/>
		</div>
	);
};

export default TrafficInsightFeedback;
