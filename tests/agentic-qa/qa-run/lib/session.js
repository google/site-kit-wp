/**
 * The port of the QA Chrome the agent is using, shared between the two MCP
 * servers of one agent session.
 *
 * Chrome picks its own free port each time it starts, so qa-run (which starts
 * it) writes the port to a small file, and qa-browser's relay reads it. The
 * two servers find the same file because the same agent process starts both:
 * the file is named after that process, or after SITE_KIT_QA_SESSION if set.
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
import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

/**
 * Internal dependencies
 */
import { NAME_PATTERN, QA_HOME, envValue, privateDir } from './config.js';

const SESSIONS_DIR = join( QA_HOME, 'sessions' );

/**
 * Returns this agent session's name: SITE_KIT_QA_SESSION, or the ID of the
 * process that started this server.
 *
 * @since n.e.x.t
 *
 * @return {string} The session name.
 */
export function sessionKey() {
	const chosen = envValue( 'SITE_KIT_QA_SESSION' );
	const isNamed = chosen && NAME_PATTERN.test( chosen );

	return isNamed ? chosen : String( process.ppid );
}

/**
 * Returns the path of this agent session's file.
 *
 * @since n.e.x.t
 *
 * @return {string} The file's path.
 */
function sessionFile() {
	const key = sessionKey();

	return join( SESSIONS_DIR, `${ key }.json` );
}

/**
 * Shares the port of the QA Chrome the agent should use, or clears it.
 *
 * @since n.e.x.t
 *
 * @param {?number} port The Chrome's debugging port, or null for none.
 */
export function publishChrome( port ) {
	const file = sessionFile();

	if ( port === null ) {
		rmSync( file, { force: true } );

		return;
	}

	privateDir( QA_HOME );
	mkdirSync( SESSIONS_DIR, { recursive: true } );

	const contents = JSON.stringify( { port, server: process.pid } );

	writeFileSync( file, contents );
}

/**
 * Returns the port of the QA Chrome the agent should use, if one is open.
 *
 * @since n.e.x.t
 *
 * @return {?number} The Chrome's debugging port, or null.
 */
export function publishedChromePort() {
	try {
		const file = sessionFile();
		const text = readFileSync( file, 'utf8' );

		const { port } = JSON.parse( text );

		const isPort = Number.isInteger( port );

		return isPort ? port : null;
	} catch {
		return null;
	}
}

/**
 * Deletes session files left by qa-run servers that are no longer running.
 *
 * @since n.e.x.t
 */
export function sweepSessions() {
	const exists = existsSync( SESSIONS_DIR );

	if ( ! exists ) {
		return;
	}

	const names = readdirSync( SESSIONS_DIR );

	for ( const name of names ) {
		const file = join( SESSIONS_DIR, name );

		try {
			const text = readFileSync( file, 'utf8' );

			const { server } = JSON.parse( text );

			process.kill( server, 0 );
		} catch ( error ) {
			if ( error.code !== 'EPERM' ) {
				rmSync( file, { force: true } );
			}
		}
	}
}
