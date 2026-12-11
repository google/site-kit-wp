/**
 * Paths, settings and secrets shared by the qa-run tools and CLI.
 *
 * Settings come from environment variables named SITE_KIT_QA_*. Users can
 * export them however they like (a shell profile, or on the command line).
 * Claude Code passes its plugin settings in too, as SITE_KIT_QA_SETTING_* (so
 * an empty setting never hides an exported value).
 */

/**
 * External dependencies
 */
import { accessSync, chmodSync, constants, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

/**
 * Returns an environment variable's value, or '' if it is unset, empty, or an
 * unfilled ${...} placeholder from a platform's manifest.
 *
 * @since n.e.x.t
 *
 * @param {string} name The environment variable's name.
 * @return {string} The variable's value, or ''.
 */
export function envValue( name ) {
	const value = process.env[ name ] || '';
	return value.startsWith( '${' ) ? '' : value;
}

/**
 * The folder for everything the tools keep: runs (unless SITE_KIT_QA_WORKSPACE
 * says otherwise), Chrome profiles, InstaWP logs and the session files. It is
 * in the system's temporary folder (TMPDIR if set), never the home folder,
 * and only its owner can read it.
 */
export const QA_HOME = join( tmpdir(), 'site-kit-qa' );
export const PROFILES_DIR = join( QA_HOME, 'chrome-profiles' );
export const LOG_DIR = join( QA_HOME, 'logs' );

/**
 * Returns the workspace: run folders go in its runs/ folder, and the qa-browser
 * server runs there so Playwright saves screenshots and videos in the same place.
 *
 * SITE_KIT_QA_WORKSPACE if you set it, otherwise QA_HOME, in the system's
 * temporary folder, the same on every platform. Platforms start servers in
 * different folders (the project, or the plugin's own folder), and do not tell
 * them their own scratch folders, so neither is used. The system clears its
 * temporary folder from time to time, so set SITE_KIT_QA_WORKSPACE to keep runs.
 *
 * @since n.e.x.t
 *
 * @return {string} The workspace's absolute path.
 */
function workspace() {
	const chosen = envValue( 'SITE_KIT_QA_WORKSPACE' );
	return chosen ? resolve( chosen ) : QA_HOME;
}

export const WORKSPACE = workspace();

export const NAME_PATTERN = /^[A-Za-z0-9_-]+$/;
export const FLAG_PATTERN = /^[A-Za-z0-9_]+$/;

export class QaError extends Error {}

/**
 * Throws a QaError with the given message.
 *
 * @since n.e.x.t
 *
 * @param {string} message The error message.
 */
export function fail( message ) {
	throw new QaError( message );
}

/**
 * Checks whether the QA Chrome should show its window while the agent uses
 * it: SITE_KIT_QA_SHOW_CHROME=1. Otherwise it runs without a window after the
 * Google sign-in, so it never covers what the person is doing.
 *
 * @since n.e.x.t
 *
 * @return {boolean} Whether to show the window.
 */
export function showChrome() {
	return envValue( 'SITE_KIT_QA_SHOW_CHROME' ) === '1';
}

/**
 * Creates a private folder in QA_HOME (only you can read it).
 *
 * @since n.e.x.t
 *
 * @param {string} path The folder's path.
 * @return {string} The folder's path.
 */
export function privateDir( path ) {
	mkdirSync( path, { recursive: true } );
	chmodSync( QA_HOME, 0o700 );
	chmodSync( path, 0o700 );
	return path;
}

/**
 * Returns the full path of a program on PATH, or null.
 *
 * @since n.e.x.t
 *
 * @param {string} program The program's name.
 * @return {?string} The program's full path, or null if it is not on PATH.
 */
export function findOnPath( program ) {
	for ( const dir of ( process.env.PATH || '' ).split( delimiter ) ) {
		try {
			accessSync( join( dir, program ), constants.X_OK );
			return join( dir, program );
		} catch {
			// Not here.
		}
	}
	return null;
}

/**
 * Checks whether a program is on PATH.
 *
 * @since n.e.x.t
 *
 * @param {string} program The program's name.
 * @return {boolean} Whether the program is on PATH.
 */
function onPath( program ) {
	return Boolean( findOnPath( program ) );
}

/**
 * Stops early, with every problem listed, if something a run needs is missing.
 *
 * @since n.e.x.t
 */
export function checkRequirements() {
	const missing = [];
	if ( ! [ 'darwin', 'linux' ].includes( process.platform ) ) {
		missing.push( `macOS or Linux (this is ${ process.platform })` );
	}
	if ( ! onPath( 'ffmpeg' ) || ! onPath( 'ffprobe' ) ) {
		missing.push(
			'ffmpeg, for the run video and clips (macOS: brew install ffmpeg; Linux: your package manager)'
		);
	}
	if ( ! onPath( 'npx' ) ) {
		missing.push( 'npx, which comes with Node.js' );
	}
	if ( Number( process.versions.node.split( '.' )[ 0 ] ) < 22 ) {
		missing.push( `Node.js 22 or later (this is ${ process.version })` );
	}
	if ( missing.length ) {
		fail(
			`Some things a QA run needs are missing:\n${ missing
				.map( ( item ) => `- ${ item }` )
				.join( '\n' ) }`
		);
	}
}

/**
 * Returns a secret or setting: from Claude Code's plugin settings if set,
 * otherwise the exported SITE_KIT_QA_<name> variable.
 *
 * @since n.e.x.t
 *
 * @param {string} name The setting's name, without the SITE_KIT_QA_ prefix.
 * @return {string} The setting's value, or ''.
 */
function setting( name ) {
	return (
		envValue( `SITE_KIT_QA_SETTING_${ name }` ) ||
		envValue( `SITE_KIT_QA_${ name }` )
	);
}

/**
 * Returns the secrets create_site needs, checked.
 *
 * @since n.e.x.t
 *
 * @return {Object} The InstaWP token and the Site Kit and Tester zip addresses: { token, pluginURL, testerURL }.
 */
export function siteSecrets() {
	const token = setting( 'INSTAWP_TOKEN' );
	const pluginURL = setting( 'PLUGIN_ZIP_URL' );
	const testerURL = setting( 'TESTER_ZIP_URL' );

	/**
	 * Returns where to set a missing setting.
	 *
	 * @since n.e.x.t
	 *
	 * @param {string} name The setting's name, without the SITE_KIT_QA_ prefix.
	 * @return {string} How to set it.
	 */
	function where( name ) {
		return `Set it in the site-kit-agentic-qa plugin's settings (Claude Code: /plugin, then site-kit-agentic-qa, then Configure options), or export SITE_KIT_QA_${ name } before starting your agent.`;
	}
	if ( ! token ) {
		fail(
			`The InstaWP API token is not set. ${ where( 'INSTAWP_TOKEN' ) }`
		);
	}
	for ( const [ label, value, name ] of [
		[ 'The Site Kit zip address', pluginURL, 'PLUGIN_ZIP_URL' ],
		[ 'The Site Kit Tester zip address', testerURL, 'TESTER_ZIP_URL' ],
	] ) {
		if ( ! value.startsWith( 'https://' ) ) {
			fail(
				`${ label } is not set, or is not an https:// address. ${ where(
					name
				) }`
			);
		}
	}

	return { token, pluginURL, testerURL };
}
