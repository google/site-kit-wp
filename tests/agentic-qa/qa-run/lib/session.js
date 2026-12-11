/**
 * The port of the QA Chrome the agent is using, shared between the two MCP
 * servers of one agent session.
 *
 * Chrome picks its own free port each time it starts, so qa-run (which starts
 * it) writes the port to a small file, and qa-browser's relay reads it. The
 * two servers find the same file because the same agent process starts both:
 * the file is named after that process, or after SITE_KIT_QA_SESSION if set.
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
	return chosen && NAME_PATTERN.test( chosen )
		? chosen
		: String( process.ppid );
}

/**
 * Returns the path of this agent session's file.
 *
 * @since n.e.x.t
 *
 * @return {string} The file's path.
 */
function sessionFile() {
	return join( SESSIONS_DIR, `${ sessionKey() }.json` );
}

/**
 * Shares the port of the QA Chrome the agent should use, or clears it.
 *
 * @since n.e.x.t
 *
 * @param {?number} port The Chrome's debugging port, or null for none.
 */
export function publishChrome( port ) {
	if ( port === null ) {
		rmSync( sessionFile(), { force: true } );
		return;
	}
	privateDir( QA_HOME );
	mkdirSync( SESSIONS_DIR, { recursive: true } );
	writeFileSync(
		sessionFile(),
		JSON.stringify( { port, server: process.pid } )
	);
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
		const { port } = JSON.parse( readFileSync( sessionFile(), 'utf8' ) );
		return Number.isInteger( port ) ? port : null;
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
	if ( ! existsSync( SESSIONS_DIR ) ) {
		return;
	}
	for ( const name of readdirSync( SESSIONS_DIR ) ) {
		const file = join( SESSIONS_DIR, name );
		try {
			const { server } = JSON.parse( readFileSync( file, 'utf8' ) );
			process.kill( server, 0 );
		} catch ( error ) {
			if ( error.code !== 'EPERM' ) {
				rmSync( file, { force: true } );
			}
		}
	}
}
