/**
 * Traffic insight notice, which shows one part of the generated traffic insight.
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
import { FC } from 'react';

/**
 * Internal dependencies
 */
import PreviewBlock from '@/js/components/PreviewBlock';
import { SIZE_MEDIUM } from '@/js/components/Typography/constants';
import P from '@/js/components/Typography/P';
import { AIIcon, AIText } from '@/js/modules/analytics-4/components/ai-insight';
import TrafficInsightFeedback from '@/js/modules/analytics-4/components/traffic-overview/components/TrafficInsightFeedback';
import {
	BenchmarkingInsight,
	BenchmarkingInsightPart,
} from '@/js/modules/analytics-4/utils/benchmarking/types';

export interface TrafficInsightNoticeProps {
	/** The part of the insight the notice shows, which its thumbs vote on. */
	part: BenchmarkingInsightPart;
	/** The part's generated text, where `**` pairs mark the names it highlights. */
	text?: string | null;
	/** Whether the text is still on its way, which shows the notice's placeholder. */
	loading?: boolean;
	/** The insight the text comes from, whose thumbs the notice shows after the text. Without it, the notice shows no thumbs. */
	feedbackInsight?: BenchmarkingInsight | null;
	/** A class for the notice's place in the panel, such as the space under the notice above the key factor cards. */
	className?: string;
}

const TrafficInsightNotice: FC< TrafficInsightNoticeProps > = ( {
	part,
	text,
	loading = false,
	feedbackInsight,
	className,
} ) => {
	const noticeClassName = classnames(
		'googlesitekit-traffic-overview__insight-notice',
		className
	);

	// The insight arrives seconds after the rest of the panel, so the message
	// is a polite live region from the placeholder on, and a screen reader
	// reads the insight out once it replaces the placeholder. The placeholder
	// sits in the same place as the message, so React keeps the same element
	// for it. The thumbs and their thank-you message sit outside the live
	// region, so the screen reader doesn't read them out with the insight.
	if ( loading ) {
		return (
			<div className={ noticeClassName }>
				<div>
					<div aria-live="polite">
						<PreviewBlock width="100%" height="72px" />
					</div>
				</div>
			</div>
		);
	}

	if ( ! text ) {
		return null;
	}

	return (
		// The notice shares its look, and so its classes, with the widget's
		// other insight notices.
		<div className={ noticeClassName }>
			<div className="googlesitekit-traffic-overview__insight-notice-content">
				<div
					className="googlesitekit-traffic-overview__insight-notice-message"
					aria-live="polite"
				>
					<span className="googlesitekit-traffic-overview__insight-notice-icon">
						<AIIcon />
					</span>
					<P
						className="googlesitekit-traffic-overview__insight-notice-text"
						size={ SIZE_MEDIUM }
					>
						<AIText text={ text } />
					</P>
				</div>
				{ feedbackInsight && (
					<TrafficInsightFeedback
						insight={ feedbackInsight }
						part={ part }
					/>
				) }
			</div>
		</div>
	);
};

export default TrafficInsightNotice;
