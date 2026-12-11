/**
 * Internal dependencies
 */
import { deleteProfile, profileSession, watchChrome } from '../lib/chrome.js';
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
 * person quits it, giving up after the deadline or when cancelled.
 *
 * @since n.e.x.t
 *
 * @param {Object}      current        The current run.
 * @param {string}      name           The profile name.
 * @param {AbortSignal} signal         Cancels the wait.
 * @param {Function}    reportProgress Reports progress to the client.
 * @return {Promise<{google: boolean}>} Whether Chrome was signed in to Google.
 */
async function waitForSignIn( current, name, signal, reportProgress ) {
	const session = profileSession( current.id, name );
	let seenGoogle = false;
	// Cancelled by the client (signal), by finish_run (controller), or when
	// time is up (deadline).
	const controller = new AbortController();
	const deadline = AbortSignal.timeout( DEADLINE_MS );
	const cancelled = AbortSignal.any(
		[ controller.signal, deadline, signal ].filter( Boolean )
	);

	const preparation = ( async () => {
		const { port } = await changeChrome( async () => {
			await closeOpenChrome( current );
			return launchProfile( current, name );
		} );
		reportProgress(
			'Chrome is open at Google sign-in. Waiting for the person to sign in and quit Chrome.'
		);
		let ticks = 0;
		// Check often: a person may quit Chrome soon after signing in.
		return watchChrome( session, port, {
			signal: cancelled,
			interval: 1000,
			onTick: ( { google } ) => {
				seenGoogle = google;
				ticks++;
				// Every ten seconds, so the client knows the call is alive.
				if ( ticks % 10 === 0 ) {
					reportProgress(
						google
							? 'Signed in to Google. Waiting for the person to quit Chrome.'
							: `Still waiting for the Google sign-in (${ ticks } s).`
					);
				}
			},
		} );
	} )();
	state.preparation = { controller, done: preparation.catch( () => {} ) };

	try {
		return await preparation;
	} catch ( error ) {
		// Out of time, but signed in: Chrome is closed now, so keep the profile.
		if ( deadline.aborted && seenGoogle ) {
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
		return `Chrome was closed without signing in to Google. Profile ${ name } was not kept.`;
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
		"Open Chrome for a new profile at Google's sign-in page and wait until the person signs in and quits Chrome (or closes its window). Only call it after the person has confirmed they are ready, as the qa-journey skill describes. Closes any QA Chrome that is open.",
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
