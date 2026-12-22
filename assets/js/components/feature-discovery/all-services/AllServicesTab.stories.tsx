/**
 * AllServicesTab stories.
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
	INITIAL_VERSION,
	sampleFeatures,
	sampleModules,
} from '@/js/components/feature-discovery/__fixtures__/all-services';
import { ALL_SERVICES_TAB_PATH } from '@/js/components/feature-discovery/constants';
import Layout from '@/js/components/layout/Layout';
import { Provider as ViewContextProvider } from '@/js/components/Root/ViewContextContext';
import { VIEW_CONTEXT_FEATURE_DISCOVERY } from '@/js/googlesitekit/constants';
import {
	CORE_FEATURE_DISCOVERY,
	FEATURE_CATEGORIES,
	FEATURE_SETUP_TYPES,
	SUCCEEDED_FEATURES_UI_KEY,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { provideFeatures } from '@/js/googlesitekit/datastore/feature-discovery/test-utils';
import type { Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { Story } from '@/js/types/Story';
import {
	provideModuleRegistrations,
	provideModules,
	provideNotifications,
	provideSiteInfo,
} from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import AllServicesTab from './AllServicesTab';

// The tab only ever renders inside the hub's card, which supplies its surface
// and horizontal padding, so the story renders it there too.
function Template() {
	return (
		<div className="googlesitekit-module-page googlesitekit-feature-discovery">
			<Layout rounded>
				<div className="googlesitekit-feature-discovery__content">
					<AllServicesTab />
				</div>
			</Layout>
		</div>
	);
}

export const Default = Template.bind( {} ) as Story;
Default.storyName = 'Default';

export const WithSetupSuccessNotice = Template.bind( {} ) as Story;
WithSetupSuccessNotice.storyName = 'With Setup Success Notice';
WithSetupSuccessNotice.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideSiteInfo( registry );
		provideNotifications( registry, [] );
		registry.dispatch( CORE_FEATURE_DISCOVERY ).receivePendingSetup( {
			featureSlug: 'enabled-test-feature',
			returnTab: ALL_SERVICES_TAB_PATH,
		} );
	},
};

export const WithInPlaceSetupSuccessNotice = Template.bind( {} ) as Story;
WithInPlaceSetupSuccessNotice.storyName = 'With In-Place Setup Success Notice';
WithInPlaceSetupSuccessNotice.args = {
	// Key metrics was set up without leaving the hub, so its success notice
	// takes the place of its card in the list.
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideSiteInfo( registry );

		registry
			.dispatch( CORE_UI )
			.setValue( SUCCEEDED_FEATURES_UI_KEY, [ 'key-metrics' ] );
	},
};

export const WithInPlaceSetupErrorNotice = Template.bind( {} ) as Story;
WithInPlaceSetupErrorNotice.storyName = 'With In-Place Setup Error Notice';
WithInPlaceSetupErrorNotice.args = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideSiteInfo( registry );

		registry.dispatch( CORE_FEATURE_DISCOVERY ).setErrorForAction(
			{
				code: 'internal_server_error',
				message: 'The settings could not be saved.',
				data: { status: 500 },
			},
			'setupFeature',
			[ 'key-metrics' ]
		);
	},
};

export const WithFeatureInProgress = Template.bind( {} ) as Story;
WithFeatureInProgress.storyName = 'With Feature In Progress';
WithFeatureInProgress.parameters = {
	// The newsletter sign-up form is registered after Sign in with Google, so
	// the story shows it moving to the top of its goal group.
	discoveryFeatures: sampleFeatures.map( ( feature ) =>
		feature.slug === 'newsletter-signup'
			? {
					...feature,
					goalCategories: [
						FEATURE_CATEGORIES.ENGAGEMENT,
						FEATURE_CATEGORIES.MONETIZATION,
					],
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						ctaLabel: 'Set up a sign-up form',
						isInProgress: () => true,
						getResumeURL: () => 'http://example.com/resume',
					},
			  }
			: feature
	),
};
WithFeatureInProgress.scenario = {};

export default {
	title: 'Components/Feature Discovery/AllServicesTab',
	component: AllServicesTab,
	parameters: { padding: 0 },
	decorators: [
		(
			StoryComponent: Story,
			{
				args,
				parameters,
			}: { args: Story[ 'args' ]; parameters: Story[ 'parameters' ] }
		) => {
			function setupRegistry( registry: WPDataRegistry ) {
				// Seeded so the cards resolve their newness state without a
				// request.
				registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
				registry.dispatch( CORE_USER ).receiveGetExpirableItems( {} );
				registry
					.dispatch( CORE_USER )
					.receiveInitialSiteKitVersion( INITIAL_VERSION );

				provideModules( registry, sampleModules );
				provideModuleRegistrations( registry );
				// A feature can only be registered once, so a story replaces
				// the sample features rather than adding to them. They are
				// parameters, as the test runner tries to wrap functions
				// nested in args, such as `setup.isInProgress`, in place.
				provideFeatures(
					registry,
					( parameters?.discoveryFeatures as Feature[] ) ??
						sampleFeatures
				);

				args?.setupRegistry?.( registry );
			}

			return (
				<WithRegistrySetup func={ setupRegistry }>
					<ViewContextProvider
						value={ VIEW_CONTEXT_FEATURE_DISCOVERY }
					>
						<StoryComponent />
					</ViewContextProvider>
				</WithRegistrySetup>
			);
		},
	],
};
