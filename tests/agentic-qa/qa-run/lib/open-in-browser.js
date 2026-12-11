/**
 * Open a file in the user's default web browser.
 *
 * Tools like Storybook hand an http:// address to the system's opener, which
 * always picks the default browser. A report is a file, and the opener would
 * give a file:// address to whatever app handles .html files (sometimes an
 * editor), so this asks for the default web browser first where it can:
 *
 * - macOS: the app registered for https:// links, via open -b.
 * - Linux: the desktop entry xdg-settings reports, via gtk-launch, falling
 *   back to xdg-open.
 * - Windows: start.
 */

/**
 * External dependencies
 */
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/**
 * Internal dependencies
 */
import { findOnPath } from './config.js';
import { runProgram } from './process.js';

/**
 * Starts an opener without waiting for it: on Linux it can run the browser
 * itself and keep running until the browser quits. A launch failure, or an
 * opener that fails within a few seconds, is an error.
 *
 * @since n.e.x.t
 *
 * @param {string}   command The opener program.
 * @param {string[]} args    Its arguments.
 * @return {Promise<void>} Resolves once the opener has started and not failed.
 */
function launch( command, args ) {
	return new Promise( ( resolve, reject ) => {
		const child = spawn( command, args, {
			detached: true,
			stdio: 'ignore',
		} );
		const timer = setTimeout( () => {
			child.unref();
			resolve();
		}, 3000 );
		child.on( 'error', ( error ) => {
			clearTimeout( timer );
			reject( error );
		} );
		child.on( 'exit', ( code ) => {
			clearTimeout( timer );
			if ( code === 0 || code === null ) {
				resolve();
			} else {
				reject( new Error( `${ command } exited with ${ code }` ) );
			}
		} );
	} );
}

/**
 * Gets the bundle ID of the macOS app registered for https:// (or http://)
 * links.
 *
 * @since n.e.x.t
 *
 * @return {Promise<string|null>} The bundle ID, or null if none is registered.
 */
async function macBrowserBundleID() {
	const { code, stdout } = await runProgram( 'plutil', [
		'-convert',
		'json',
		'-o',
		'-',
		`${ process.env.HOME }/Library/Preferences/com.apple.LaunchServices/com.apple.launchservices.secure.plist`,
	] );
	if ( code !== 0 ) {
		return null;
	}
	try {
		const handlers = JSON.parse( stdout ).LSHandlers || [];
		const handler =
			handlers.find(
				( entry ) => entry.LSHandlerURLScheme === 'https'
			) ||
			handlers.find( ( entry ) => entry.LSHandlerURLScheme === 'http' );
		return handler?.LSHandlerRoleAll || null;
	} catch {
		return null;
	}
}

/**
 * Gets the command that opens an address in the default web browser on Linux.
 *
 * @since n.e.x.t
 *
 * @param {string} url The address to open.
 * @return {Promise<Array>} The program and its arguments.
 */
async function linuxBrowserCommand( url ) {
	if ( findOnPath( 'xdg-settings' ) && findOnPath( 'gtk-launch' ) ) {
		const { code, stdout } = await runProgram( 'xdg-settings', [
			'get',
			'default-web-browser',
		] );
		const desktopEntry = stdout.trim();
		if ( code === 0 && /^[\w.-]+\.desktop$/.test( desktopEntry ) ) {
			return [ 'gtk-launch', [ desktopEntry, url ] ];
		}
	}
	return [ 'xdg-open', [ url ] ];
}

/**
 * Opens a file in the user's default web browser.
 *
 * @since n.e.x.t
 *
 * @param {string} path The file to open.
 * @return {Promise<void>} Resolves once the browser has been started.
 */
export async function openInBrowser( path ) {
	const url = pathToFileURL( path ).href;

	let command;
	if ( process.platform === 'darwin' ) {
		// Safari is the default when nothing else is registered. For Chrome and
		// Chromium, -n starts the user's own Chrome (which hands the address to
		// a running one) rather than letting macOS pick a running QA Chrome.
		const bundleID = ( await macBrowserBundleID() ) || 'com.apple.Safari';
		const chromium = /^(com\.google\.chrome|org\.chromium)/i.test(
			bundleID
		);
		command = [
			'open',
			[ ...( chromium ? [ '-n' ] : [] ), '-b', bundleID, url ],
		];
	} else if ( process.platform === 'win32' ) {
		command = [ 'cmd', [ '/c', 'start', '""', url ] ];
	} else {
		command = await linuxBrowserCommand( url );
	}

	await launch( ...command );
}
