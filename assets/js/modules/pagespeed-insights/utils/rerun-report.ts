/**
 * PageSpeed Insights report rerun helpers.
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
import { invalidateCache } from 'googlesitekit-api';
import { type Registry, type Select } from 'googlesitekit-data';
import { MODULE_SLUG_PAGESPEED_INSIGHTS } from '@/js/modules/pagespeed-insights/constants';
import {
	MODULES_PAGESPEED_INSIGHTS,
	STRATEGY_DESKTOP,
	STRATEGY_MOBILE,
} from '@/js/modules/pagespeed-insights/datastore/constants';

/**
 * Invalidates the cached PageSpeed Insights reports, so the speed test runs again.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry     Data registry.
 * @param {string} referenceURL URL the reports are for.
 * @return {Promise<void>} Resolves once the reports are invalidated.
 */
export async function rerunPageSpeedReport(
	registry: Registry,
	referenceURL: string
): Promise< void > {
	// Invalidate the PageSpeed API request caches.
	await invalidateCache(
		'modules',
		MODULE_SLUG_PAGESPEED_INSIGHTS,
		'pagespeed'
	);

	// Invalidate the cached resolver.
	const { invalidateResolution } = registry.dispatch(
		MODULES_PAGESPEED_INSIGHTS
	);

	invalidateResolution( 'getReport', [ referenceURL, STRATEGY_DESKTOP ] );
	invalidateResolution( 'getReport', [ referenceURL, STRATEGY_MOBILE ] );
}

/**
 * Checks whether a PageSpeed Insights report is currently being fetched.
 *
 * @since n.e.x.t
 *
 * @param {Function} select       Data registry `select` function.
 * @param {string}   referenceURL URL the reports are for.
 * @return {boolean} Whether the report of either strategy is being fetched.
 */
export function isPageSpeedReportRunning(
	select: Select,
	referenceURL: string
): boolean {
	return [ STRATEGY_DESKTOP, STRATEGY_MOBILE ].some( ( strategy ) =>
		select( MODULES_PAGESPEED_INSIGHTS ).isResolving( 'getReport', [
			referenceURL,
			strategy,
		] )
	);
}
