/**
 * The run's InstaWP site: the shared context for the tools that change it,
 * its feature flags and its magic login links.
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
 * External dependencies
 */
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Internal dependencies
 */
import { LOG_DIR, fail, privateDir, siteSecrets } from './config.js';
import { findValue, instawpCli, parseJSON } from './instawp.js';
import { throwIfCancelled } from './process.js';

const TESTER_OPTION = 'googlesitekittester_settings';

/**
 * Returns sk-qa-<date>-<time> from a run ID like 20261210-221500-rrm-newsletter,
 * plus a short suffix so runs started in the same second get different sites.
 *
 * @since n.e.x.t
 *
 * @param {string} runID The run's ID.
 * @return {string} The InstaWP site name.
 */
export function siteNameFor( runID ) {
	const stamp = runID.split( '-' ).slice( 0, 2 ).join( '-' );

	const suffix = createHash( 'sha1' )
		.update( runID )
		.digest( 'hex' )
		.slice( 0, 4 );

	return `sk-qa-${ stamp }-${ suffix }`;
}

/**
 * Returns what the site tools share: the InstaWP CLI, logging to the run's
 * log file, the site's name, cancellation and progress.
 *
 * @since n.e.x.t
 *
 * @param {Object}      run                The current run.
 * @param {Object}      [options]          Options.
 * @param {AbortSignal} [options.signal]   Cancels the work.
 * @param {Function}    [options.progress] Reports progress to the client.
 * @return {Object} The context: { instawp, siteName, signal, progress, failWithLog }.
 */
export function siteContext( run, { signal, progress = () => {} } = {} ) {
	const { token } = siteSecrets();

	privateDir( LOG_DIR );

	const logFile = join( LOG_DIR, `${ run.id }.log` );
	const logExists = existsSync( logFile );

	if ( ! logExists ) {
		writeFileSync( logFile, '' );
		chmodSync( logFile, 0o600 );
	}

	return {
		instawp: instawpCli( token, logFile ),
		siteName: run.site?.name || siteNameFor( run.id ),
		signal,
		progress,
		failWithLog( message ) {
			return fail(
				`${ message } The InstaWP CLI's output is in ${ logFile }.`
			);
		},
	};
}

/**
 * Sets one key of the Tester's settings option. The option's registered
 * default holds every key, so "patch update" works on a fresh site; "patch
 * insert" covers a Tester without that key in its default.
 *
 * @since n.e.x.t
 *
 * @param {Object}        context What the site tools share.
 * @param {string}        key     The key to set.
 * @param {string}        value   The value to set it to.
 * @param {Array<string>} [extra] More arguments for `wp option patch`.
 */
async function setTesterSetting( context, key, value, extra = [] ) {
	const { instawp, siteName, signal, failWithLog } = context;

	for ( const action of [ 'update', 'insert' ] ) {
		const result = await instawp(
			[
				'wp',
				siteName,
				'option',
				'patch',
				action,
				TESTER_OPTION,
				key,
				value,
				...extra,
			],
			{ signal }
		);

		throwIfCancelled( signal );

		if ( result.code === 0 ) {
			return;
		}
	}

	failWithLog( `Setting the Tester's ${ key } failed.` );
}

/**
 * Sets the Tester's enabled feature flags to exactly these, and checks that
 * Site Kit has each of them on. Flags Site Kit turns on by itself stay on.
 *
 * @since n.e.x.t
 *
 * @param {Object}        context What the site tools share.
 * @param {Array<string>} flags   The feature flags to have on.
 */
export async function setFeatureFlags( context, flags ) {
	const enabledFlags = JSON.stringify( flags );

	const message = flags.length
		? `Turning on feature flags: ${ flags.join( ', ' ) }`
		: 'Turning off the Tester feature flags.';

	const { instawp, siteName, signal, progress, failWithLog } = context;

	progress( message );

	// Only enable checked: flags Site Kit already turns on stay on.
	await setTesterSetting( context, 'enabled_feature_flags', enabledFlags, [
		'--format=json',
	] );

	await setTesterSetting(
		context,
		'force_enabled_feature_flags',
		'override_if_not_enabled'
	);

	for ( const flag of flags ) {
		const checked = await instawp(
			[
				'wp',
				siteName,
				'eval',
				`echo wp_json_encode( \\Google\\Site_Kit\\Core\\Util\\Feature_Flags::enabled( '${ flag }' ) );`,
			],
			{ signal }
		);

		throwIfCancelled( signal );

		const isOn = /true/.test( checked.stdout );

		if ( ! isOn ) {
			failWithLog(
				`The feature flag ${ flag } is still off after setting it. Check that this Site Kit build has it.`
			);
		}
	}
}

/**
 * Gets a new one-time magic login link for the site's WordPress admin. Never
 * show it to the agent.
 *
 * @since n.e.x.t
 *
 * @param {Object} context What the site tools share.
 * @return {Promise<string>} The magic login link.
 */
export async function magicLoginURL( context ) {
	const { instawp, siteName, signal, failWithLog } = context;

	const opened = await instawp( [ 'open', siteName, '--magic', '--print' ], {
		signal,
		secret: true,
	} );

	throwIfCancelled( signal );

	let magicURL = opened.stdout.match( /https?:\/\/\S+/g )?.pop() || '';

	if ( ! magicURL ) {
		const creds = await instawp( [ 'sites', 'creds', siteName, '--json' ], {
			signal,
			secret: true,
		} );

		throwIfCancelled( signal );

		const credsData = parseJSON( creds.stdout );

		magicURL = findValue( credsData, [
			'magic_login_url',
			'magic_login',
			'magic_url',
			'magicLoginUrl',
		] );
	}

	const isURL = /^https?:\/\//.test( magicURL || '' );

	if ( ! isURL ) {
		failWithLog( 'Could not get a magic login link from the InstaWP CLI.' );
	}

	return magicURL;
}
