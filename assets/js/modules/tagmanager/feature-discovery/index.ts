/**
 * Feature Discovery registrations for the Tag Manager module.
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
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import {
	FEATURE_CATEGORIES,
	FEATURE_EFFORTS,
	FEATURE_SETUP_TYPES,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import type { FeatureDiscoveryAPI } from '@/js/googlesitekit/feature-discovery/types';
import { MODULE_SLUG_TAGMANAGER } from '@/js/modules/tagmanager/constants';
import { MODULES_TAGMANAGER } from '@/js/modules/tagmanager/datastore/constants';
import tagManagerSetupFlowScreenshotURL from '@/svg/screenshots/tagmanager-setup-flow.svg?path';

/**
 * Registers Tag Manager module features in the Feature Discovery catalog.
 *
 * @since n.e.x.t
 *
 * @param {FeatureDiscoveryAPI} featureDiscoveryAPI Feature Discovery API instance.
 * @return {void}
 */
export function registerFeatures( featureDiscoveryAPI: FeatureDiscoveryAPI ) {
	const { registerFeature } = featureDiscoveryAPI;

	registerFeature( 'tagmanager', {
		name: __( 'Tag Manager', 'google-site-kit' ),
		moduleSlug: MODULE_SLUG_TAGMANAGER,
		title: __(
			'Manage website tags without editing code',
			'google-site-kit'
		),
		shortDescription: __(
			'Tag Manager lets you easily add and update tracking codes, conversion tags, and marketing snippets on your site from one central place',
			'google-site-kit'
		),
		detail: {
			description: {
				whatIs: __(
					'Google Tag Manager gives you a single, central container to manage all the tracking codes, analytics tags, and marketing snippets on your site without having to edit your theme or code directly. By connecting Tag Manager through Site Kit, you can deploy the container across your site in just a few steps and keep your tag configuration organized as your site grows.',
					'google-site-kit'
				),
				whyUseHeading: __( 'Why use Tag Manager?', 'google-site-kit' ),
				whyUseList: [
					{
						term: __( 'No code edits required', 'google-site-kit' ),
						description: __(
							'Add and update tracking snippets without modifying your site’s codebase',
							'google-site-kit'
						),
					},
					{
						term: __( 'Centralized management', 'google-site-kit' ),
						description: __(
							'Keep all your marketing, analytics, and third-party tags organized in one place',
							'google-site-kit'
						),
					},
					{
						term: __( 'Faster deployment', 'google-site-kit' ),
						description: __(
							'Publish new tags and updates quickly with built-in version control and preview tools',
							'google-site-kit'
						),
					},
				],
			},
			requirements: {
				documentationURL:
					'https://sitekit.withgoogle.com/documentation/supported-services/tag-manager/',
				serviceRequirements: __(
					'There are no service requirements for Tag Manager',
					'google-site-kit'
				),
				setupList: [
					__(
						'Create a new Tag Manager account or select your existing account',
						'google-site-kit'
					),
					__(
						'Create or select your Tag Manager container',
						'google-site-kit'
					),
					__(
						'Tag Manager is set up! Your container is now active on your site.',
						'google-site-kit'
					),
				],
			},
			screenshots: [
				{
					src: tagManagerSetupFlowScreenshotURL,
					alt: __(
						'Screenshot of the Tag Manager setup screen in Site Kit, asking you to select your Tag Manager account and the container to use on your site',
						'google-site-kit'
					),
					width: 620,
					height: 340,
				},
			],
		},
		successNotice: {
			title: __( 'Success! Tag Manager is set up', 'google-site-kit' ),
			description: __(
				'You can now easily add and update your website tags',
				'google-site-kit'
			),
			cta: {
				label: __(
					'Manage container in Tag Manager',
					'google-site-kit'
				),
				getURL: ( select ) => {
					const accountID =
						select( MODULES_TAGMANAGER ).getAccountID();
					// A site in AMP Standard mode only has an AMP container.
					const internalContainerID =
						select( MODULES_TAGMANAGER ).getInternalContainerID() ||
						select(
							MODULES_TAGMANAGER
						).getInternalAMPContainerID();

					if ( ! accountID || ! internalContainerID ) {
						return undefined;
					}

					return select( MODULES_TAGMANAGER ).getServiceURL( {
						path: `container/accounts/${ accountID }/containers/${ internalContainerID }/workspaces`,
					} );
				},
				external: true,
			},
			dismissLabel: __( 'Got it', 'google-site-kit' ),
		},
		effort: FEATURE_EFFORTS.MEDIUM,
		goalCategories: [
			FEATURE_CATEGORIES.AUDIENCE,
			FEATURE_CATEGORIES.TRAFFIC,
		],
		addedInVersion: '1.0.0',
		setup: {
			type: FEATURE_SETUP_TYPES.SETUP_FLOW,
			ctaLabel: __( 'Set up Tag Manager', 'google-site-kit' ),
			moduleSlug: MODULE_SLUG_TAGMANAGER,
		},
	} );
}
