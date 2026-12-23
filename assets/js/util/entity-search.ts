/**
 * Entity search helpers.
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
import { get } from 'googlesitekit-api';
import { type Registry } from 'googlesitekit-data';
import { CORE_LOCATION } from '@/js/googlesitekit/datastore/location/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';

export interface EntitySearchResult {
	id: number;
	title: string;
	url: string;
	type: string;
}

/**
 * Searches for entities (URLs) on the site by title or URL.
 *
 * @since n.e.x.t
 *
 * @param {string}      query    Search query.
 * @param {AbortSignal} [signal] Signal to abort the request.
 * @return {Promise<Object[]>} Matching entities.
 */
export function searchEntities(
	query: string,
	signal?: AbortSignal
): Promise< EntitySearchResult[] > {
	if ( ! query.trim() ) {
		return Promise.resolve( [] );
	}

	return get(
		'core',
		'search',
		'entity-search',
		{ query: encodeURIComponent( query ) },
		{ useCache: false, signal }
	);
}

/**
 * Navigates to the entity dashboard of a URL.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry Data registry.
 * @param {string} url      Entity URL.
 * @return {Promise<void>} Resolves once navigation has been requested.
 */
export async function navigateToEntityDashboard(
	registry: Registry,
	url: string
): Promise< void > {
	await registry.resolveSelect( CORE_SITE ).getSiteInfo();

	const detailsURL = registry
		.select( CORE_SITE )
		.getAdminURL( 'googlesitekit-dashboard', { permaLink: url } );

	registry.dispatch( CORE_LOCATION ).navigateTo( detailsURL );
}
