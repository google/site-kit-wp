/**
 * Select visitor groups tool.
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
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
} from '@/js/googlesitekit/constants';
import { requireAccessToShareableModule } from '@/js/googlesitekit/data-requirements';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { openUIPanel } from '@/js/googlesitekit/tools/open-ui-panel';
import { type ToolSettings } from '@/js/googlesitekit/tools/types';
import {
	AUDIENCE_SELECTION_PANEL_OPENED_KEY,
	MAX_SELECTED_AUDIENCES_COUNT,
	MIN_SELECTED_AUDIENCES_COUNT,
} from '@/js/modules/analytics-4/components/audience-segmentation/dashboard/AudienceSelectionPanel/constants';
import { saveConfiguredAudiences } from '@/js/modules/analytics-4/components/audience-segmentation/dashboard/AudienceSelectionPanel/save-configured-audiences';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { asyncRequireAll } from '@/js/util/async';

interface Input {
	audienceResourceNames?: string[];
}

export const selectVisitorGroupsTool: ToolSettings< Input > = {
	description:
		'Opens the visitor groups selection panel, or saves a new selection of visitor groups when audienceResourceNames is given.',
	inputSchema: ( select: Select ) => ( {
		type: 'object',
		properties: {
			audienceResourceNames: {
				type: 'array',
				items: {
					type: 'string',
					enum: (
						select(
							MODULES_ANALYTICS_4
						).getConfigurableAudiences() ?? []
					).map( ( { name }: { name: string } ) => name ),
				},
				minItems: MIN_SELECTED_AUDIENCES_COUNT,
				maxItems: MAX_SELECTED_AUDIENCES_COUNT,
			},
		},
	} ),
	viewContexts: [
		VIEW_CONTEXT_MAIN_DASHBOARD,
		VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
	],
	checkRequirements: asyncRequireAll(
		requireAccessToShareableModule( MODULE_SLUG_ANALYTICS_4 ),
		async ( { select, resolveSelect } ) => {
			await resolveSelect( CORE_USER ).getUserAudienceSettings();

			// Don't touch Analytics data if the panel is not mounted. It is
			// mounted for an empty list of visitor groups too.
			if ( ! select( CORE_USER ).getConfiguredAudiences() ) {
				return false;
			}

			// The input schema lists every configurable audience. The resolver
			// of the available audiences reads them from the audience settings
			// without waiting, so the settings must be loaded first.
			await resolveSelect( MODULES_ANALYTICS_4 ).getAudienceSettings();
			await resolveSelect(
				MODULES_ANALYTICS_4
			).getOrSyncAvailableAudiences();

			return true;
		}
	),
	async execute( { audienceResourceNames }, { registry } ) {
		if ( ! audienceResourceNames ) {
			return openUIPanel( registry, AUDIENCE_SELECTION_PANEL_OPENED_KEY );
		}

		if (
			new Set( audienceResourceNames ).size !==
			audienceResourceNames.length
		) {
			throw new Error(
				'Invalid input: audienceResourceNames must not contain duplicates'
			);
		}

		const { error, dismissedItemsError } = await saveConfiguredAudiences(
			registry,
			audienceResourceNames
		);
		const saveError = error || dismissedItemsError;

		if ( saveError ) {
			throw new Error(
				( saveError as Error ).message ||
					'The action could not be completed.'
			);
		}

		return { audienceResourceNames };
	},
	commands: [
		{
			id: 'open',
			label: __( 'Traffic: Select groups', 'google-site-kit' ),
			keywords: [
				__( 'visitor groups', 'google-site-kit' ),
				__( 'audiences', 'google-site-kit' ),
			],
			input: {},
		},
	],
};
