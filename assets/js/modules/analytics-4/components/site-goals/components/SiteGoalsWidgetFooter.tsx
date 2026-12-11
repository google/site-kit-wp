/**
 * Site Goals widget footer.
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
import { useEffect, useRef, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import SiteGoalsWidgetFeedback from '@/js/modules/analytics-4/components/site-goals/widgets/SiteGoalsWidgetFeedback';
import InsightDisclosure from './InsightDisclosure';

interface SiteGoalsWidgetFooterProps {
	/** The goal type of the widget: `lead` or `ecommerce`. */
	goalType: GoalType;
	/** The open tab, an empty string for a widget without tabs, or `undefined` while it is not known yet. */
	tabID: string | undefined;
	/** Whether the `siteGoalsInsights` feature flag is enabled, so the AI disclosure line can show next to the feedback prompt. */
	isInsightEnabled: boolean;
}

const SiteGoalsWidgetFooter: FC< SiteGoalsWidgetFooterProps > = ( {
	goalType,
	tabID,
	isInsightEnabled,
} ) => {
	const footerRef = useRef< HTMLDivElement >( null );
	const [ isPromptWrapped, setIsPromptWrapped ] = useState( false );

	// The footer's size changes when the prompt wraps below the AI disclosure
	// line or moves back next to it, on a resize or when an insight loads, so
	// watching it keeps the menu's placement in step with the prompt.
	useEffect( () => {
		const footer = footerRef.current;

		// With the `siteGoalsInsights` feature flag off, there is no footer
		// element, and `observe()` throws for a missing element.
		if ( ! footer ) {
			return () => {};
		}

		const observer = new ResizeObserver( () => {
			// The prompt is the footer's last child. While there is no AI
			// disclosure line (the insight is loading or there is none), it is
			// the only child, so there is nothing for it to wrap below. With
			// both, the items are centered on a shared line, so only a prompt
			// that starts below the disclosure line's bottom has wrapped,
			// however tall that line is.
			const items = Array.from( footer.children, ( child ) =>
				child.getBoundingClientRect()
			);

			setIsPromptWrapped(
				items.length > 1 &&
					items[ items.length - 1 ].top >= items[ 0 ].bottom
			);
		} );
		observer.observe( footer );

		return () => observer.disconnect();
	}, [ isInsightEnabled ] );

	const feedbackPrompt = (
		<SiteGoalsWidgetFeedback
			goalType={ goalType }
			// A prompt that wraps below the AI disclosure line sits at the
			// start of the footer, so its menu opens from there rather than
			// from the end of the thumbs, past the start of the card.
			feedbackMenuPlacement={ isPromptWrapped ? 'top-start' : undefined }
		/>
	);

	if ( ! isInsightEnabled ) {
		return feedbackPrompt;
	}

	return (
		<div
			className="googlesitekit-site-goals-widget__footer"
			ref={ footerRef }
		>
			<InsightDisclosure goalType={ goalType } tabID={ tabID } />
			{ feedbackPrompt }
		</div>
	);
};

export default SiteGoalsWidgetFooter;
