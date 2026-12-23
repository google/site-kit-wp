/**
 * Email reporting actions.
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
import { getQueryArg } from '@wordpress/url';

/**
 * Internal dependencies
 */
import { type Registry } from 'googlesitekit-data';
import { USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY } from '@/js/components/email-reporting/constants';
import { NOTICE_TYPES } from '@/js/components/Notice/constants';
import { SITE_KIT_VIEW_ONLY_CONTEXTS } from '@/js/googlesitekit/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { trackEvent } from '@/js/util';

/**
 * Sends a user an invitation to subscribe to email reports, as the panel's
 * "Send invite" button does.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry    Data registry.
 * @param {number} userID      ID of the user to invite.
 * @param {string} viewContext View context.
 * @return {Promise<Object>} Object with `error`, if the invitation failed.
 */
export async function inviteEmailReportsSubscriber(
	registry: Registry,
	userID: number,
	viewContext: string
): Promise< { error?: { message?: string } } > {
	trackEvent(
		`${ viewContext }_email_reports_user_settings-sidebar`,
		'send_invite'
	);

	const { error } = await registry.dispatch( CORE_SITE ).inviteUser( userID );

	return { error };
}

/**
 * Subscribes the current user to email reports and sets the panel notice.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry    Data registry.
 * @param {string} viewContext View context.
 * @return {Promise<Object>} Object with `error`, if the save failed.
 */
export async function subscribeToEmailReports(
	registry: Registry,
	viewContext: string
): Promise< { error?: unknown } > {
	const frequency = registry.select( CORE_USER ).getEmailReportingFrequency();

	const { error } = await registry
		.dispatch( CORE_USER )
		.saveEmailReportingSettings( { subscribed: true } );

	trackEvent(
		`${ viewContext }_email_reports_user_settings-sidebar`,
		'subscribe',
		frequency
	);

	const notice = error
		? {
				type: NOTICE_TYPES.ERROR,
				text:
					error?.message ||
					__( 'An error occurred.', 'google-site-kit' ),
		  }
		: {
				type: NOTICE_TYPES.SUCCESS,
				title: __(
					'You’ve successfully subscribed to email reports!',
					'google-site-kit'
				),
				text: __(
					'Look for a confirmation email in your inbox. If you don’t see it, check your spam folder.',
					'google-site-kit'
				),
		  };

	registry
		.dispatch( CORE_UI )
		.setValue( USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY, notice );

	return { error };
}

/**
 * Unsubscribes the current user from email reports and sets the panel notice.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry    Data registry.
 * @param {string} viewContext View context.
 * @return {Promise<Object>} Object with `error`, if the save failed.
 */
export async function unsubscribeFromEmailReports(
	registry: Registry,
	viewContext: string
): Promise< { error?: unknown } > {
	const { error } = await registry
		.dispatch( CORE_USER )
		.saveEmailReportingSettings( { subscribed: false } );

	trackEvent(
		`${ viewContext }_email_reports_user_settings-sidebar`,
		'unsubscribe'
	);

	const notice = error
		? {
				type: NOTICE_TYPES.ERROR,
				text:
					error?.message ||
					__( 'An error occurred.', 'google-site-kit' ),
		  }
		: {
				type: NOTICE_TYPES.INFO_ALT_2,
				text: __(
					'You’ve unsubscribed from email reports',
					'google-site-kit'
				),
		  };

	registry
		.dispatch( CORE_UI )
		.setValue( USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY, notice );

	return { error };
}

/**
 * Returns a function that checks if email reports are available to the current user.
 *
 * Mirrors the availability of the "Manage email reports" item in the features menu.
 *
 * @since n.e.x.t
 *
 * @return {function(Object, string): Promise<boolean>} Whether email reports are available.
 */
export function requireEmailReportsAvailable() {
	return async (
		registry: Registry,
		viewContext: string
	): Promise< boolean > => {
		if ( SITE_KIT_VIEW_ONLY_CONTEXTS.includes( viewContext ) ) {
			await Promise.all( [
				registry.resolveSelect( CORE_MODULES ).getModules(),
				registry.resolveSelect( CORE_USER ).getCapabilities(),
			] );

			const viewable: string[] =
				registry.select( CORE_USER ).getViewableModules() ?? [];

			return (
				viewable.includes( 'analytics-4' ) ||
				viewable.includes( 'search-console' )
			);
		}

		return getQueryArg( global.location.href, 'showProgress' ) !== 'true';
	};
}
