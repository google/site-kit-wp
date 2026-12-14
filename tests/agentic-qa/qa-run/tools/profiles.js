/**
 * Helpers shared by the tools that open and close the run's Chrome profiles.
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
import { closeChrome, launchChrome, profileSession } from '../lib/chrome.js';
import { publishChrome } from '../lib/session.js';
import { fail, save, state } from './utils.js';

/**
 * Fails while prepare_profile is waiting for the person, since only one
 * Chrome can be open.
 *
 * @since n.e.x.t
 */
export function requireNoPreparation() {
	if ( state.preparation ) {
		fail(
			'prepare_profile is still waiting for the person to sign in and quit Chrome. Wait for it to finish.'
		);
	}
}

/**
 * Runs a change to the run's Chrome (opening, preparing) with nothing else
 * changing it at the same time. finish_run waits for it.
 *
 * @since n.e.x.t
 *
 * @param {Function} change The change, returning a promise.
 * @return {Promise<*>} What the change returns.
 */
export async function changeChrome( change ) {
	if ( state.chromeBusy ) {
		fail(
			'Another call is still opening or closing Chrome. Wait for it to finish, then try again.'
		);
	}

	const running = change();

	state.chromeBusy = { done: running.catch( () => {} ) };

	try {
		return await running;
	} finally {
		state.chromeBusy = null;
	}
}

/**
 * Opens Chrome for one of the run's profiles, remembering its session so
 * finish_run closes and deletes exactly the profiles this run made.
 *
 * With `forAgent`, it becomes the agent's Chrome: its port is kept on the run
 * and shared with qa-browser, whose relay then sends the browser tools to it.
 *
 * @since n.e.x.t
 *
 * @param {Object}  run                 The current run.
 * @param {string}  name                The profile name.
 * @param {string}  [url]               The page to open; Google's sign-in page by default.
 * @param {Object}  [options]           Options.
 * @param {boolean} [options.headless]  Whether to run Chrome without a window.
 * @param {boolean} [options.forAgent]  Whether the browser tools should use it.
 * @param {boolean} [options.debugging] Whether to open the remote debugging port.
 * @return {Promise<{session: string, port: number}>} The Chrome session name and debugging port.
 */
export async function launchProfile(
	run,
	name,
	url,
	{ headless, forAgent = false, debugging = true } = {}
) {
	const session = profileSession( run.id, name );
	const known = run.sessions.includes( session );

	if ( ! known ) {
		run.sessions.push( session );
		save( run );
	}

	const { port } = await launchChrome( session, url, {
		headless,
		debugging,
	} );

	if ( forAgent ) {
		run.port = port;

		publishChrome( port );
		save( run );
	}

	return { session, port };
}

/**
 * Quits the run's open Chrome, if any, keeping its profile.
 *
 * @since n.e.x.t
 *
 * @param {Object} run The current run.
 * @return {Promise<void>} Resolves when Chrome has quit.
 */
export async function closeOpenChrome( run ) {
	if ( ! run.chrome ) {
		return;
	}

	const session = profileSession( run.id, run.chrome );

	await closeChrome( session );

	run.chrome = null;
	run.port = null;

	publishChrome( null );
	save( run );
}
