/**
 * The `sign_in_to_site` tool.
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
import {
	closeTab,
	debuggerUp,
	followLoginLink,
	listPages,
	openTab,
} from '../lib/chrome.js';
import { magicLoginURL, siteContext } from '../lib/site.js';
import { requireNoPreparation } from './profiles.js';
import { NO_INPUT, fail, requireRun, save } from './utils.js';

/**
 * Signs the open Chrome in to the site's WordPress admin account with a new
 * magic login link, and closes the tabs that were open before.
 *
 * @since n.e.x.t
 *
 * @param {Object}      input            The tool input (none).
 * @param {Object}      [options]        Options.
 * @param {AbortSignal} [options.signal] Cancels the call.
 * @return {Promise<string>} The confirmation message.
 */
async function run( input, { signal } = {} ) {
	const current = requireRun();

	requireNoPreparation();

	if ( ! current.site ) {
		fail( 'This run has no site yet. Call create_site first.' );
	}

	const chromeOpen = current.chrome && ( await debuggerUp( current.port ) );

	if ( ! chromeOpen ) {
		fail( 'No QA Chrome is open. Call open_chrome first.' );
	}

	const context = siteContext( current, { signal } );
	const url = await magicLoginURL( context );

	let tab;

	try {
		const oldPages = await listPages( current.port );

		tab = await openTab( current.port, url );

		const closing = oldPages.map( ( page ) =>
			closeTab( current.port, page.id )
		);

		await Promise.all( closing );
	} catch {
		// Never pass the error on: it could include the login link.
		fail(
			'Could not open the login link in the QA Chrome. Call open_chrome and try again.'
		);
	}

	// Waits for the link to sign in and checks the tab is in the WordPress
	// admin; its errors never include the link.
	await followLoginLink( current.port, tab.id, url, current.site.url );

	current.profiles[ current.chrome ].siteSignedIn = true;

	save( current );

	return `Signed in to the site's WordPress admin as profile ${ current.chrome }.`;
}

export default {
	name: 'sign_in_to_site',
	description:
		"Sign the open Chrome in to the site's WordPress admin account with a one-time login link. Needed once per profile.",
	inputSchema: NO_INPUT,
	run,
};
