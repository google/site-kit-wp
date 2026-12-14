/**
 * The InstaWP CLI (https://docs.instawp.com/cli/cli-overview), run with the
 * InstaWP token from the settings. Its output goes to a log file that the agent is
 * not allowed to read, never to the agent.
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
import { appendFileSync } from 'node:fs';

/**
 * Internal dependencies
 */
import { runProgram } from './process.js';

const CLI_PACKAGE = '@instawp/cli@0.0.1-beta.36';

/**
 * Returns the first string value found for any of the keys, anywhere in the
 * value, or an empty string.
 *
 * @since n.e.x.t
 *
 * @param {*}             value The value to search: an object, an array, or anything else.
 * @param {Array<string>} keys  The keys to look for.
 * @return {string} The first non-empty string value found, or ''.
 */
export function findValue( value, keys ) {
	const isArray = Array.isArray( value );

	if ( isArray ) {
		for ( const item of value ) {
			const found = findValue( item, keys );

			if ( found ) {
				return found;
			}
		}
	} else if ( value && typeof value === 'object' ) {
		for ( const key of keys ) {
			if ( typeof value[ key ] === 'string' && value[ key ] ) {
				return value[ key ];
			}
		}

		const children = Object.values( value );

		for ( const child of children ) {
			const found = findValue( child, keys );

			if ( found ) {
				return found;
			}
		}
	}

	return '';
}

/**
 * Parses JSON text, or returns null if it is not valid JSON.
 *
 * @since n.e.x.t
 *
 * @param {string} text The text to parse.
 * @return {*} The parsed value, or null.
 */
export function parseJSON( text ) {
	try {
		return JSON.parse( text );
	} catch {
		return null;
	}
}

/**
 * Returns a function that runs the InstaWP CLI.
 *
 * @since n.e.x.t
 *
 * @param {string} token   The InstaWP API token.
 * @param {string} logFile Where the CLI's output goes.
 * @return {Function} Runs the CLI with the given arguments: ( args, { signal, secret } ) => result.
 *         With secret, its standard output (a login link or credentials) is not logged.
 *         SITE_KIT_QA_INSTAWP_COMMAND replaces the CLI, for testing.
 */
export function instawpCli( token, logFile ) {
	const [ command, ...prefix ] = process.env.SITE_KIT_QA_INSTAWP_COMMAND
		? [ process.env.SITE_KIT_QA_INSTAWP_COMMAND ]
		: [ 'npx', '-y', CLI_PACKAGE ];

	return async ( args, { signal, secret = false } = {} ) => {
		const result = await runProgram( command, [ ...prefix, ...args ], {
			env: { INSTAWP_TOKEN: token, INSTAWP_NO_UPDATE_NOTIFIER: '1' },
			signal,
		} );

		appendFileSync(
			logFile,
			`$ instawp ${ args[ 0 ] } ${ args[ 1 ] ?? '' } (exit ${
				result.code
			})\n${ secret ? '(output not logged)' : result.stdout }\n${
				result.stderr
			}\n\n`
		);

		return result;
	};
}
