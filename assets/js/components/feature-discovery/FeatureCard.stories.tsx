/**
 * FeatureCard stories.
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
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import {
	FEATURE_BADGES,
	FEATURE_CATEGORIES,
	FEATURE_EFFORTS,
	FEATURE_SETUP_TYPES,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { provideFeatures } from '@/js/googlesitekit/datastore/feature-discovery/test-utils';
import type { Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { MODULE_SLUG_ADS } from '@/js/modules/ads/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import { Story } from '@/js/types/Story';
import {
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
} from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import FeatureCard, { FeatureCardProps } from './FeatureCard';

const TEST_OLD_VERSION = '1.84.0';
const TEST_INITIAL_VERSION = '1.86.0';
const TEST_NEW_VERSION = '1.87.0';

const TEST_FEATURE: Feature = {
	slug: 'dashboard-sharing',
	title: 'Collaborate with other team members by sharing dashboard access',
	shortDescription:
		'Give other users access to Site Kit dashboard and insights without sharing your Google account credentials',
	effort: FEATURE_EFFORTS.LOW,
	goalCategories: [ FEATURE_CATEGORIES.AUDIENCE ],
	addedInVersion: TEST_OLD_VERSION,
	prerequisiteModules: [],
	badges: [],
	setup: {
		type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
	},
};

const TEST_MODULE_FEATURE: Feature = {
	slug: 'ads',
	title: 'Increase your visibility in Search',
	shortDescription:
		'Appear in search results when people look for keywords related to what you offer. Ads helps you connect with people at the moment they’re actively interested in your services or products.',
	effort: FEATURE_EFFORTS.HIGH,
	goalCategories: [ FEATURE_CATEGORIES.AUDIENCE ],
	moduleSlug: MODULE_SLUG_ADS,
	addedInVersion: TEST_OLD_VERSION,
	prerequisiteModules: [],
	badges: [ FEATURE_BADGES.PAID_SERVICE ],
	setup: {
		type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
	},
};

const TEST_NEW_FEATURE: Feature = {
	...TEST_MODULE_FEATURE,
	slug: 'dashboard-sharing',
	addedInVersion: TEST_NEW_VERSION,
};

const TEST_NEW_MODULE_FEATURE: Feature = {
	...TEST_MODULE_FEATURE,
	addedInVersion: TEST_NEW_VERSION,
};

const TEST_IN_PROGRESS_FEATURE: Feature = {
	slug: 'newsletter-signup',
	title: 'Collect reader emails directly on your site',
	shortDescription:
		'Add a simple sign-up form to your site so readers can share their email addresses with you. It’s an easy, privacy-safe way to start building a list of your most interested visitors.',
	effort: FEATURE_EFFORTS.MEDIUM,
	goalCategories: [ FEATURE_CATEGORIES.ENGAGEMENT ],
	moduleSlug: MODULE_SLUG_READER_REVENUE_MANAGER,
	// New, so the story shows the in-progress state taking the place of the
	// New badge and the unread dot.
	addedInVersion: TEST_NEW_VERSION,
	prerequisiteModules: [],
	badges: [],
	setup: {
		type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
		ctaLabel: 'Set up a sign-up form',
		isInProgress: () => true,
		getResumeURL: () => 'http://example.com/resume',
	},
};

interface StoryArgs {
	cards: FeatureCardProps[];
	setupRegistry?: ( registry: WPDataRegistry ) => void;
}

function Template( { cards }: StoryArgs ) {
	return (
		<div>
			{ cards.map( ( props ) => (
				<FeatureCard { ...props } key={ props.slug } />
			) ) }
		</div>
	);
}

export const Default = Template.bind( {} ) as Story< StoryArgs >;
Default.storyName = 'Default';
Default.args = {
	cards: [ { slug: 'dashboard-sharing' } ],
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideFeatures( registry, [ TEST_FEATURE ] );
	},
};

export const ModuleFeature = Template.bind( {} ) as Story< StoryArgs >;
ModuleFeature.storyName = 'Module Feature';
ModuleFeature.args = {
	cards: [ { slug: 'ads' } ],
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideFeatures( registry, [ TEST_MODULE_FEATURE ] );
	},
};

export const RequirementsNotMet = Template.bind( {} ) as Story< StoryArgs >;
RequirementsNotMet.storyName = 'Requirements Not Met';
RequirementsNotMet.args = {
	cards: [ { slug: 'ads' } ],
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideSiteInfo( registry );
		// Fails the Ads module's requirements check.
		registry.dispatch( CORE_USER ).receiveIsAdBlockerActive( true );

		provideFeatures( registry, [
			{
				...TEST_MODULE_FEATURE,
				setup: {
					type: FEATURE_SETUP_TYPES.SETUP_FLOW,
					ctaLabel: 'Set up Ads',
					moduleSlug: MODULE_SLUG_ADS,
				},
			},
		] );
	},
};
RequirementsNotMet.scenario = {};

export const New = Template.bind( {} ) as Story< StoryArgs >;
New.storyName = 'New';
New.args = {
	cards: [ { slug: 'dashboard-sharing', hideUnreadDot: true } ],

	setupRegistry: ( registry: WPDataRegistry ) => {
		provideFeatures( registry, [ TEST_NEW_FEATURE ] );
	},
};

export const NewDismissible = Template.bind( {} ) as Story< StoryArgs >;
NewDismissible.storyName = 'New, Dismissible';
NewDismissible.args = {
	cards: [ { slug: 'ads', isDismissible: true, hideNewBadge: true } ],
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideFeatures( registry, [ TEST_NEW_MODULE_FEATURE ] );
	},
};

export const Dismissing = Template.bind( {} ) as Story< StoryArgs >;
Dismissing.storyName = 'New, Dismissing';
Dismissing.args = NewDismissible.args;
Dismissing.scenario = {
	clickSelector: '.googlesitekit-feature-card__dismiss',
	postInteractionWait: 300,
};

export const InProgress = Template.bind( {} ) as Story< StoryArgs >;
InProgress.storyName = 'In Progress';
InProgress.args = {
	cards: [ { slug: 'newsletter-signup', isDismissible: true } ],
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideFeatures( registry, [ TEST_IN_PROGRESS_FEATURE ] );
	},
};
InProgress.scenario = {};

export default {
	title: 'Components/Feature Discovery/FeatureCard',
	component: FeatureCard,
	decorators: [
		(
			StoryComponent: Story< StoryArgs >,
			{ args }: { args: StoryArgs }
		) => {
			const { setupRegistry = () => {}, ...rest } = args;

			function setupStoryRegistry( registry: WPDataRegistry ) {
				registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
				registry.dispatch( CORE_USER ).receiveGetExpirableItems( {} );
				registry
					.dispatch( CORE_USER )
					.receiveInitialSiteKitVersion( TEST_INITIAL_VERSION );

				provideModuleRegistrations( registry );
				provideModules( registry, [
					{ slug: MODULE_SLUG_ADS, name: 'Ads' },
					{
						slug: MODULE_SLUG_READER_REVENUE_MANAGER,
						name: 'Reader Revenue Manager',
					},
				] );

				setupRegistry( registry );
			}

			return (
				<WithRegistrySetup func={ setupStoryRegistry }>
					<StoryComponent { ...rest } />
				</WithRegistrySetup>
			);
		},
	],
};
