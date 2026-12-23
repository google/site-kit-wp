/**
 * Select key metrics tool.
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
import { type Select } from 'googlesitekit-data';
import {
	KEY_METRICS_SELECTION_PANEL_OPENED_KEY,
	MAX_SELECTED_METRICS_COUNT,
	MIN_SELECTED_METRICS_COUNT,
} from '@/js/components/KeyMetrics/constants';
import {
	getSaveableKeyMetricSlugs,
	isKeyMetricsSelectionPanelAvailable,
} from '@/js/components/KeyMetrics/key-metrics-selection';
import {
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
} from '@/js/googlesitekit/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { openUIPanel } from '@/js/googlesitekit/tools/open-ui-panel';
import { type ToolSettings } from '@/js/googlesitekit/tools/types';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';

interface Input {
	widgetSlugs?: string[];
}

export const selectKeyMetricsTool: ToolSettings< Input > = {
	description:
		'Opens the key metrics selection panel, or saves a new selection of key metrics when widgetSlugs is given.',
	inputSchema: ( select: Select ) => ( {
		type: 'object',
		properties: {
			widgetSlugs: {
				type: 'array',
				items: {
					type: 'string',
					// The view context is not available from `select`.
					enum: getSaveableKeyMetricSlugs( select, false ),
				},
				minItems: MIN_SELECTED_METRICS_COUNT,
				maxItems: MAX_SELECTED_METRICS_COUNT,
			},
		},
	} ),
	viewContexts: [
		VIEW_CONTEXT_MAIN_DASHBOARD,
		VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
	],
	async checkRequirements( registry ) {
		const { resolveSelect } = registry;
		const select = registry.select as Select;

		await Promise.all( [
			resolveSelect( CORE_SITE ).getSiteInfo(),
			resolveSelect( CORE_USER ).getAuthentication(),
			resolveSelect( CORE_USER ).getKeyMetricsSettings(),
			resolveSelect( CORE_USER ).getDismissedItems(),
			resolveSelect( CORE_MODULES ).getModules(),
		] );

		// Needed for the input schema to list every saveable metric.
		if (
			select( CORE_MODULES ).isModuleConnected( MODULE_SLUG_ANALYTICS_4 )
		) {
			await resolveSelect(
				MODULES_ANALYTICS_4
			).getAvailableCustomDimensions();
		}

		return isKeyMetricsSelectionPanelAvailable( select ) === true;
	},
	async execute( { widgetSlugs }, { registry } ) {
		if ( ! widgetSlugs ) {
			return openUIPanel(
				registry,
				KEY_METRICS_SELECTION_PANEL_OPENED_KEY
			);
		}

		if ( new Set( widgetSlugs ).size !== widgetSlugs.length ) {
			throw new Error(
				'Invalid input: widgetSlugs must not contain duplicates'
			);
		}

		const { error } = await registry
			.dispatch( CORE_USER )
			.saveKeyMetricsSettings( { widgetSlugs } );

		if ( error ) {
			throw new Error(
				( error as Error ).message ||
					'The action could not be completed.'
			);
		}

		return { widgetSlugs };
	},
	commands: [
		{
			id: 'open',
			label: __( 'Key metrics: Select metrics', 'google-site-kit' ),
			keywords: [
				__( 'key metrics', 'google-site-kit' ),
				__( 'metrics', 'google-site-kit' ),
			],
			input: {},
		},
	],
};
