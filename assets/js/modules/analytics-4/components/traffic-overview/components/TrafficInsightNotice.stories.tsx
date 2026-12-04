/**
 * Traffic insight notice stories.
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
 * Internal dependencies
 */
import { PLACEHOLDER_TRAFFIC_INSIGHT } from '@/js/modules/analytics-4/components/traffic-overview/__fixtures__';
import { provideTrafficFeedback } from '@/js/modules/analytics-4/components/traffic-overview/test-utils';
import { benchmarkingInsight } from '@/js/modules/analytics-4/datastore/__factories__/benchmarking';
import { Story } from '@/js/types/Story';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import TrafficInsightNotice, {
	TrafficInsightNoticeProps,
} from './TrafficInsightNotice';

function Template( { text, feedbackInsight }: TrafficInsightNoticeProps ) {
	// The notice's styles are scoped to the widget and the panel, so the story
	// renders inside both.
	return (
		<WithRegistrySetup func={ provideTrafficFeedback }>
			<div className="googlesitekit-widget--analyticsTrafficOverview">
				<div className="googlesitekit-traffic-overview__panel googlesitekit-traffic-overview__panel--typical-traffic">
					<TrafficInsightNotice
						part="analysis"
						text={ text }
						feedbackInsight={ feedbackInsight }
					/>
				</div>
			</div>
		</WithRegistrySetup>
	);
}

/**
 * This story runs no visual check, because the `TrafficOverviewWidget` Typical
 * Traffic With Insights scenario already captures the notice above the visitor
 * figures.
 */
export const Default = Template.bind(
	{}
) as Story< TrafficInsightNoticeProps >;
Default.storyName = 'Default';
Default.args = {
	text: PLACEHOLDER_TRAFFIC_INSIGHT,
};

// The pointer over the notice shows its thumbs, which are hidden while it is
// elsewhere.
export const ThumbsOnHover = Template.bind(
	{}
) as Story< TrafficInsightNoticeProps >;
ThumbsOnHover.storyName = 'Thumbs On Hover';
ThumbsOnHover.args = {
	text: PLACEHOLDER_TRAFFIC_INSIGHT,
	feedbackInsight: benchmarkingInsight,
};
ThumbsOnHover.scenario = {
	hoverSelector: '.googlesitekit-traffic-overview__insight-notice',
};

export const ThumbsDownMenu = Template.bind(
	{}
) as Story< TrafficInsightNoticeProps >;
ThumbsDownMenu.storyName = 'Thumbs Down Menu';
ThumbsDownMenu.args = {
	text: PLACEHOLDER_TRAFFIC_INSIGHT,
	feedbackInsight: benchmarkingInsight,
};
ThumbsDownMenu.parameters = {
	// Leaves room under the notice for the "What seems off?" menu.
	padding: '24px 24px 320px',
};
ThumbsDownMenu.scenario = {
	clickSelector:
		'.googlesitekit-traffic-overview__insight-notice .googlesitekit-thumbs-feedback__button--down',
};

export default {
	title: 'Modules/Analytics4/Components/Traffic Overview/TrafficInsightNotice',
	component: TrafficInsightNotice,
};
