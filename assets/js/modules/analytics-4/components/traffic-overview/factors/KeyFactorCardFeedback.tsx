/**
 * KeyFactorCardFeedback component.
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
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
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
	KEY_FACTOR_CARD_DOWNVOTE_REASONS,
	KEY_FACTOR_CARD_FEEDBACK_GROUPS_BY_KIND,
	TYPICAL_TRAFFIC_FEEDBACK_NAMESPACE,
} from '@/js/modules/analytics-4/components/traffic-overview/constants';
import { useTypicalTrafficDateRange } from '@/js/modules/analytics-4/components/traffic-overview/hooks/useTypicalTrafficDateRange';
import { BenchmarkingKeyFactorKind } from '@/js/modules/analytics-4/utils/benchmarking/types';
import { trackEvent } from '@/js/util';

// The "What seems off?" reasons offered after a thumbs down. A thumbs up asks
// for no reason.
const FEEDBACK_OPTIONS: NonNullable<
	ThumbsFeedbackProps[ 'feedbackOptions' ]
> = {
	[ VOTE_DIRECTION_DOWN ]: [
		{
			id: `key-factor-card-feedback-${ KEY_FACTOR_CARD_DOWNVOTE_REASONS.NOT_A_DRIVER }`,
			label: __(
				'This didn’t really drive my recent traffic change',
				'google-site-kit'
			),
			value: KEY_FACTOR_CARD_DOWNVOTE_REASONS.NOT_A_DRIVER,
		},
		{
			id: `key-factor-card-feedback-${ KEY_FACTOR_CARD_DOWNVOTE_REASONS.MISSING_PAGE_OR_SOURCE }`,
			label: __(
				'An important page or traffic source is missing',
				'google-site-kit'
			),
			value: KEY_FACTOR_CARD_DOWNVOTE_REASONS.MISSING_PAGE_OR_SOURCE,
		},
		{
			id: `key-factor-card-feedback-${ KEY_FACTOR_CARD_DOWNVOTE_REASONS.CONFUSING_NUMBERS }`,
			label: __(
				'The numbers or percentages are confusing',
				'google-site-kit'
			),
			value: KEY_FACTOR_CARD_DOWNVOTE_REASONS.CONFUSING_NUMBERS,
		},
	],
};

export interface KeyFactorCardFeedbackProps {
	/** The kind of the card's driver, such as `CHANNEL`. */
	kind: BenchmarkingKeyFactorKind;
}

const KeyFactorCardFeedback: FC< KeyFactorCardFeedbackProps > = ( {
	kind,
} ) => {
	const viewContext = useViewContext();
	const isViewOnly = useViewOnly();
	const { startDate, endDate } = useTypicalTrafficDateRange();
	const dateRangeKey = `${ startDate }:${ endDate }`;

	// The date range whose card the user gave feedback on. The thumbs stay
	// for the reason menu and the thank-you message, and hide when the
	// message closes. Another date range shows another driver in the card,
	// so the thumbs show again for it.
	const [ votedDateRangeKey, setVotedDateRangeKey ] = useState<
		string | null
	>( null );

	// The feedback endpoint takes votes only from users who connected Site
	// Kit, so a vote on the view-only dashboard would never reach the Site
	// Kit service.
	if ( isViewOnly || votedDateRangeKey === dateRangeKey ) {
		return null;
	}

	function handleVote( direction: VoteDirection ) {
		trackEvent(
			`${ viewContext }_typical-traffic-survey`,
			direction === VOTE_DIRECTION_UP ? 'vote_up' : 'vote_down',
			kind
		);
	}

	function handleFeedbackMessageClose() {
		setVotedDateRangeKey( dateRangeKey );
	}

	return (
		<div className="googlesitekit-traffic-overview__key-factor-feedback">
			<ThumbsFeedback
				// Another date range shows other cards in the same places, so
				// the thumbs start over, and a vote never shows on the card
				// that takes the voted card's place.
				key={ dateRangeKey }
				feedbackNamespace={ TYPICAL_TRAFFIC_FEEDBACK_NAMESPACE }
				feedbackGroup={
					KEY_FACTOR_CARD_FEEDBACK_GROUPS_BY_KIND[ kind ]
				}
				feedbackOptions={ FEEDBACK_OPTIONS }
				feedbackMenuHeading={ __(
					'What seems off?',
					'google-site-kit'
				) }
				feedbackMenuPlacement="auto-end"
				popperPlacement="bottom-end"
				onVote={ handleVote }
				onFeedbackMessageClose={ handleFeedbackMessageClose }
			/>
		</div>
	);
};

export default KeyFactorCardFeedback;
