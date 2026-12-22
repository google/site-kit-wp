/**
 * Site Goals insight notice stories.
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
import fetchMock from 'fetch-mock';
import { ComponentType } from 'react';

/**
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { GoalType } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/types';
import { conversionInsightsFeedbackEndpoint } from '@/js/modules/analytics-4/components/site-goals/test-utils';
import { conversionInsight } from '@/js/modules/analytics-4/datastore/__fixtures__';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { Story } from '@/js/types/Story';
import { dismissItemEndpoint } from '@tests/js/mock-dismiss-item-endpoints';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import { provideUserCapabilities } from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import InsightNotice from './InsightNotice';

interface InsightNoticeStoryProps {
	/** The goal type of the widget the notice is in. */
	goalType: GoalType;
	/** Sets the registry state before the story renders. */
	setupRegistry: ( registry: WPDataRegistry ) => void;
}

function Template( { goalType, setupRegistry }: InsightNoticeStoryProps ) {
	return (
		<WithRegistrySetup
			func={ ( registry: WPDataRegistry ) => {
				// The thumbs show once the user's stored votes have loaded.
				registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
				setupRegistry( registry );
			} }
		>
			<InsightNotice goalType={ goalType } tabID="" />
		</WithRegistrySetup>
	);
}

/**
 * Puts the user's capabilities in the store, and the answers to the thumbs'
 * requests in the fetch mock.
 *
 * @since 1.194.0
 *
 * @param {Object} registry The registry to put the capabilities in.
 * @return {void}
 */
function provideVoteResponses( registry: WPDataRegistry ) {
	provideUserCapabilities( registry );
	fetchMock.post(
		conversionInsightsFeedbackEndpoint,
		{ body: { success: true } },
		{ overwriteRoutes: true }
	);
	fetchMock.post(
		feedbackEndpoint,
		{ body: { success: true } },
		{ overwriteRoutes: true }
	);
	fetchMock.post(
		dismissItemEndpoint,
		( _url, { body } ) => ( {
			body: [ JSON.parse( body as string ).data.slug ],
		} ),
		{ overwriteRoutes: true }
	);
}

// Every story sets the reference date to 2026-11-25, so its insight covers
// the 28 days that end on 2026-11-24.
export const LeadGeneration = Template.bind(
	{}
) as Story< InsightNoticeStoryProps >;
LeadGeneration.storyName = 'Lead generation';
LeadGeneration.args = {
	goalType: GOAL_TYPES.LEAD,
	setupRegistry: ( registry: WPDataRegistry ) => {
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-11-25' );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				text: 'Leads are up **60%** over the past 28 days.',
			},
			{ goalType: GOAL_TYPES.LEAD, tabID: '', endDate: '2026-11-24' }
		);
	},
};
LeadGeneration.scenario = {};

// This story runs no visual check, because only its text is different from
// `LeadGeneration`.
export const OnlineStore = Template.bind(
	{}
) as Story< InsightNoticeStoryProps >;
OnlineStore.storyName = 'Online store';
OnlineStore.args = {
	goalType: GOAL_TYPES.ECOMMERCE,
	setupRegistry: ( registry: WPDataRegistry ) => {
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-11-25' );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				text: 'Purchases are down **18%** over the past 28 days.',
				actionableRecommendation:
					'Fewer visits from organic search led to fewer purchases, while the conversion rate stayed about the same.',
			},
			{
				goalType: GOAL_TYPES.ECOMMERCE,
				tabID: '',
				endDate: '2026-11-24',
			}
		);
	},
};

export const LongText = Template.bind( {} ) as Story< InsightNoticeStoryProps >;
LongText.storyName = 'Long text';
LongText.args = {
	goalType: GOAL_TYPES.LEAD,
	setupRegistry: ( registry: WPDataRegistry ) => {
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-11-25' );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
			{
				...conversionInsight,
				text: 'Leads are up **60%** over the past 28 days, the highest number of form completions the site has had in a 28-day period since the forms were added.',
				actionableRecommendation:
					'Both an increase in overall site traffic, mostly from organic search and referrals, and a higher conversion rate on the pages that hold the forms contributed to this growth, while engagement stayed about the same.',
			},
			{ goalType: GOAL_TYPES.LEAD, tabID: '', endDate: '2026-11-24' }
		);
	},
};
LongText.scenario = {};

export const Loading = Template.bind( {} ) as Story< InsightNoticeStoryProps >;
Loading.storyName = 'Loading';
Loading.args = {
	goalType: GOAL_TYPES.LEAD,
	setupRegistry: ( registry: WPDataRegistry ) => {
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-11-25' );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.startResolution( 'getConversionInsight', [
				GOAL_TYPES.LEAD,
				'',
				'2026-11-24',
			] );
	},
};
Loading.decorators = [
	( StoryComponent: ComponentType ) => (
		// The placeholder's color comes from its pulse animation, which the
		// VRT build only keeps when paused.
		<div className="googlesitekit-vrt-animation-paused">
			<StoryComponent />
		</div>
	),
];
Loading.scenario = {};

export const ThumbsUpMenu = Template.bind(
	{}
) as Story< InsightNoticeStoryProps >;
ThumbsUpMenu.storyName = 'Thumbs up menu';
ThumbsUpMenu.args = {
	goalType: GOAL_TYPES.LEAD,
	setupRegistry: ( registry: WPDataRegistry ) => {
		LeadGeneration.args?.setupRegistry?.( registry );
		provideVoteResponses( registry );
	},
};
ThumbsUpMenu.parameters = {
	// Leaves room below the notice for the menu.
	padding: '24px 24px 320px',
};
ThumbsUpMenu.scenario = {
	clickSelector: '.googlesitekit-thumbs-feedback__button--up',
	postInteractionWait: 200,
};

export const ThumbsUpMenuRightToLeft = Template.bind(
	{}
) as Story< InsightNoticeStoryProps >;
ThumbsUpMenuRightToLeft.storyName = 'Thumbs up menu, right to left';
ThumbsUpMenuRightToLeft.args = ThumbsUpMenu.args;
ThumbsUpMenuRightToLeft.decorators = [
	( StoryComponent: ComponentType ) => (
		<div dir="rtl">
			<StoryComponent />
		</div>
	),
];
ThumbsUpMenuRightToLeft.parameters = {
	padding: '24px 24px 320px',
};
ThumbsUpMenuRightToLeft.scenario = {
	clickSelector: '.googlesitekit-thumbs-feedback__button--up',
	postInteractionWait: 200,
};

// This story runs its visual check at a phone's width alone, because the
// notice gets `position: relative` only below 600px.
export const ThankYouMessageRightToLeft = Template.bind(
	{}
) as Story< InsightNoticeStoryProps >;
ThankYouMessageRightToLeft.storyName = 'Thank-you message, right to left';
ThankYouMessageRightToLeft.args = ThumbsUpMenu.args;
ThankYouMessageRightToLeft.decorators = [
	( StoryComponent: ComponentType ) => (
		// The card has the widget's `overflow: hidden`, which cuts off the left
		// side of the message if the notice still has `position: relative`
		// after the menu closes. The padding leaves room for the menu inside
		// the card.
		<div
			dir="rtl"
			className="googlesitekit-widget"
			style={ { paddingBottom: '320px' } }
		>
			<StoryComponent />
		</div>
	),
];
// The message closes on its own, so the scenario picks the reason just before
// the screenshot. A scenario can click only once, so the menu opens here.
ThankYouMessageRightToLeft.play = async () => {
	await new Promise( ( resolve ) => setTimeout( resolve, 100 ) );

	document
		.querySelector< HTMLButtonElement >(
			'.googlesitekit-thumbs-feedback__button--up'
		)
		?.click();
};
ThankYouMessageRightToLeft.scenario = {
	viewport: 'small',
	readySelector: '.googlesitekit-feedback-menu.mdc-menu-surface--open',
	clickSelector: '.googlesitekit-feedback-menu .mdc-list-item',
	postInteractionWait: 200,
};

// This story runs its visual check at one width alone, because only the
// reasons are different from `ThumbsUpMenu`.
export const ThumbsDownMenu = Template.bind(
	{}
) as Story< InsightNoticeStoryProps >;
ThumbsDownMenu.storyName = 'Thumbs down menu';
ThumbsDownMenu.args = {
	goalType: GOAL_TYPES.LEAD,
	setupRegistry: ( registry: WPDataRegistry ) => {
		LeadGeneration.args?.setupRegistry?.( registry );
		provideVoteResponses( registry );
	},
};
ThumbsDownMenu.parameters = {
	padding: '24px 24px 320px',
};
ThumbsDownMenu.scenario = {
	viewport: 'large',
	clickSelector: '.googlesitekit-thumbs-feedback__button--down',
	postInteractionWait: 200,
};

export const StoredVote = Template.bind(
	{}
) as Story< InsightNoticeStoryProps >;
StoredVote.storyName = 'Stored vote';
StoredVote.args = {
	goalType: GOAL_TYPES.LEAD,
	setupRegistry: ( registry: WPDataRegistry ) => {
		LeadGeneration.args?.setupRegistry?.( registry );
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [
				'conversion-insight-vote-01M7Q3WVB3D4G1X62C99R321F9-up',
			] );
	},
};
StoredVote.scenario = {
	viewport: 'large',
};

export default {
	title: 'Modules/Analytics4/Components/Site Goals/Components/InsightNotice',
	component: InsightNotice,
};
