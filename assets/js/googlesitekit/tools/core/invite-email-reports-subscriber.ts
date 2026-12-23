/**
 * Invite email reports subscriber tool.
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
import {
	USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY,
	USER_SETTINGS_SELECTION_PANEL_OPENED_KEY,
} from '@/js/components/email-reporting/constants';
import {
	inviteEmailReportsSubscriber,
	requireEmailReportsAvailable,
} from '@/js/components/email-reporting/email-reporting-actions';
import { NOTICE_TYPES } from '@/js/components/Notice/constants';
import {
	VIEW_CONTEXT_ENTITY_DASHBOARD,
	VIEW_CONTEXT_FEATURE_DISCOVERY,
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_SETTINGS,
} from '@/js/googlesitekit/constants';
import { requireCapability } from '@/js/googlesitekit/data-requirements';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { PERMISSION_MANAGE_OPTIONS } from '@/js/googlesitekit/datastore/user/constants';
import { openUIPanel } from '@/js/googlesitekit/tools/open-ui-panel';
import { type ToolSettings } from '@/js/googlesitekit/tools/types';
import { asyncRequireAll } from '@/js/util/async';

interface EligibleSubscriber {
	id: number;
	name: string;
	email: string;
	role: string;
	invited: boolean;
}

export const inviteEmailReportsSubscriberTool: ToolSettings< {
	userID: number;
} > = {
	description:
		'Opens the email reports panel and sends a user on this site an invitation to subscribe to Site Kit email reports, as the panel\'s "Send invite" button does.',
	inputSchema: {
		type: 'object',
		properties: { userID: { type: 'integer' } },
		required: [ 'userID' ],
	},
	annotations: { consequentialHint: true },
	// The invite list is only shown outside view-only dashboards.
	viewContexts: [
		VIEW_CONTEXT_MAIN_DASHBOARD,
		VIEW_CONTEXT_ENTITY_DASHBOARD,
		VIEW_CONTEXT_SETTINGS,
		VIEW_CONTEXT_FEATURE_DISCOVERY,
	],
	checkRequirements: asyncRequireAll(
		requireEmailReportsAvailable(),
		requireCapability( PERMISSION_MANAGE_OPTIONS ),
		async ( { select, resolveSelect } ) => {
			await resolveSelect( CORE_SITE ).getEmailReportingSettings();

			return select( CORE_SITE ).isEmailReportingEnabled() === true;
		}
	),
	async execute( { userID }, { registry, viewContext } ) {
		openUIPanel( registry, USER_SETTINGS_SELECTION_PANEL_OPENED_KEY );

		// Load the invite list first, so the user's row is marked as invited.
		await registry
			.resolveSelect( CORE_SITE )
			.getEligibleSubscribers( { search: '' } );

		const { error } = await inviteEmailReportsSubscriber(
			registry,
			userID,
			viewContext
		);

		if ( error ) {
			const message =
				error.message || 'The invitation could not be sent.';

			// The panel's own row errors are local to it, so use the panel notice.
			registry
				.dispatch( CORE_UI )
				.setValue( USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY, {
					type: NOTICE_TYPES.ERROR,
					text: message,
				} );

			throw new Error( message );
		}

		return { userID, invited: true };
	},
	async searchCommands( { registry, search } ) {
		await registry
			.resolveSelect( CORE_SITE )
			.getEligibleSubscribers( { search } );

		const users: EligibleSubscriber[] =
			registry.select( CORE_SITE ).getEligibleSubscribers( { search } )
				?.users || [];

		return users
			.filter( ( { invited } ) => ! invited )
			.map( ( { id, name, email, role } ) => ( {
				id: String( id ),
				label: sprintf(
					/* translators: %s: Name of the user to invite. */
					__( 'Manage email reports: Invite %s', 'google-site-kit' ),
					name
				),
				keywords: [ email, role ].filter( Boolean ),
				input: { userID: Number( id ) },
			} ) );
	},
};
