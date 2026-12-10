/**
 * FeatureDetailPanel stories.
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

/**
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { FEATURE_DETAIL_PANEL_FEATURE_SLUG_KEY } from '@/js/components/feature-discovery/constants';
import { FEATURE_SETUP_TYPES } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { provideFeatures } from '@/js/googlesitekit/datastore/feature-discovery/test-utils';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { createFeatureDiscovery } from '@/js/googlesitekit/feature-discovery';
import { registerFeatures as registerAdsFeatures } from '@/js/modules/ads/feature-discovery';
import { registerFeatures } from '@/js/modules/analytics-4/feature-discovery';
import { Story } from '@/js/types/Story';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import {
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
} from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import FeatureDetailPanel, { type FeatureDetailPanelProps } from './';

function Template( args: FeatureDetailPanelProps ) {
	return <FeatureDetailPanel { ...args } />;
}

export const Description = Template.bind(
	{}
) as Story< FeatureDetailPanelProps >;
Description.storyName = 'Description';
Description.args = { initialActiveIndex: 0 };
Description.scenario = {};

export const Requirements = Template.bind(
	{}
) as Story< FeatureDetailPanelProps >;
Requirements.storyName = 'Requirements';
Requirements.args = { initialActiveIndex: 1 };
Requirements.scenario = {};

export const Screenshots = Template.bind(
	{}
) as Story< FeatureDetailPanelProps >;
Screenshots.storyName = 'Screenshots';
Screenshots.args = { initialActiveIndex: 2 };
Screenshots.scenario = {};

export const RelevancyFeedback = Template.bind(
	{}
) as Story< FeatureDetailPanelProps >;
RelevancyFeedback.storyName = 'Relevancy Feedback';
RelevancyFeedback.scenario = {
	clickSelector: '.googlesitekit-thumbs-feedback__button--down',
	postInteractionWait: 200,
};

export const RelevancyConfirmation = Template.bind(
	{}
) as Story< FeatureDetailPanelProps >;
RelevancyConfirmation.storyName = 'Relevancy Confirmation';
RelevancyConfirmation.scenario = {
	clickSelector: '.googlesitekit-thumbs-feedback__button--up',
	postInteractionWait: 200,
};

export const RequirementsNotMet = Template.bind(
	{}
) as Story< FeatureDetailPanelProps >;
RequirementsNotMet.storyName = 'Requirements Not Met';
RequirementsNotMet.parameters = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		registerAdsFeatures( createFeatureDiscovery( registry ) );

		// Fails the Ads module's requirements check.
		registry.dispatch( CORE_USER ).receiveIsAdBlockerActive( true );

		registry
			.dispatch( CORE_UI )
			.setValue( FEATURE_DETAIL_PANEL_FEATURE_SLUG_KEY, 'ads' );
	},
};
RequirementsNotMet.scenario = {};

export const SetupInProgress = Template.bind(
	{}
) as Story< FeatureDetailPanelProps >;
SetupInProgress.storyName = 'Setup In Progress';
SetupInProgress.parameters = {
	setupRegistry: ( registry: WPDataRegistry ) => {
		provideFeatures( registry, [
			{
				slug: 'in-progress-feature',
				title: 'Newsletter sign-up form',
				detail: {
					description: {
						whatIs: 'Add a sign-up form to collect reader emails.',
					},
				},
				setup: {
					type: FEATURE_SETUP_TYPES.SETUP_FLOW,
					ctaLabel: 'Set up a sign-up form',
					resumeCTALabel: 'Complete sign-up form setup',
					getSetupURL: () => 'http://example.com/setup',
					getResumeURL: () => 'http://example.com/resume',
					isEnabled: () => false,
					isInProgress: () => true,
				},
			},
		] );

		registry
			.dispatch( CORE_UI )
			.setValue(
				FEATURE_DETAIL_PANEL_FEATURE_SLUG_KEY,
				'in-progress-feature'
			);
	},
};
SetupInProgress.scenario = {};

export default {
	title: 'Components/Feature Discovery/FeatureDetailPanel',
	component: FeatureDetailPanel,
	decorators: [
		(
			StoryComponent: Story,
			{
				parameters,
			}: {
				parameters: {
					setupRegistry?: ( registry: WPDataRegistry ) => void;
				};
			}
		) => {
			function setupRegistry( registry: WPDataRegistry ) {
				const dismissedItems = new Set< string >();

				fetchMock.post(
					/^\/google-site-kit\/v1\/core\/user\/data\/dismissed-items/,
					( _url, { body } ) => {
						const { slugs } = JSON.parse( body as string ).data;
						slugs.forEach( ( slug: string ) =>
							dismissedItems.delete( slug )
						);
						return { body: Array.from( dismissedItems ) };
					},
					{ overwriteRoutes: true }
				);

				fetchMock.post(
					/^\/google-site-kit\/v1\/core\/user\/data\/dismiss-item\?/,
					( _url, { body } ) => {
						const { slug } = JSON.parse( body as string ).data;
						dismissedItems.add( slug );
						return { body: Array.from( dismissedItems ) };
					},
					{ overwriteRoutes: true }
				);

				fetchMock.post(
					/^\/google-site-kit\/v1\/core\/user\/data\/survey-trigger/,
					{ body: {} },
					{ overwriteRoutes: true }
				);

				fetchMock.post(
					feedbackEndpoint,
					{ body: { success: true } },
					{ overwriteRoutes: true }
				);

				provideModuleRegistrations( registry );
				provideModules( registry );
				registerFeatures( createFeatureDiscovery( registry ) );
				provideSiteInfo( registry );
				provideUserAuthentication( registry );

				registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
				registry.dispatch( CORE_USER ).receiveGetSurveyTimeouts( [] );

				registry
					.dispatch( CORE_UI )
					.setValue(
						FEATURE_DETAIL_PANEL_FEATURE_SLUG_KEY,
						'analytics'
					);

				parameters.setupRegistry?.( registry );
			}
			return (
				<WithRegistrySetup func={ setupRegistry }>
					<StoryComponent />
				</WithRegistrySetup>
			);
		},
	],
};
