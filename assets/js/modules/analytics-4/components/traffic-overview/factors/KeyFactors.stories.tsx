/**
 * KeyFactors stories.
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

/**
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { PLACEHOLDER_KEY_FACTORS_INSIGHT } from '@/js/modules/analytics-4/components/traffic-overview/__fixtures__';
import {
	KEY_FACTORS,
	provideTrafficFeedback,
} from '@/js/modules/analytics-4/components/traffic-overview/test-utils';
import { benchmarkingInsight } from '@/js/modules/analytics-4/datastore/__factories__/benchmarking';
import {
	BenchmarkingInsight,
	BenchmarkingKeyFactor,
} from '@/js/modules/analytics-4/utils/benchmarking/types';
import { Story } from '@/js/types/Story';
import { provideSiteInfo } from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import KeyFactors from './KeyFactors';

const REFERENCE_SITE_URL = 'https://example.com';

/**
 * Puts in the store the site info, whose admin URL a landing page's link is
 * built on, and lets the thumbs send a vote.
 *
 * @since 1.194.0
 *
 * @param {Object} registry The registry to set up.
 * @return {void}
 */
function setupRegistry( registry: WPDataRegistry ) {
	provideSiteInfo( registry );
	provideTrafficFeedback( registry );
}

/**
 * Cards whose names and values are longer than a card is wide.
 */
const LONG_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'CHANNEL',
		label: 'Organic Search',
		current: 1480,
		previous: 230,
		sharePct: 71.4,
		attributes: [
			{
				kind: 'SEARCH_KEYWORD',
				label: 'how long does homemade ice cream last in the freezer',
				current: 310,
				previous: 90,
				sharePct: 12.7,
			},
			{
				kind: 'LANDING_PAGE',
				label: '/the-complete-guide-to-making-ice-cream-at-home-without-a-machine/',
				current: 960,
				previous: 120,
				sharePct: 67.2,
			},
		],
	},
	{
		kind: 'CONTENT',
		label: 'The complete guide to making ice cream at home without a machine, from custard bases to sorbets',
		current: 250,
		previous: 0,
		sharePct: 82.6,
		attributes: [],
	},
	{
		kind: 'CHANNEL',
		label: 'Organic Social',
		current: 101,
		previous: 100,
		sharePct: 0.1,
		attributes: [],
	},
];

/**
 * The cards of a steady period: the channels with the most visits, each with
 * its share of the site's visits and its own small change.
 */
const STEADY_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'CHANNEL',
		label: 'Organic Search',
		current: 2140,
		previous: 2118,
		sharePct: 52.3,
		attributes: [
			{
				kind: 'LANDING_PAGE',
				label: '/how-long-does-homemade-ice-cream-last/',
				current: 312,
				previous: 290,
				sharePct: 9.6,
			},
		],
	},
	{
		kind: 'CHANNEL',
		label: 'Direct',
		current: 1095,
		previous: 1110,
		sharePct: 26.8,
		attributes: [],
	},
	{
		kind: 'CHANNEL',
		label: 'Referral',
		current: 512,
		previous: 506,
		sharePct: 12.5,
		attributes: [],
	},
];

/**
 * Cards whose shares need more than a share of their card's change: a
 * referring site that took its channel's card, a channel whose device moved
 * further than it because its other device moved the other way, and the paid
 * channels as one group.
 */
const SHARES_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'REFERRING_SITE',
		label: 'news.example',
		current: 220,
		previous: 0,
		sharePct: 73.3,
		shareBasis: 'PARENT_CHANNEL',
		parentChannel: { label: 'Referral', change: 300 },
		attributes: [],
	},
	{
		kind: 'CHANNEL',
		label: 'Direct',
		current: 3280,
		previous: 2000,
		sharePct: 64.5,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'DEVICE',
				label: 'desktop',
				current: 2643,
				previous: 1000,
				sharePct: 0,
				oversized: true,
			},
			{
				kind: 'DEVICE',
				label: 'mobile',
				current: 638,
				previous: 1000,
				sharePct: 0,
			},
		],
	},
	{
		kind: 'CHANNEL_GROUP',
		label: 'Paid traffic',
		current: 455,
		previous: 350,
		sharePct: 5.3,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'TRAFFIC_CHANNEL',
				label: 'Paid Search',
				current: 300,
				previous: 100,
				sharePct: 65.6,
			},
			{
				kind: 'TRAFFIC_CHANNEL',
				label: 'Paid Social',
				current: 100,
				previous: 200,
				sharePct: 32.8,
			},
		],
	},
];

/**
 * A card whose change was spread across many pages, beside a card with the
 * page that carried most of its change. On oi.ie, Organic Search rose across
 * 233 pages, none of them by more than 5 visits.
 */
const SPREAD_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'CHANNEL',
		label: 'Organic Search',
		current: 1420,
		previous: 1251,
		sharePct: 71.6,
		shareBasis: 'GROSS_CHANGE',
		spreadAcrossPages: true,
		attributes: [],
	},
	{
		kind: 'CHANNEL',
		label: 'Referral',
		current: 210,
		previous: 143,
		sharePct: 28.4,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'LANDING_PAGE',
				label: '/how-long-does-homemade-ice-cream-last/',
				current: 80,
				previous: 30,
				sharePct: 74.6,
			},
		],
	},
];

/**
 * A card without attributes beside a card with them. A referring site that
 * took its channel's card has no attributes to list, so its card has no "Top
 * changes", and only its rail sets it apart from the card beside it.
 */
const WITHOUT_TOP_CHANGES_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'CHANNEL',
		label: 'Direct',
		current: 1124,
		previous: 1000,
		sharePct: 100,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'LANDING_PAGE',
				label: '/how-long-does-homemade-ice-cream-last/',
				current: 172,
				previous: 30,
				sharePct: 0,
				oversized: true,
			},
		],
	},
	{
		kind: 'REFERRING_SITE',
		label: 'chatgpt.com',
		current: 25,
		previous: 40,
		sharePct: 71.4,
		shareBasis: 'PARENT_CHANNEL',
		parentChannel: { label: 'Referral', change: -21 },
		attributes: [],
	},
];

/**
 * A page that brought visits from several channels, which took the first card
 * with a row for each of them, beside the cards of those channels' other
 * pages. A landing page of the site's other pages is named by its title.
 */
const OTHER_PAGES_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'CONTENT',
		label: 'Ice cream is good for your health',
		url: '/ice-cream-is-good-for-your-health/',
		current: 420,
		previous: 20,
		sharePct: 57.1,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'TRAFFIC_CHANNEL',
				label: 'Direct',
				current: 260,
				previous: 10,
				sharePct: 62.5,
			},
			{
				kind: 'TRAFFIC_CHANNEL',
				label: 'Cross-network ads',
				current: 160,
				previous: 10,
				sharePct: 37.5,
			},
		],
	},
	{
		kind: 'CHANNEL',
		label: 'Direct',
		current: 1500,
		previous: 1380,
		sharePct: 17.1,
		shareBasis: 'GROSS_CHANGE',
		otherPages: true,
		attributes: [
			{
				kind: 'LANDING_PAGE',
				label: '/',
				current: 410,
				previous: 350,
				sharePct: 50,
			},
			{
				kind: 'LANDING_PAGE',
				label: '/sorbet-recipes/',
				title: 'Sorbet recipes for a hot summer',
				current: 130,
				previous: 100,
				sharePct: 25,
			},
		],
	},
	{
		kind: 'CHANNEL_GROUP',
		label: 'Paid traffic',
		current: 340,
		previous: 310,
		sharePct: 4.3,
		shareBasis: 'GROSS_CHANGE',
		otherPages: true,
		attributes: [
			{
				kind: 'TRAFFIC_CHANNEL',
				label: 'Paid Search',
				current: 210,
				previous: 130,
				sharePct: 61.5,
			},
			{
				kind: 'TRAFFIC_CHANNEL',
				label: 'Cross-network ads',
				current: 130,
				previous: 180,
				sharePct: 38.5,
			},
		],
	},
];

/**
 * Cards whose two rows are the two sides of a net, which show as one row: a
 * page whose drop the homepage partly offset under Referral, and a referring
 * site whose rise another one partly offset under Organic Social.
 */
const NET_PAIR_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'CHANNEL',
		label: 'Referral',
		current: 450,
		previous: 500,
		sharePct: 38.2,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'LANDING_PAGE',
				label: '/best-ice-cream-shops-guide/',
				title: 'The best ice cream shops in town',
				current: 40,
				previous: 102,
				sharePct: 0,
				oversized: true,
			},
			{
				kind: 'LANDING_PAGE',
				label: '/',
				current: 62,
				previous: 50,
				sharePct: 0,
			},
		],
	},
	{
		kind: 'CHANNEL',
		label: 'Organic Social',
		current: 239,
		previous: 200,
		sharePct: 29.8,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'REFERRING_SITE',
				label: 'facebook.com',
				current: 109,
				previous: 60,
				sharePct: 0,
				oversized: true,
			},
			{
				kind: 'REFERRING_SITE',
				label: 'instagram.com',
				current: 30,
				previous: 40,
				sharePct: 0,
			},
		],
	},
];

/**
 * Cards with a row larger than the card, which says that the card's other
 * parts of its kind moved the other way: the homepage under Direct, a
 * campaign under an Email card that fell, and a search keyword that rose
 * further than the site's search clicks under Organic Search.
 */
const OVERSIZED_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'CHANNEL',
		label: 'Direct',
		current: 1057,
		previous: 1000,
		sharePct: 41.2,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'LANDING_PAGE',
				label: '/',
				current: 561,
				previous: 500,
				sharePct: 0,
				oversized: true,
			},
		],
	},
	{
		kind: 'CHANNEL',
		label: 'Email',
		current: 220,
		previous: 400,
		sharePct: 100,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'CAMPAIGN',
				label: 'Spring sale',
				current: 50,
				previous: 260,
				sharePct: 0,
				oversized: true,
			},
		],
	},
	{
		kind: 'CHANNEL',
		label: 'Organic Search',
		current: 1480,
		previous: 1400,
		sharePct: 31.4,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'SEARCH_KEYWORD',
				label: 'homemade ice cream',
				current: 160,
				previous: 70,
				sharePct: 3.6,
				oversized: true,
			},
			{
				kind: 'LANDING_PAGE',
				label: '/homemade-ice-cream-without-a-machine/',
				title: 'Homemade ice cream without a machine',
				current: 100,
				previous: 60,
				sharePct: 50,
			},
		],
	},
];

/**
 * A search keyword of a site whose search clicks are unknown, which shows its
 * change in clicks alone, beside a landing page named by its title.
 */
const NO_SEARCH_CLICKS_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'CHANNEL',
		label: 'Organic Search',
		current: 1480,
		previous: 1230,
		sharePct: 71.4,
		shareBasis: 'GROSS_CHANGE',
		attributes: [
			{
				kind: 'SEARCH_KEYWORD',
				label: 'how long does homemade ice cream last',
				current: 310,
				previous: 90,
				sharePct: 0,
				noSearchClicks: true,
			},
			{
				kind: 'LANDING_PAGE',
				label: '/how-long-does-homemade-ice-cream-last/',
				title: 'How long does homemade ice cream last?',
				current: 160,
				previous: 60,
				sharePct: 40,
			},
		],
	},
];

interface KeyFactorsStoryProps {
	/** The key factor cards to show. */
	keyFactors: BenchmarkingKeyFactor[];
	/** Whether traffic was steady, when the cards show their shares of the site's visits. */
	steady?: boolean;
	/** The number of days in the selected date range. */
	daysInSelectedRange?: number;
	/** Whether the key factors have arrived. */
	loaded?: boolean;
	/** The generated summary of the cards. */
	insight?: string;
	/** The insight the summary comes from, whose thumbs the summary shows. */
	feedbackInsight?: BenchmarkingInsight;
	/** Whether to pause the placeholders' pulse animation for the visual check. */
	pauseAnimation?: boolean;
}

function Template( {
	keyFactors,
	steady,
	daysInSelectedRange = 28,
	loaded,
	insight,
	feedbackInsight,
	pauseAnimation = false,
}: KeyFactorsStoryProps ) {
	// The section's styles are scoped to the widget and the panel, so the
	// story renders inside both. The placeholders' color comes from their
	// pulse animation, which the VRT build only keeps when paused.
	return (
		<WithRegistrySetup func={ setupRegistry }>
			<div
				className={ classnames(
					'googlesitekit-widget--analyticsTrafficOverview',
					{ 'googlesitekit-vrt-animation-paused': pauseAnimation }
				) }
			>
				<div className="googlesitekit-traffic-overview__panel googlesitekit-traffic-overview__panel--typical-traffic">
					<KeyFactors
						keyFactors={ keyFactors }
						steady={ steady }
						loaded={ loaded }
						insight={ insight }
						feedbackInsight={ feedbackInsight }
						daysInSelectedRange={ daysInSelectedRange }
						referenceSiteURL={ REFERENCE_SITE_URL }
					/>
				</div>
			</div>
		</WithRegistrySetup>
	);
}

export const Default = Template.bind( {} ) as Story< KeyFactorsStoryProps >;
Default.storyName = 'Default';
Default.args = {
	keyFactors: KEY_FACTORS,
	insight: PLACEHOLDER_KEY_FACTORS_INSIGHT,
};
Default.scenario = {};

// `WithoutInsight` runs no visual check, because it only leaves out the
// notice of `Default`.
export const WithoutInsight = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
WithoutInsight.storyName = 'Without Insight';
WithoutInsight.args = {
	keyFactors: KEY_FACTORS,
};

// `NoNotableChange` has no insight: a summary would take the place of the
// notice the story shows.
export const NoNotableChange = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
NoNotableChange.storyName = 'No Notable Change';
NoNotableChange.args = {
	keyFactors: [],
};
NoNotableChange.scenario = {};

// On a steady period, the notice sits above the summary and the channels
// that hold the site's traffic up, each with its share of the site's visits.
export const SteadyTraffic = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
SteadyTraffic.storyName = 'Steady Traffic';
SteadyTraffic.args = {
	keyFactors: STEADY_KEY_FACTORS,
	steady: true,
	insight: PLACEHOLDER_KEY_FACTORS_INSIGHT,
};
SteadyTraffic.scenario = {};

export const LongLabels = Template.bind( {} ) as Story< KeyFactorsStoryProps >;
LongLabels.storyName = 'Long Labels';
LongLabels.args = {
	keyFactors: LONG_KEY_FACTORS,
};
LongLabels.scenario = {};

// A card that took its channel's place names the channel under its title, the
// two sides of a net show as one row, whose line names the side that moved
// the other way, and the paid channels' rows are shares of their movement.
export const Shares = Template.bind( {} ) as Story< KeyFactorsStoryProps >;
Shares.storyName = 'Shares';
Shares.args = {
	keyFactors: SHARES_KEY_FACTORS,
};
Shares.scenario = {};

// A card whose change was spread across many pages says so in place of its
// attributes.
export const SpreadAcrossPages = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
SpreadAcrossPages.storyName = 'Spread Across Pages';
SpreadAcrossPages.args = {
	keyFactors: SPREAD_KEY_FACTORS,
};
SpreadAcrossPages.scenario = {};

// A card without attributes leaves out "Top changes", and keeps the rail that
// sets it apart from the card beside it.
export const WithoutTopChanges = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
WithoutTopChanges.storyName = 'Without Top Changes';
WithoutTopChanges.args = {
	keyFactors: WITHOUT_TOP_CHANGES_KEY_FACTORS,
};
WithoutTopChanges.scenario = {};

// A page that brought visits from several channels lists the channels, and
// the channels' cards are for their other pages.
export const OtherPages = Template.bind( {} ) as Story< KeyFactorsStoryProps >;
OtherPages.storyName = 'Other Pages';
OtherPages.args = {
	keyFactors: OTHER_PAGES_KEY_FACTORS,
};
OtherPages.scenario = {};

// The two sides of a net show as one row, whose line names the side that
// moved the other way.
export const NetPairs = Template.bind( {} ) as Story< KeyFactorsStoryProps >;
NetPairs.storyName = 'Net Pairs';
NetPairs.args = {
	keyFactors: NET_PAIR_KEY_FACTORS,
};
NetPairs.scenario = {};

// A row larger than its card says that the card's other parts of its kind
// moved the other way.
export const OversizedRows = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
OversizedRows.storyName = 'Oversized Rows';
OversizedRows.args = {
	keyFactors: OVERSIZED_KEY_FACTORS,
};
OversizedRows.scenario = {};

// A search keyword of a site whose search clicks are unknown shows its change
// alone, and a landing page shows its title.
export const WithoutSearchClicks = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
WithoutSearchClicks.storyName = 'Without Search Clicks';
WithoutSearchClicks.args = {
	keyFactors: NO_SEARCH_CLICKS_KEY_FACTORS,
};
WithoutSearchClicks.scenario = {};

// The pointer over the first card shows its thumbs, which are hidden while
// it is elsewhere.
export const ThumbsOnHover = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
ThumbsOnHover.storyName = 'Thumbs On Hover';
ThumbsOnHover.args = {
	keyFactors: KEY_FACTORS,
};
ThumbsOnHover.scenario = {
	hoverSelector: '.googlesitekit-traffic-overview__key-factor',
};

export const ThumbsDownMenu = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
ThumbsDownMenu.storyName = 'Thumbs Down Menu';
ThumbsDownMenu.args = {
	keyFactors: KEY_FACTORS,
};
ThumbsDownMenu.parameters = {
	// Leaves room under the first card for the "What seems off?" menu.
	padding: '24px 24px 280px',
};
ThumbsDownMenu.scenario = {
	clickSelector:
		'.googlesitekit-traffic-overview__key-factor .googlesitekit-thumbs-feedback__button--down',
};

// The pointer over the summary shows its thumbs, which are hidden while it is
// elsewhere.
export const InsightThumbsOnHover = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
InsightThumbsOnHover.storyName = 'Insight Thumbs On Hover';
InsightThumbsOnHover.args = {
	keyFactors: KEY_FACTORS,
	insight: PLACEHOLDER_KEY_FACTORS_INSIGHT,
	feedbackInsight: benchmarkingInsight,
};
InsightThumbsOnHover.scenario = {
	hoverSelector: '.googlesitekit-traffic-overview__key-factors-insight',
};

export const InsightThumbsDownMenu = Template.bind(
	{}
) as Story< KeyFactorsStoryProps >;
InsightThumbsDownMenu.storyName = 'Insight Thumbs Down Menu';
InsightThumbsDownMenu.args = {
	keyFactors: KEY_FACTORS,
	insight: PLACEHOLDER_KEY_FACTORS_INSIGHT,
	feedbackInsight: benchmarkingInsight,
};
InsightThumbsDownMenu.parameters = {
	// Leaves room above the summary for the "What seems off?" menu.
	padding: '320px 24px 24px',
};
InsightThumbsDownMenu.scenario = {
	clickSelector:
		'.googlesitekit-traffic-overview__key-factors-insight .googlesitekit-thumbs-feedback__button--down',
};

export const Loading = Template.bind( {} ) as Story< KeyFactorsStoryProps >;
Loading.storyName = 'Loading';
Loading.args = {
	keyFactors: [],
	loaded: false,
	pauseAnimation: true,
};
Loading.scenario = {};

export default {
	title: 'Modules/Analytics4/Components/Traffic Overview/KeyFactors',
	component: KeyFactors,
};
