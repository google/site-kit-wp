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
	if ( ! current.chrome || ! ( await debuggerUp( current.port ) ) ) {
		fail( 'No QA Chrome is open. Call open_chrome first.' );
	}

	const url = await magicLoginURL( siteContext( current, { signal } ) );
	let tab;
	try {
		const oldPages = await listPages( current.port );
		tab = await openTab( current.port, url );
		await Promise.all(
			oldPages.map( ( page ) => closeTab( current.port, page.id ) )
		);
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
