/**
 * Key metrics selection helpers.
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
import { type Select } from 'googlesitekit-data';
import { shouldDisplayKeyMetricsCTAWidget } from '@/js/components/KeyMetrics/hooks/useDisplayCTAWidget';
import { KEY_METRICS_WIDGETS } from '@/js/components/KeyMetrics/key-metrics-widgets';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';

/**
 * Determines whether the key metrics selection panel is available.
 *
 * @since n.e.x.t
 *
 * @param {Select} select Data registry `select` function.
 * @return {boolean} Whether the selection panel is available.
 */
export function isKeyMetricsSelectionPanelAvailable( select: Select ): boolean {
	// Always called, as it also checks whether module data is being gathered.
	const displayCTAWidget = shouldDisplayKeyMetricsCTAWidget( select );

	return Boolean(
		( select( CORE_SITE ).isKeyMetricsSetupCompleted() === true &&
			select( CORE_USER ).isKeyMetricsWidgetHidden() === false ) ||
			( select( CORE_USER ).isAuthenticated() &&
				select( CORE_SITE ).isKeyMetricsSetupCompleted() === false &&
				displayCTAWidget )
	);
}

// The positional boolean is part of the agreed helper signature.
/* eslint-disable-next-line sitekit/jsdoc-no-unnamed-boolean-params */
/**
 * Gets the key metrics that can be selected and saved without further setup.
 *
 * Applies the same filtering as the selection panel, and also excludes metrics
 * whose custom dimensions have not been created yet.
 *
 * @since n.e.x.t
 *
 * @param {Select}  select              Data registry `select` function.
 * @param {boolean} isViewOnlyDashboard Whether the dashboard is view-only.
 * @return {string[]} Key metric widget slugs.
 */
export function getSaveableKeyMetricSlugs(
	select: Select,
	isViewOnlyDashboard: boolean
): string[] {
	return Object.keys( KEY_METRICS_WIDGETS ).filter( ( slug ) => {
		if ( ! select( CORE_USER ).isKeyMetricAvailable( slug ) ) {
			return false;
		}

		const metric = KEY_METRICS_WIDGETS[
			slug as keyof typeof KEY_METRICS_WIDGETS
		] as {
			displayInSelectionPanel?: ( args: {
				select: Select;
				isViewOnlyDashboard: boolean;
				slug: string;
			} ) => unknown;
			requiredCustomDimensions?: string[];
		};
		const { requiredCustomDimensions } = metric;

		// Call the check as a method: some checks read their metric's other
		// properties through `this`, as the selection panel's call does.
		if (
			typeof metric.displayInSelectionPanel === 'function' &&
			! metric.displayInSelectionPanel( {
				select,
				isViewOnlyDashboard,
				slug,
			} )
		) {
			return false;
		}

		return (
			! requiredCustomDimensions?.length ||
			select( MODULES_ANALYTICS_4 ).hasCustomDimensions(
				requiredCustomDimensions
			) === true
		);
	} );
}
