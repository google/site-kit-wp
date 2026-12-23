/**
 * Run speed test tool.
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
import { type Registry, type Select } from 'googlesitekit-data';
import {
	requireAccessToShareableModule,
	requireModuleConnected,
} from '@/js/googlesitekit/data-requirements';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { DASHBOARD_VIEW_CONTEXTS } from '@/js/googlesitekit/tools/constants';
import { type ToolSettings } from '@/js/googlesitekit/tools/types';
import { MODULE_SLUG_PAGESPEED_INSIGHTS } from '@/js/modules/pagespeed-insights/constants';
import {
	MODULES_PAGESPEED_INSIGHTS,
	STRATEGY_DESKTOP,
	STRATEGY_MOBILE,
} from '@/js/modules/pagespeed-insights/datastore/constants';
import {
	isPageSpeedReportRunning,
	rerunPageSpeedReport,
} from '@/js/modules/pagespeed-insights/utils/rerun-report';
import { asyncRequireAll } from '@/js/util/async';

/**
 * Gets the URL of the page shown on the dashboard.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry Data registry.
 * @return {Promise<string>} Reference URL.
 */
async function getReferenceURL( registry: Registry ): Promise< string > {
	await registry.resolveSelect( CORE_SITE ).getSiteInfo();

	return registry.select( CORE_SITE ).getCurrentReferenceURL();
}

export const runSpeedTestTool: ToolSettings< Record< string, never > > = {
	description:
		'Runs the PageSpeed Insights speed test again for the page shown on the dashboard.',
	viewContexts: DASHBOARD_VIEW_CONTEXTS,
	checkRequirements: asyncRequireAll(
		requireModuleConnected( MODULE_SLUG_PAGESPEED_INSIGHTS ),
		requireAccessToShareableModule( MODULE_SLUG_PAGESPEED_INSIGHTS )
	),
	async execute( input, { registry } ) {
		const referenceURL = await getReferenceURL( registry );

		await rerunPageSpeedReport( registry, referenceURL );

		// Fetch the reports here, so they are refetched even when the widget is
		// out of view.
		await Promise.all(
			[ STRATEGY_DESKTOP, STRATEGY_MOBILE ].map( ( strategy ) =>
				registry
					.resolveSelect( MODULES_PAGESPEED_INSIGHTS )
					.getReport( referenceURL, strategy )
			)
		);

		// The store records request errors instead of rejecting, so check them.
		const error = [ STRATEGY_DESKTOP, STRATEGY_MOBILE ]
			.map( ( strategy ) =>
				registry
					.select( MODULES_PAGESPEED_INSIGHTS )
					.getErrorForSelector( 'getReport', [
						referenceURL,
						strategy,
					] )
			)
			.find( Boolean );

		if ( error ) {
			throw new Error(
				error.message || 'The speed test could not be run.'
			);
		}

		return { referenceURL };
	},
	async commands( { registry } ) {
		const referenceURL = await getReferenceURL( registry );

		const select = registry.select as Select;

		if ( isPageSpeedReportRunning( select, referenceURL ) ) {
			return [];
		}

		return [
			{
				id: 'run',
				label: __( 'Speed: Run test again', 'google-site-kit' ),
				keywords: [
					__( 'PageSpeed Insights', 'google-site-kit' ),
					__( 'performance', 'google-site-kit' ),
				],
				input: {},
			},
		];
	},
};
