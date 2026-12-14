/**
 * The `open_chrome` tool.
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
import { profileSession } from '../lib/chrome.js';
import { showChrome } from '../lib/config.js';
import {
	changeChrome,
	closeOpenChrome,
	launchProfile,
	requireNoPreparation,
} from './profiles.js';
import { requireRun, requireText, save, text } from './utils.js';

/**
 * Opens the QA Chrome as a profile, closing the one that is open. A profile
 * that was never prepared is created with no Google account.
 *
 * @since n.e.x.t
 *
 * @param {Object} input The tool input.
 * @return {Promise<string>} Which profile is open and what to do next.
 */
async function run( input ) {
	const current = requireRun();

	requireNoPreparation();

	const name = requireText( input.profile, 'profile' );

	// Check the name before closing anything.
	profileSession( current.id, name );

	const profile = current.profiles[ name ] || {
		account: null,
		google: false,
		siteSignedIn: false,
		createdAt: new Date().toISOString(),
	};

	const url =
		profile.siteSignedIn && current.site
			? `${ current.site.url }/wp-admin/`
			: 'about:blank';

	await changeChrome( async () => {
		await closeOpenChrome( current );

		const headless = ! showChrome();

		await launchProfile( current, name, url, {
			headless,
			forAgent: true,
		} );
	} );

	// Recorded only once Chrome has opened.
	current.profiles[ name ] = profile;
	current.chrome = name;

	save( current );

	const lines = [
		`Chrome is open as ${ name } (${
			profile.google ? 'signed in to Google' : 'no Google account'
		}).`,
	];

	if ( profile.siteSignedIn ) {
		lines.push(
			"It was signed in to the site's WordPress admin before. If it shows the WordPress login screen, call sign_in_to_site."
		);
	} else if ( current.site ) {
		lines.push( 'Next: sign_in_to_site.' );
	}

	return lines.join( '\n' );
}

export default {
	name: 'open_chrome',
	description:
		"Open the run's Chrome as a profile, closing the Chrome that is open. A prepared profile is signed in to its Google account; any other name opens a new profile with no Google account. The browser tools work with whichever Chrome is open.",
	inputSchema: {
		type: 'object',
		properties: {
			profile: text(
				'The profile name, for example main. Up to 20 lowercase letters, numbers and hyphens.'
			),
		},
		required: [ 'profile' ],
		additionalProperties: false,
	},
	run,
};
