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
import { useCallback } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { useDispatch } from 'googlesitekit-data';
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
import {
	TRAFFIC_INSIGHT_DOWNVOTE_REASONS,
	TRAFFIC_INSIGHT_FEEDBACK_GROUPS_BY_PART,
	TYPICAL_TRAFFIC_FEEDBACK_NAMESPACE,
} from '@/js/modules/analytics-4/components/traffic-overview/constants';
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

	const { submitBenchmarkingInsightFeedback } =
		useDispatch( MODULES_ANALYTICS_4 );

	// `Menu` builds its MDC menu again whenever its `onSelected` callback
	// changes, which opens the menu again and moves the focus to its list,
	// so this callback stays the same across renders.
	const handleSelectFeedback = useCallback(
		( value: string | undefined ) => {
			if ( ! value ) {
				return;
			}

			submitBenchmarkingInsightFeedback( {
				interactionID,
				scenario,
				part,
				sentiment: 'NEGATIVE',
				// `ThumbsFeedback` sends the option's value, such as
				// `too_obvious`, to the general feedback endpoint, and the Site
				// Kit service accepts only its own code for the reason, which
				// is the same value in capitals, such as `TOO_OBVIOUS`.
				reasons: [ value.toUpperCase() ],
			} );
		},
		[ interactionID, part, scenario, submitBenchmarkingInsightFeedback ]
	);

	// The `benchmarking-insight-feedback` datapoint sends the vote with the
	// user's own Google account, so it refuses a user of the view-only
	// dashboard, who hasn't connected one. The service links a vote to the
	// generation that wrote the text by the insight's `interactionID` and
	// `scenario`, and refuses a vote without them.
	if ( isViewOnly || ! interactionID || ! scenario ) {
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

		submitBenchmarkingInsightFeedback( {
			interactionID,
			scenario,
			part,
			sentiment:
				direction === VOTE_DIRECTION_UP ? 'POSITIVE' : 'NEGATIVE',
		} );
	}

	return (
		<div className="googlesitekit-traffic-overview__insight-notice-feedback">
			<ThumbsFeedback
				// The panel keeps the insight of each date range it has shown,
				// so going back to a range shows its text again without the
				// placeholder in between. Each generation gets its own thumbs,
				// so a vote never shows on text the user didn't vote on.
				key={ interactionID }
				feedbackNamespace={ TYPICAL_TRAFFIC_FEEDBACK_NAMESPACE }
				feedbackGroup={
					TRAFFIC_INSIGHT_FEEDBACK_GROUPS_BY_PART[ part ]
				}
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
			/>
		</div>
	);
};

export default TrafficInsightFeedback;
