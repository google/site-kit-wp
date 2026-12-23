/**
 * Save email reporting settings tool.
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
import { USER_SETTINGS_SELECTION_PANEL_OPENED_KEY } from '@/js/components/email-reporting/constants';
import {
	requireEmailReportsAvailable,
	subscribeToEmailReports,
	unsubscribeFromEmailReports,
} from '@/js/components/email-reporting/email-reporting-actions';
import {
	VIEW_CONTEXT_FEATURE_DISCOVERY,
	VIEW_CONTEXT_SETTINGS,
} from '@/js/googlesitekit/constants';
import { requireSiteEmailReportingNotDisabled } from '@/js/googlesitekit/data-requirements';
import {
	CORE_USER,
	EMAIL_REPORT_FREQUENCIES,
} from '@/js/googlesitekit/datastore/user/constants';
import { DASHBOARD_VIEW_CONTEXTS } from '@/js/googlesitekit/tools/constants';
import { openUIPanel } from '@/js/googlesitekit/tools/open-ui-panel';
import {
	type CommandPreset,
	type ToolSettings,
} from '@/js/googlesitekit/tools/types';
import { asyncRequireAll } from '@/js/util/async';

type Frequency = 'weekly' | 'monthly' | 'quarterly';

interface Input {
	subscribed?: boolean;
	frequency?: Frequency;
}

export const saveEmailReportingSettingsTool: ToolSettings< Input > = {
	description:
		'Opens the email reports panel. When subscribed is given, also subscribes the current user to Site Kit email reports at a weekly, monthly, or quarterly frequency, or unsubscribes them.',
	inputSchema: {
		type: 'object',
		properties: {
			subscribed: { type: 'boolean' },
			frequency: { type: 'string', enum: EMAIL_REPORT_FREQUENCIES },
		},
	},
	viewContexts: [
		...DASHBOARD_VIEW_CONTEXTS,
		VIEW_CONTEXT_SETTINGS,
		VIEW_CONTEXT_FEATURE_DISCOVERY,
	],
	checkRequirements: asyncRequireAll(
		requireEmailReportsAvailable(),
		requireSiteEmailReportingNotDisabled()
	),
	async execute( { subscribed, frequency }, { registry, viewContext } ) {
		// Load the saved settings first, so setting the frequency never
		// stores a partial settings object.
		await registry.resolveSelect( CORE_USER ).getEmailReportingSettings();

		openUIPanel( registry, USER_SETTINGS_SELECTION_PANEL_OPENED_KEY );

		if ( subscribed === undefined ) {
			return { opened: true };
		}

		if ( frequency ) {
			registry
				.dispatch( CORE_USER )
				.setEmailReportingFrequency( frequency );
		}

		const { error } = subscribed
			? await subscribeToEmailReports( registry, viewContext )
			: await unsubscribeFromEmailReports( registry, viewContext );

		if ( error ) {
			throw new Error(
				( error as Error ).message ||
					'The action could not be completed.'
			);
		}

		return { subscribed, frequency };
	},
	async commands( { registry } ) {
		await registry.resolveSelect( CORE_USER ).getEmailReportingSettings();

		const settings = registry
			.select( CORE_USER )
			.getEmailReportingSettings();

		const subscribeLabels: Record< Frequency, string > = {
			weekly: __(
				'Manage email reports: Subscribe to weekly reports',
				'google-site-kit'
			),
			monthly: __(
				'Manage email reports: Subscribe to monthly reports',
				'google-site-kit'
			),
			quarterly: __(
				'Manage email reports: Subscribe to quarterly reports',
				'google-site-kit'
			),
		};

		const presets: CommandPreset< Input >[] = [
			{
				id: 'open',
				label: __( 'Manage email reports', 'google-site-kit' ),
				input: {},
			},
		];

		( EMAIL_REPORT_FREQUENCIES as Frequency[] )
			.filter(
				( frequency ) =>
					! (
						settings?.subscribed && settings.frequency === frequency
					)
			)
			.forEach( ( frequency ) =>
				presets.push( {
					id: `subscribe-${ frequency }`,
					label: subscribeLabels[ frequency ],
					input: { subscribed: true, frequency },
				} )
			);

		if ( settings?.subscribed ) {
			presets.push( {
				id: 'unsubscribe',
				label: __(
					'Manage email reports: Unsubscribe',
					'google-site-kit'
				),
				input: { subscribed: false },
			} );
		}

		return presets;
	},
};
