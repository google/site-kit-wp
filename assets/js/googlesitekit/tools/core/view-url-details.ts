/**
 * View URL details tool.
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
import { DASHBOARD_VIEW_CONTEXTS } from '@/js/googlesitekit/tools/constants';
import { type ToolSettings } from '@/js/googlesitekit/tools/types';
import {
	navigateToEntityDashboard,
	searchEntities,
} from '@/js/util/entity-search';

export const viewURLDetailsTool: ToolSettings< { url: string } > = {
	description: 'Opens the Site Kit dashboard for a single URL on this site.',
	inputSchema: {
		type: 'object',
		properties: { url: { type: 'string' } },
		required: [ 'url' ],
	},
	viewContexts: DASHBOARD_VIEW_CONTEXTS,
	annotations: { consequentialHint: false },
	async execute( { url }, { registry } ) {
		await navigateToEntityDashboard( registry, url );

		return { url };
	},
	async searchCommands( { search, signal } ) {
		return ( await searchEntities( search, signal ) ).map(
			( { title, url } ) => ( {
				id: url,
				label: sprintf(
					/* translators: %s: Title or URL of a page on the site. */
					__( 'View metrics: %s', 'google-site-kit' ),
					title || url
				),
				keywords: [ url ],
				category: 'view' as const,
				input: { url },
			} )
		);
	},
};
