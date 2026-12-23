/**
 * Start feature setup tool.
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
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { type Registry, type Select } from 'googlesitekit-data';
import { VIEW_CONTEXT_FEATURE_DISCOVERY } from '@/js/googlesitekit/constants';
import {
	CORE_FEATURE_DISCOVERY,
	FEATURE_SETUP_TYPES,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { type Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { getFeatureSetupModuleSlug } from '@/js/googlesitekit/datastore/feature-discovery/utils';
import { startFeatureSetup } from '@/js/googlesitekit/feature-discovery/start-feature-setup';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { type ToolSettings } from '@/js/googlesitekit/tools/types';

interface Input {
	slug: string;
}

function getActionableFeatures( select: Select ): Feature[] {
	return select( CORE_FEATURE_DISCOVERY ).getFeaturesWithActionableSetupCTA();
}

// The feature discovery store has no resolvers, so the module data the
// selector reads is resolved first.
async function resolveActionableFeatures(
	registry: Registry
): Promise< Feature[] > {
	const { resolveSelect } = registry;
	const select = registry.select as Select;

	await resolveSelect( CORE_MODULES ).getModules();

	const moduleSlugs: string[] = select( CORE_FEATURE_DISCOVERY )
		.getAvailableFeatures()
		.map( getFeatureSetupModuleSlug )
		.filter( Boolean );

	await Promise.all(
		moduleSlugs.map( ( moduleSlug ) =>
			resolveSelect( CORE_MODULES ).canActivateModule( moduleSlug )
		)
	);

	return getActionableFeatures( select );
}

/**
 * Gets the command label for each feature, matching its setup CTA.
 *
 * Labels shared by several features have the feature's name added.
 *
 * @since n.e.x.t
 *
 * @param {Array.<Object>} features Features to label.
 * @param {Function}       select   Data registry `select` function.
 * @return {Object} Labels keyed by feature slug.
 */
export function getFeatureSetupCommandLabels(
	features: Feature[],
	select: Select
): Record< string, string > {
	const baseLabels = features.map( ( { slug, setup } ) =>
		select( CORE_FEATURE_DISCOVERY ).isFeatureInProgress( slug ) === true
			? setup.resumeCTALabel || __( 'Complete setup', 'google-site-kit' )
			: ( setup.ctaLabel as string )
	);

	return Object.fromEntries(
		features.map( ( { slug, name, title }, index ) => {
			const base = baseLabels[ index ];
			const isDuplicate =
				baseLabels.indexOf( base ) !== baseLabels.lastIndexOf( base );

			return [
				slug,
				isDuplicate
					? sprintf(
							/* translators: 1: Call to action label. 2: Feature name. */
							__( '%1$s: %2$s', 'google-site-kit' ),
							base,
							name || title
					  )
					: base,
			];
		} )
	);
}

export const startFeatureSetupTool: ToolSettings< Input > = {
	description:
		'Starts setting up a Site Kit feature from the Feature Discovery Hub, exactly as its setup button does. This may activate a module and navigate to its setup screen or to Google sign-in.',
	annotations: { consequentialHint: true },
	viewContexts: [ VIEW_CONTEXT_FEATURE_DISCOVERY ],
	featureFlag: 'featureDiscoveryHub',
	async checkRequirements( registry ) {
		return ( await resolveActionableFeatures( registry ) ).length > 0;
	},
	inputSchema: ( select: Select ) => ( {
		type: 'object',
		properties: {
			slug: {
				type: 'string',
				enum: getActionableFeatures( select ).map(
					( { slug } ) => slug
				),
			},
		},
		required: [ 'slug' ],
	} ),
	async execute( { slug }, { registry, viewContext, source } ) {
		const isActionable = getActionableFeatures(
			registry.select as Select
		).some( ( feature ) => feature.slug === slug );

		if ( ! isActionable ) {
			throw new Error(
				`Feature "${ slug }" cannot be set up right now.`
			);
		}

		const { action, error } = await startFeatureSetup( registry, slug, {
			gaEventCategory: `${ viewContext }_${ source }`,
		} );

		if ( error ) {
			throw new Error(
				( error as Error ).message ||
					'The action could not be completed.'
			);
		}

		return { slug, action };
	},
	async commands( { registry } ) {
		// In-place panel features already have their own show or hide
		// commands, so only offer commands for the other setup types.
		const features = ( await resolveActionableFeatures( registry ) ).filter(
			( { setup } ) => setup.type !== FEATURE_SETUP_TYPES.IN_PLACE_PANEL
		);
		const labels = getFeatureSetupCommandLabels(
			features,
			registry.select as Select
		);

		return features.map( ( { slug, name, title } ) => ( {
			id: slug,
			label: sprintf(
				/* translators: %s: Feature setup call to action, e.g. "Set up Tag Manager". */
				__( 'Features: %s', 'google-site-kit' ),
				labels[ slug ]
			),
			keywords: [ name, title ].filter( Boolean ) as string[],
			input: { slug },
		} ) );
	},
};
