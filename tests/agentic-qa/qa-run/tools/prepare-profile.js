/**
 * The `prepare_profile` tool.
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
	deleteProfile,
	profileSession,
	profileSignedIn,
	waitForQuit,
} from '../lib/chrome.js';
import {
	changeChrome,
	closeOpenChrome,
	launchProfile,
	requireNoPreparation,
} from './profiles.js';
import { fail, requireRun, requireText, save, state, text } from './utils.js';

// How long to wait for the person to sign in and quit Chrome. Keep it below
// the tool timeout the manifests set (20 minutes or more), so the agent gets
// this tool's reason rather than a timeout.
const DEADLINE_MS = 18 * 60 * 1000;

/**
 * Opens Chrome for a profile at Google's sign-in page and waits until the
 * person quits it, giving up after the deadline or when cancelled, then checks
 * whether the profile signed in to Google.
 *
 * Chrome opens without its remote debugging port, since Google refuses
 * sign-ins in a Chrome that has it open. So nothing can see the sign-in while
 * it happens, and closing the window is not enough on macOS: the person must
 * quit Chrome.
 *
 * @since n.e.x.t
 *
 * @param {Object}      current        The current run.
 * @param {string}      name           The profile name.
 * @param {AbortSignal} signal         Cancels the wait.
 * @param {Function}    reportProgress Reports progress to the client.
 * @return {Promise<{google: boolean}>} Whether the profile is signed in to Google.
 */
async function waitForSignIn( current, name, signal, reportProgress ) {
	const session = profileSession( current.id, name );

	// Cancelled by the client (signal), by finish_run (controller), or when
	// time is up (deadline).
	const controller = new AbortController();
	const deadline = AbortSignal.timeout( DEADLINE_MS );
	const signals = [ controller.signal, deadline, signal ].filter( Boolean );
	const cancelled = AbortSignal.any( signals );

	const preparation = ( async () => {
		await changeChrome( async () => {
			await closeOpenChrome( current );

			return launchProfile( current, name, undefined, {
				debugging: false,
			} );
		} );

		reportProgress(
			'Chrome is open at Google sign-in. Waiting for the person to sign in and quit Chrome.'
		);

		let ticks = 0;

		await waitForQuit( session, {
			signal: cancelled,
			onTick: () => {
				ticks++;

				// Every ten seconds, so the client knows the call is alive.
				if ( ticks % 10 === 0 ) {
					reportProgress(
						`Waiting for the person to sign in and quit Chrome (${ ticks } s).`
					);
				}
			},
		} );
	} )();

	state.preparation = { controller, done: preparation.catch( () => {} ) };

	try {
		await preparation;
	} catch ( error ) {
		// Out of time: Chrome is closed now, so keep the profile if it signed in.
		const keepProfile =
			deadline.aborted && ( await profileSignedIn( session ) );

		if ( keepProfile ) {
			return { google: true };
		}

		return fail(
			deadline.aborted
				? 'Chrome was not signed in to Google and quit in time.'
				: error.message
		);
	} finally {
		state.preparation = null;
	}

	return { google: await profileSignedIn( session ) };
}

/**
 * Opens Chrome for a new profile at Google's sign-in page and waits for the
 * person to sign in and quit Chrome. Only call it once the person has
 * confirmed they are ready.
 *
 * @since n.e.x.t
 *
 * @param {Object}      input                    The tool input.
 * @param {Object}      [options]                Options.
 * @param {Function}    [options.reportProgress] Reports progress to the client.
 * @param {AbortSignal} [options.signal]         Cancels the wait.
 * @return {Promise<string>} Whether the profile is ready, for the agent.
 */
async function run( input, { reportProgress = () => {}, signal } = {} ) {
	const current = requireRun();

	requireNoPreparation();

	const name = requireText( input.name, 'name' );

	requireText( input.account, 'account' );

	// Check the name before asking anyone.
	profileSession( current.id, name );

	const existing = current.profiles[ name ];

	if ( existing?.google ) {
		fail(
			`Profile ${ name } is already signed in to Google. Use open_chrome to open it.`
		);
	}

	const session = profileSession( current.id, name );

	let google = false;

	try {
		( { google } = await waitForSignIn(
			current,
			name,
			signal,
			reportProgress
		) );
	} finally {
		// A new profile that did not sign in is not kept.
		if ( ! google && ! existing ) {
			deleteProfile( session );
		}
	}

	if ( ! google ) {
		return `Chrome was quit without signing in to Google. Profile ${ name } was not kept.`;
	}

	current.profiles[ name ] = {
		...existing,
		account: input.account.trim(),
		google: true,
		siteSignedIn: existing?.siteSignedIn || false,
		createdAt: existing?.createdAt || new Date().toISOString(),
	};

	save( current );

	return `Signed in. Profile ${ name } is ready: call open_chrome to use it.`;
}

export default {
	name: 'prepare_profile',
	description:
		"Open Chrome for a new profile at Google's sign-in page and wait until the person signs in and quits Chrome. Only call it after the person has confirmed they are ready, as the qa-journey skill describes. Closes any QA Chrome that is open.",
	inputSchema: {
		type: 'object',
		properties: {
			name: text(
				'The profile name: up to 20 lowercase letters, numbers and hyphens, for example main.'
			),
			account: text(
				'What the Google account must be able to do, as the journey says, completing "Sign in with a Google account that …". For example: can create Reader Revenue Manager publications.'
			),
		},
		required: [ 'name', 'account' ],
		additionalProperties: false,
	},
	run,
};
