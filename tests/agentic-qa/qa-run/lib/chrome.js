/**
 * The QA Chrome: a normal Chrome window with its own profile and remote
 * debugging on 127.0.0.1, which the browser tools attach to.
 *
 * The run tools start it rather than Playwright, because Google often refuses
 * sign-ins in browsers that automation starts. Works on macOS and Linux. Each
 * session (a run ID and a profile name) has its own profile in the
 * chrome-profiles folder of QA_HOME, in the system's temporary folder.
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
import { execFileSync, spawn } from 'node:child_process';
import {
	accessSync,
	constants,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	realpathSync,
	rmSync,
	statSync,
	writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';

/**
 * Internal dependencies
 */
import { allowlistFlags } from './allowlist.js';
import {
	NAME_PATTERN,
	PROFILES_DIR,
	envValue,
	fail,
	findOnPath,
	privateDir,
} from './config.js';
import { runProgram, sleep } from './process.js';

const GOOGLE_SIGN_IN_URL =
	'https://accounts.google.com/ServiceLogin?continue=https://myaccount.google.com/';

const GOOGLE_SIGN_OUT_URL = 'https://accounts.google.com/Logout';
const PROFILE_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const SIGN_IN_COOKIES = new Set( [
	'SID',
	'__Secure-1PSID',
	'__Secure-3PSID',
] );

/**
 * Returns the address of Chrome's debugging endpoint on the port.
 *
 * @since n.e.x.t
 *
 * @param {number} port The remote debugging port.
 * @return {string} The endpoint's base URL.
 */
function endpoint( port ) {
	return `http://127.0.0.1:${ port }`;
}

/**
 * Returns the profile folder for a session, failing if the name is not allowed.
 *
 * @since n.e.x.t
 *
 * @param {string} session The session name.
 * @return {string} The path of the session's profile folder.
 */
export function profileDir( session ) {
	const allowed = NAME_PATTERN.test( session );

	if ( ! allowed ) {
		fail(
			`Chrome session names may only contain letters, numbers, hyphens and underscores: ${ session }`
		);
	}

	return join( PROFILES_DIR, session );
}

/**
 * Fetches JSON from one of Chrome's debugging endpoints.
 *
 * @since n.e.x.t
 *
 * @param {string} url               The address to fetch.
 * @param {Object} [options]         Request options.
 * @param {string} [options.method]  The HTTP method. Default 'GET'.
 * @param {number} [options.timeout] The timeout in milliseconds. Default 5000.
 * @return {Promise<*>} The parsed response.
 */
async function fetchJSON( url, { method = 'GET', timeout = 5000 } = {} ) {
	const signal = AbortSignal.timeout( timeout );
	const response = await fetch( url, { method, signal } );

	if ( ! response.ok ) {
		// Name the endpoint only: the query can hold a one-time login link.
		const { pathname } = new URL( url );

		throw new Error(
			`Chrome answered ${ response.status } to ${ pathname }`
		);
	}

	return response.json();
}

/**
 * Checks whether anything answers Chrome's debugging requests on the port.
 *
 * @since n.e.x.t
 *
 * @param {number} port The remote debugging port.
 * @return {Promise<boolean>} Whether Chrome's debugger answers.
 */
export async function debuggerUp( port ) {
	const versionURL = `${ endpoint( port ) }/json/version`;

	try {
		await fetchJSON( versionURL, { timeout: 2000 } );

		return true;
	} catch {
		return false;
	}
}

/**
 * Checks whether a path is an executable file.
 *
 * @since n.e.x.t
 *
 * @param {string} path The path to check.
 * @return {boolean} Whether the path is an executable file.
 */
function isExecutableFile( path ) {
	try {
		accessSync( path, constants.X_OK );

		return statSync( path ).isFile();
	} catch {
		return false;
	}
}

/**
 * Returns the executable inside a macOS .app bundle, for a path like
 * "/Applications/Google Chrome.app".
 *
 * @since n.e.x.t
 *
 * @param {string} path An executable or .app bundle path.
 * @return {string} The executable's path (the path itself if not a bundle).
 */
function appExecutable( path ) {
	const isBundle = path.replace( /\/+$/, '' ).endsWith( '.app' );

	if ( ! isBundle ) {
		return path;
	}

	const name = basename( path, '.app' );

	return join( path, 'Contents', 'MacOS', name );
}

/**
 * Detects Snap and Flatpak browsers. They run sandboxed, with their own
 * temporary folder, so they cannot use the QA profile folder and are refused with a clear
 * message rather than failing later. Ubuntu's chromium-browser is a script that
 * runs the snap.
 *
 * @since n.e.x.t
 *
 * @param {string} path The browser executable's path.
 * @return {boolean} Whether the browser is a Snap or Flatpak browser.
 */
function sandboxedBrowser( path ) {
	let real = path;

	try {
		real = realpathSync( path );
	} catch {
		// Use the path as given.
	}

	const inSandboxFolder = /^\/snap\/|\/flatpak\//.test( real );

	if ( inSandboxFolder ) {
		return true;
	}

	try {
		const head = readFileSync( real, { encoding: 'latin1' } ).slice(
			0,
			4096
		);

		return (
			head.startsWith( '#!' ) && /\/snap\/bin\/|flatpak run/.test( head )
		);
	} catch {
		return false;
	}
}

/**
 * Finds the Chrome executable: SITE_KIT_QA_CHROME_PATH if set, otherwise Google
 * Chrome (or Chromium on Linux) in its usual places.
 *
 * @since n.e.x.t
 *
 * @return {?string} The executable's path, or null if none was found.
 */
export function findChrome() {
	const found = findChromeCandidate();
	const sandboxed = found && sandboxedBrowser( found );

	if ( sandboxed ) {
		fail(
			`${ found } is a Snap or Flatpak browser, which cannot use the QA profile folder. Install Google Chrome from https://www.google.com/chrome/ (or a non-sandboxed Chromium) and, if needed, set SITE_KIT_QA_CHROME_PATH to it.`
		);
	}

	return found;
}

/**
 * Looks for a Chrome executable, without checking whether it is sandboxed.
 *
 * @since n.e.x.t
 *
 * @return {?string} The executable's path, or null if none was found.
 */
function findChromeCandidate() {
	const custom = envValue( 'SITE_KIT_QA_CHROME_PATH' );

	if ( custom ) {
		const executable = appExecutable( custom );
		const usable = isExecutableFile( executable );

		return usable ? executable : null;
	}

	const home = process.env.HOME || homedir();

	const candidates =
		process.platform === 'darwin'
			? [
					'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
					join(
						home,
						'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
					),
			  ]
			: [
					...[
						'google-chrome',
						'google-chrome-stable',
						'chromium',
						'chromium-browser',
					]
						.map( findOnPath )
						.filter( Boolean ),
					'/opt/google/chrome/chrome',
			  ];

	return (
		candidates.find( ( path ) => path && isExecutableFile( path ) ) || null
	);
}

// Each QA Chrome's process ID and port, kept in its profile folder, so a later
// call can find and stop it on any platform.
const SESSION_FILE = 'site-kit-qa-session.json';

/**
 * Checks whether a process is still the QA Chrome for a profile: its command
 * line must name the profile, so a process ID reused after Chrome quit (or
 * after a reboot) is never mistaken for it.
 *
 * @since n.e.x.t
 *
 * @param {number} pid     The process ID.
 * @param {string} profile The profile folder.
 * @return {Promise<boolean>} Whether the process is the profile's QA Chrome.
 */
async function isQaChrome( pid, profile ) {
	const running = isRunning( pid );

	if ( ! running ) {
		return false;
	}

	const pidArgument = String( pid );

	const { code, stdout } = await runProgram( 'ps', [
		'-ww',
		'-o',
		'command=',
		'-p',
		pidArgument,
	] );

	return code === 0 && namesProfile( stdout, profile );
}

/**
 * Checks whether a command line passes this profile folder to Chrome, as a
 * whole argument: `<run>-main` must not match `<run>-main-2`.
 *
 * @since n.e.x.t
 *
 * @param {string} command The command line.
 * @param {string} profile The profile folder.
 * @return {boolean} Whether the command line names the profile.
 */
function namesProfile( command, profile ) {
	const argument = `--user-data-dir=${ profile }`;

	return command
		.split( '\n' )
		.some(
			( line ) =>
				line.trimEnd().endsWith( argument ) ||
				line.includes( `${ argument } ` )
		);
}

/**
 * Checks whether any process in a process group is still a QA Chrome process
 * for the profile, so the group is only signalled while it is Chrome's.
 *
 * @since n.e.x.t
 *
 * @param {number} pid     The group leader's process ID.
 * @param {string} profile The profile folder.
 * @return {Promise<boolean>} Whether the group still has Chrome processes.
 */
async function groupIsChrome( pid, profile ) {
	const { code, stdout } = await runProgram( 'ps', [
		'-ww',
		'-o',
		'pgid=,command=',
		'-A',
	] );

	return (
		code === 0 &&
		stdout
			.split( '\n' )
			.some(
				( line ) =>
					line.trim().startsWith( `${ pid } ` ) &&
					namesProfile( line, profile )
			)
	);
}

/**
 * Checks whether a process is running.
 *
 * @since n.e.x.t
 *
 * @param {number} pid The process ID.
 * @return {boolean} Whether the process is running.
 */
function isRunning( pid ) {
	try {
		process.kill( pid, 0 );

		return true;
	} catch ( error ) {
		return error.code === 'EPERM';
	}
}

/**
 * Finds a session's QA Chrome, if it is still running: { session, pid, port }.
 *
 * @since n.e.x.t
 *
 * @param {string} session The session name.
 * @return {Promise<?Object>} The running session, or null.
 */
async function runningSession( session ) {
	const profile = profileDir( session );

	let info;

	try {
		const sessionFile = join( profile, SESSION_FILE );
		const sessionJSON = readFileSync( sessionFile, 'utf8' );

		info = JSON.parse( sessionJSON );
	} catch {
		return null;
	}

	const isOpen =
		Number.isInteger( info.pid ) &&
		( await isQaChrome( info.pid, profile ) );

	return isOpen ? { session, ...info } : null;
}

/**
 * Returns the Chrome session name for one of a run's profiles, failing if the
 * profile name is not allowed.
 *
 * @since n.e.x.t
 *
 * @param {string} runID   The run ID.
 * @param {string} profile The profile name, for example main.
 * @return {string} The session name, `<run ID>-<profile>`.
 */
export function profileSession( runID, profile ) {
	const invalid =
		typeof profile !== 'string' ||
		! PROFILE_PATTERN.test( profile ) ||
		profile.length > 20;

	if ( invalid ) {
		fail(
			'A profile name must be up to 20 lowercase letters, numbers and single hyphens, for example main or second-account.'
		);
	}

	return `${ runID }-${ profile }`;
}

/**
 * Opens a QA Chrome for a session's profile, creating the profile if it does
 * not exist yet and keeping it if it does.
 *
 * Chrome picks a free debugging port itself (port 0) and writes it to the
 * DevToolsActivePort file in the profile, so no port is ever chosen in
 * advance and nothing can take it first.
 *
 * @since n.e.x.t
 *
 * @param {string}  session             The session name.
 * @param {string}  [url]               The page to open; Google's sign-in page by default.
 * @param {Object}  [options]           Options.
 * @param {boolean} [options.headless]  Whether to run Chrome without a window.
 * @param {boolean} [options.debugging] Whether to open the remote debugging port. Google refuses sign-ins in a Chrome that has it open.
 * @return {Promise<{pid: number, port: ?number}>} The new Chrome's process ID, and its debugging port if open.
 */
export async function launchChrome(
	session,
	url = GOOGLE_SIGN_IN_URL,
	{ headless = false, debugging = true } = {}
) {
	const profile = profileDir( session );
	const running = await runningSession( session );

	if ( running ) {
		fail( `A Chrome for ${ session } is already open. Quit it first.` );
	}

	const chrome = findChrome();

	if ( ! chrome ) {
		fail(
			'Could not find Google Chrome. Install it, or set SITE_KIT_QA_CHROME_PATH to the Chrome executable.'
		);
	}

	privateDir( PROFILES_DIR );
	mkdirSync( profile, { recursive: true } );

	// Chrome writes this when its debugging port is open.
	const activePort = join( profile, 'DevToolsActivePort' );

	rmSync( activePort, { force: true } );

	const allowlistArgs = allowlistFlags();
	const headlessArgs = headless ? await headlessFlags( chrome ) : [];

	// A normal Chrome window, in its own process group so it outlives this
	// call. The keychain flags keep Chrome out of the system keychain (the
	// profile is deleted after the run anyway). The next three flags stop
	// Chrome slowing down windows in the background, for runs side by side.
	// The allowlist flags keep Chrome to the sites a run needs.
	const child = spawn(
		chrome,
		[
			`--user-data-dir=${ profile }`,
			...( debugging ? [ '--remote-debugging-port=0' ] : [] ),
			'--use-mock-keychain',
			'--password-store=basic',
			'--no-first-run',
			'--no-default-browser-check',
			'--window-size=1440,900',
			'--disable-backgrounding-occluded-windows',
			'--disable-renderer-backgrounding',
			'--disable-background-timer-throttling',
			...allowlistArgs,
			...headlessArgs,
			url,
		],
		{ detached: true, stdio: 'ignore' }
	);

	let launchError = null;

	child.on( 'error', ( error ) => ( launchError = error ) );
	child.unref();

	if ( ! debugging ) {
		// Nothing to wait for but Chrome starting: give it a moment to fail.
		await sleep( 1500 );

		if ( launchError ) {
			fail( `Could not start Google Chrome: ${ launchError.message }` );
		}

		const stillRunning = isRunning( child.pid );

		if ( ! stillRunning ) {
			fail( 'Chrome quit as soon as it started.' );
		}

		const sessionFile = join( profile, SESSION_FILE );

		const sessionJSON = JSON.stringify( {
			pid: child.pid,
			port: null,
			server: process.pid,
		} );

		writeFileSync( sessionFile, sessionJSON );

		return { pid: child.pid, port: null };
	}

	for ( let attempt = 0; attempt < 60; attempt++ ) {
		if ( launchError ) {
			fail( `Could not start Google Chrome: ${ launchError.message }` );
		}

		const port = readActivePort( activePort );
		const listening = port && ( await debuggerUp( port ) );

		if ( listening ) {
			const sessionFile = join( profile, SESSION_FILE );

			const sessionJSON = JSON.stringify( {
				pid: child.pid,
				port,
				server: process.pid,
			} );

			writeFileSync( sessionFile, sessionJSON );

			return { pid: child.pid, port };
		}

		await sleep( 500 );
	}

	// Do not leave a Chrome behind that nothing can find or stop.
	signalGroup( child.pid, 'SIGKILL' );

	return fail(
		`Chrome did not start with remote debugging.${
			process.platform === 'linux'
				? ' On Linux, check there is a display (DISPLAY or WAYLAND_DISPLAY) for the window.'
				: ''
		}`
	);
}

/**
 * Returns the flags that run Chrome without a window, as full Chrome (not
 * the older, cut-down headless mode). Headless Chrome names itself
 * HeadlessChrome in its browser string, which Google's sign-in pages may
 * refuse, so it gets the same string a normal Chrome window would send.
 *
 * @since n.e.x.t
 *
 * @param {string} chrome The Chrome executable.
 * @return {Promise<Array<string>>} The flags.
 */
async function headlessFlags( chrome ) {
	const { stdout } = await runProgram( chrome, [ '--version' ] );

	const major = stdout.match( /(\d+)\.\d+\.\d+/ )?.[ 1 ];

	const platform =
		process.platform === 'darwin'
			? 'Macintosh; Intel Mac OS X 10_15_7'
			: 'X11; Linux x86_64';

	return [
		'--headless=new',
		...( major
			? [
					`--user-agent=Mozilla/5.0 (${ platform }) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${ major }.0.0.0 Safari/537.36`,
			  ]
			: [] ),
	];
}

/**
 * Reads the debugging port Chrome chose from its DevToolsActivePort file.
 *
 * @since n.e.x.t
 *
 * @param {string} file The file's path.
 * @return {?number} The port, or null if Chrome has not written it yet.
 */
function readActivePort( file ) {
	try {
		const firstLine = readFileSync( file, 'utf8' ).split( '\n' )[ 0 ];
		const port = Number( firstLine );
		const valid = Number.isInteger( port ) && port > 0;

		return valid ? port : null;
	} catch {
		return null;
	}
}

/**
 * Sends a signal to a process's whole process group.
 *
 * @since n.e.x.t
 *
 * @param {number} pid  The group leader's process ID.
 * @param {string} name The signal name.
 */
function signalGroup( pid, name ) {
	try {
		process.kill( -pid, name );
	} catch {
		// Already gone.
	}
}

/**
 * Waits up to five seconds for a process to exit.
 *
 * @since n.e.x.t
 *
 * @param {number} pid The process ID.
 * @return {Promise<void>} Resolves when it has exited or the time is up.
 */
async function waitForExit( pid ) {
	for ( let attempt = 0; attempt < 10; attempt++ ) {
		const running = isRunning( pid );

		if ( ! running ) {
			break;
		}

		await sleep( 500 );
	}
}

/**
 * Quits a session's QA Chrome, keeping its profile.
 *
 * @since n.e.x.t
 *
 * @param {string} session The session name.
 * @return {Promise<boolean>} Whether a running Chrome was quit.
 */
export async function closeChrome( session ) {
	const running = await runningSession( session );

	if ( ! running ) {
		return false;
	}

	// Ask Chrome to quit, then make sure: the whole process group, so no
	// helper processes are left behind.
	if ( running.port ) {
		try {
			await browserCommand( running.port, 'Browser.close' );
		} catch {
			// Not answering; it is stopped below.
		}
	} else {
		signalGroup( running.pid, 'SIGTERM' );
	}

	const profile = profileDir( session );

	await waitForExit( running.pid );

	const stillRunning = await groupIsChrome( running.pid, profile );

	if ( stillRunning ) {
		signalGroup( running.pid, 'SIGTERM' );
		await waitForExit( running.pid );
	}

	const stillRunningAfterTerm = await groupIsChrome( running.pid, profile );

	if ( stillRunningAfterTerm ) {
		signalGroup( running.pid, 'SIGKILL' );
		await sleep( 500 );
	}

	return true;
}

/**
 * Quits a session's QA Chrome at once and deletes its profile, without
 * waiting: for a server that is exiting.
 *
 * @since n.e.x.t
 *
 * @param {string} session The session name.
 */
export function stopChromeNow( session ) {
	const profile = profileDir( session );

	try {
		const sessionFile = join( profile, SESSION_FILE );
		const sessionJSON = readFileSync( sessionFile, 'utf8' );

		const { pid } = JSON.parse( sessionJSON );

		const pidArgument = String( pid );

		const command = execFileSync(
			'ps',
			[ '-ww', '-o', 'command=', '-p', pidArgument ],
			{ encoding: 'utf8' }
		);

		const ownsProfile = namesProfile( command, profile );

		if ( ownsProfile ) {
			signalGroup( pid, 'SIGKILL' );
		}
	} catch {
		// No session file, or Chrome is not running.
	}

	rmSync( profile, { recursive: true, force: true } );
}

/**
 * Deletes profiles left behind by qa-run servers that are no longer running,
 * for example after a crash, quitting their Chrome first. Profiles of a
 * running server (another run side by side) are kept.
 *
 * @since n.e.x.t
 *
 * @return {Promise<number>} How many profiles were deleted.
 */
export async function sweepProfiles() {
	const profilesExist = existsSync( PROFILES_DIR );

	if ( ! profilesExist ) {
		return 0;
	}

	let deleted = 0;

	for ( const session of readdirSync( PROFILES_DIR ) ) {
		let info;

		try {
			const sessionFile = join( PROFILES_DIR, session, SESSION_FILE );
			const sessionJSON = readFileSync( sessionFile, 'utf8' );

			info = JSON.parse( sessionJSON );
		} catch {
			continue;
		}

		const skip =
			! NAME_PATTERN.test( session ) ||
			( Number.isInteger( info.server ) && isRunning( info.server ) );

		if ( skip ) {
			continue;
		}

		// The server that made it may have stopped before signing it out.
		await stopChrome( session, { signOut: true } );
		deleted++;
	}

	return deleted;
}

/**
 * Deletes a session's profile folder.
 *
 * @since n.e.x.t
 *
 * @param {string} session The session name.
 */
export function deleteProfile( session ) {
	const profile = profileDir( session );

	rmSync( profile, { recursive: true, force: true } );
}

/**
 * Signs a session's profile out of Google, so its Google session ends and a
 * copy of its cookies stops working. Uses the session's Chrome if it is open,
 * or opens it without a window.
 *
 * @since n.e.x.t
 *
 * @param {string} session The session name.
 * @return {Promise<boolean>} Whether the profile is signed out of Google.
 */
export async function signOutOfGoogle( session ) {
	let running = await runningSession( session );

	if ( running ) {
		await openTab( running.port, GOOGLE_SIGN_OUT_URL );
	} else {
		const profile = profileDir( session );
		const profileExists = existsSync( profile );

		if ( ! profileExists ) {
			return true;
		}

		running = await launchChrome( session, GOOGLE_SIGN_OUT_URL, {
			headless: true,
		} );
	}

	for ( let attempt = 0; attempt < 40; attempt++ ) {
		await sleep( 500 );

		const signedIn = await googleSignedIn( running.port );

		if ( ! signedIn ) {
			return true;
		}
	}

	return false;
}

/**
 * Quits a session's QA Chrome and deletes its profile, signing it out of
 * Google first if asked.
 *
 * @since n.e.x.t
 *
 * @param {string}  session           The session name.
 * @param {Object}  [options]         Options.
 * @param {boolean} [options.signOut] Whether to sign out of Google first.
 * @return {Promise<{closed: boolean, signedOut: ?boolean}>} Whether a running Chrome was quit, and whether signing out worked (null when not asked).
 */
export async function stopChrome( session, { signOut = false } = {} ) {
	let signedOut = null;

	if ( signOut ) {
		try {
			signedOut = await signOutOfGoogle( session );
		} catch {
			signedOut = false;
		}
	}

	const closed = await closeChrome( session );

	deleteProfile( session );

	return { closed, signedOut };
}

/**
 * Waits for a session's QA Chrome to quit.
 *
 * @since n.e.x.t
 *
 * @param {string}      session            The session name.
 * @param {Object}      [options]          Options.
 * @param {AbortSignal} [options.signal]   Stops waiting and quits Chrome.
 * @param {number}      [options.interval] Milliseconds between checks.
 * @param {Function}    [options.onTick]   Called after each check.
 * @return {Promise<void>} Resolves when Chrome has quit.
 */
export async function waitForQuit(
	session,
	{ signal, interval = 1000, onTick = () => {} } = {}
) {
	let running = await runningSession( session );

	while ( running ) {
		if ( signal?.aborted ) {
			await closeChrome( session );

			throw new DOMException(
				'Stopped waiting for Chrome.',
				'AbortError'
			);
		}

		onTick();
		await sleep( interval );

		running = await runningSession( session );
	}
}

/**
 * Checks whether a session's profile is signed in to Google, by opening it
 * without a window for a moment. Only whether it is signed in is kept, never
 * the cookies.
 *
 * @since n.e.x.t
 *
 * @param {string} session The session name.
 * @return {Promise<boolean>} Whether the profile is signed in to Google.
 */
export async function profileSignedIn( session ) {
	const profile = profileDir( session );
	const profileExists = existsSync( profile );

	if ( ! profileExists ) {
		return false;
	}

	const { port } = await launchChrome( session, 'about:blank', {
		headless: true,
	} );

	try {
		return await googleSignedIn( port );
	} finally {
		await closeChrome( session );
	}
}

/**
 * Returns a tab's address and whether its page has finished loading.
 *
 * @since n.e.x.t
 *
 * @param {number} port The remote debugging port.
 * @param {string} id   The tab's target ID.
 * @return {Promise<?{url: string, ready: boolean}>} The tab's state, or null if it is gone.
 */
async function tabState( port, id ) {
	const listURL = `${ endpoint( port ) }/json/list`;
	const targets = await fetchJSON( listURL );
	const tab = targets.find( ( target ) => target.id === id );

	if ( ! tab ) {
		return null;
	}

	let ready = false;

	try {
		// Chrome's /json responses name the field `webSocketDebuggerUrl`.
		// eslint-disable-next-line sitekit/acronym-case
		const { webSocketDebuggerUrl: webSocketURL } = tab;

		const [ { result } ] = await pageCommands(
			webSocketURL,
			[
				[
					'Runtime.evaluate',
					{ expression: 'document.readyState', returnByValue: true },
				],
			],
			3000
		);

		ready = result.value === 'complete';
	} catch {
		// Between pages.
	}

	return { url: tab.url, ready };
}

/**
 * Waits for a tab to match a test, checking every half second.
 *
 * @since n.e.x.t
 *
 * @param {number}   port    The remote debugging port.
 * @param {string}   id      The tab's target ID.
 * @param {Function} isDone  Receives { url, ready }; returns whether to stop.
 * @param {number}   timeout How long to wait, in milliseconds.
 * @return {Promise<?Object>} The tab's last state, or null if it is gone.
 */
async function waitForTab( port, id, isDone, timeout ) {
	const deadline = Date.now() + timeout;

	let state = await tabState( port, id );

	while ( state ) {
		const keepWaiting = ! isDone( state ) && Date.now() < deadline;

		if ( ! keepWaiting ) {
			break;
		}

		await sleep( 500 );

		state = await tabState( port, id );
	}

	return state;
}

/**
 * Follows a one-time login link in a tab until it reaches the site, which
 * may take several redirects (some by script, through another host), then
 * makes sure the tab is in the WordPress admin. Never reports the link.
 *
 * @since n.e.x.t
 *
 * @param {number} port    The remote debugging port.
 * @param {string} id      The tab's target ID, already opened at the link.
 * @param {string} link    The login link, to tell when the tab has moved on.
 * @param {string} siteURL The site's address.
 * @return {Promise<void>} Resolves when the tab shows the WordPress admin.
 */
export async function followLoginLink( port, id, link, siteURL ) {
	const site = new URL( siteURL ).origin;
	const admin = `${ site }/wp-admin/`;

	function onSite( url ) {
		return url.startsWith( `${ site }/` ) || url === site;
	}

	// 1. Until the link has handed over to the site and that page has loaded.
	let state = await waitForTab(
		port,
		id,
		( { url, ready } ) => ready && url !== link && onSite( url ),
		30000
	);

	// 2. Into the admin, if the login ended anywhere else on the site.
	const outsideAdmin = state && ! state.url.startsWith( admin );

	if ( outsideAdmin ) {
		const listURL = `${ endpoint( port ) }/json/list`;
		const targets = await fetchJSON( listURL );

		// eslint-disable-next-line sitekit/acronym-case
		const { webSocketDebuggerUrl: webSocketURL } =
			targets.find( ( target ) => target.id === id ) || {};

		if ( webSocketURL ) {
			await pageCommands( webSocketURL, [
				[ 'Page.navigate', { url: admin } ],
			] );

			state = await waitForTab(
				port,
				id,
				( { url, ready } ) => ready && url !== admin,
				1000
			);

			state = await waitForTab( port, id, ( { ready } ) => ready, 15000 );
		}
	}

	// 3. Check: the admin, not the login screen.
	if ( ! state ) {
		fail( 'The tab was closed while signing in.' );
	}

	const ended = new URL( state.url );

	const notInAdmin =
		ended.origin !== site || ! ended.pathname.startsWith( '/wp-admin' );

	if ( notInAdmin ) {
		const onLoginScreen = ended.pathname.endsWith( 'wp-login.php' );
		const where = `${ ended.host }${ ended.pathname }`;

		fail(
			onLoginScreen
				? `The login link did not sign in: the tab ended on the WordPress login screen (${ where }).`
				: `The login link did not reach the WordPress admin: the tab ended on ${ where }.`
		);
	}
}

/**
 * Lists Chrome's open tabs, as { id, url }.
 *
 * @since n.e.x.t
 *
 * @param {number} port The remote debugging port.
 * @return {Promise<Array<Object>>} The open tabs.
 */
export async function listPages( port ) {
	const listURL = `${ endpoint( port ) }/json/list`;
	const targets = await fetchJSON( listURL );

	return targets
		.filter( ( target ) => target.type === 'page' )
		.map( ( { id, url } ) => ( { id, url } ) );
}

/**
 * Opens an address in a new tab. Chrome cuts an unencoded address off at the
 * first "&", so all of it is encoded.
 *
 * @since n.e.x.t
 *
 * @param {number} port The remote debugging port.
 * @param {string} url  The address to open.
 * @return {Promise<Object>} Chrome's description of the new tab.
 */
export function openTab( port, url ) {
	const encodedURL = encodeURIComponent( url );
	const newTabURL = `${ endpoint( port ) }/json/new?${ encodedURL }`;

	return fetchJSON( newTabURL, { method: 'PUT', timeout: 10000 } );
}

/**
 * Closes a tab, ignoring a tab that is already closed.
 *
 * @since n.e.x.t
 *
 * @param {number} port The remote debugging port.
 * @param {string} id   The tab's target ID.
 */
export async function closeTab( port, id ) {
	try {
		const closeURL = `${ endpoint( port ) }/json/close/${ id }`;
		const signal = AbortSignal.timeout( 5000 );

		await fetch( closeURL, { signal } );
	} catch {
		// Already closed.
	}
}

/**
 * Sends one DevTools Protocol command to the browser and returns its result.
 *
 * @since n.e.x.t
 *
 * @param {number} port     The remote debugging port.
 * @param {string} method   The command's method.
 * @param {Object} [params] The command's parameters.
 * @return {Promise<Object>} The command's result.
 */
export async function browserCommand( port, method, params = {} ) {
	const versionURL = `${ endpoint( port ) }/json/version`;

	// Chrome's /json responses name the field `webSocketDebuggerUrl`.
	// eslint-disable-next-line sitekit/acronym-case
	const { webSocketDebuggerUrl: webSocketDebuggerURL } = await fetchJSON(
		versionURL,
		{ timeout: 2000 }
	);

	const socket = new WebSocket( webSocketDebuggerURL );

	try {
		return await new Promise( ( resolve, reject ) => {
			const timer = setTimeout( () => {
				const error = new Error( `${ method } timed out` );

				reject( error );
			}, 5000 );

			socket.addEventListener( 'open', () => {
				const request = JSON.stringify( { id: 1, method, params } );

				socket.send( request );
			} );

			socket.addEventListener( 'message', ( event ) => {
				const message = JSON.parse( event.data );

				if ( message.id !== 1 ) {
					return;
				}

				clearTimeout( timer );

				if ( message.error ) {
					const error = new Error( message.error.message );

					reject( error );
				} else {
					resolve( message.result );
				}
			} );

			socket.addEventListener( 'error', () => {
				clearTimeout( timer );

				const error = new Error( 'Could not connect to Chrome.' );

				reject( error );
			} );
		} );
	} finally {
		socket.close();
	}
}

/**
 * Sends DevTools Protocol commands to one tab, in order, and returns their
 * results. Playwright stays connected to the tab; Chrome allows both.
 *
 * @since n.e.x.t
 *
 * @param {string}       webSocketURL The tab's debugger WebSocket URL.
 * @param {Array<Array>} commands     The commands, as [ method, params ] pairs.
 * @param {number}       [timeout]    Each command's timeout in milliseconds. Default 15000.
 * @return {Promise<Array<Object>>} The commands' results, in order.
 */
async function pageCommands( webSocketURL, commands, timeout = 15000 ) {
	const socket = new WebSocket( webSocketURL );

	try {
		await new Promise( ( resolve, reject ) => {
			socket.addEventListener( 'open', resolve );

			socket.addEventListener( 'error', () => {
				const error = new Error( 'Could not connect to the tab.' );

				reject( error );
			} );
		} );

		const results = [];

		for ( const [ index, [ method, params ] ] of commands.entries() ) {
			const result = await new Promise( ( resolve, reject ) => {
				const timer = setTimeout( () => {
					const error = new Error( `${ method } timed out` );

					reject( error );
				}, timeout );

				/**
				 * Settles the command when its response arrives.
				 *
				 * @since n.e.x.t
				 *
				 * @param {MessageEvent} event The WebSocket message.
				 */
				function listener( event ) {
					const message = JSON.parse( event.data );

					if ( message.id !== index + 1 ) {
						return;
					}

					clearTimeout( timer );
					socket.removeEventListener( 'message', listener );

					if ( message.error ) {
						const error = new Error(
							`${ method }: ${ message.error.message }`
						);

						reject( error );
					} else {
						resolve( message.result );
					}
				}

				socket.addEventListener( 'message', listener );

				const request = JSON.stringify( {
					id: index + 1,
					method,
					params,
				} );

				socket.send( request );
			} );

			results.push( result );
		}

		return results;
	} finally {
		socket.close();
	}
}

/**
 * Finds the tab in front of the QA Chrome window: the one page whose document
 * is visible. Background tabs report hidden.
 *
 * @since n.e.x.t
 *
 * @param {number} port The remote debugging port.
 * @return {Promise<Object>} The front tab: { type, url, webSocketURL }.
 */
async function frontTab( port ) {
	const listURL = `${ endpoint( port ) }/json/list`;

	const targets = ( await fetchJSON( listURL ) )
		// Chrome's /json responses name the field `webSocketDebuggerUrl`.
		// eslint-disable-next-line sitekit/acronym-case
		.map( ( { type, url, webSocketDebuggerUrl: webSocketURL } ) => ( {
			type,
			url,
			webSocketURL,
		} ) )
		.filter(
			( target ) =>
				target.type === 'page' &&
				target.webSocketURL &&
				/^https?:/.test( target.url )
		);

	for ( const target of targets ) {
		try {
			const [ { result } ] = await pageCommands(
				target.webSocketURL,
				[
					[
						'Runtime.evaluate',
						{
							expression: 'document.visibilityState',
							returnByValue: true,
						},
					],
				],
				3000
			);

			if ( result.value === 'visible' ) {
				return target;
			}
		} catch {
			// A tab that is closing or busy: try the next.
		}
	}

	throw new Error( 'No web page is showing in the QA Chrome.' );
}

/**
 * Screenshots the tab in front: the page at its CSS size, as a PNG for the
 * report, and a JPEG at `previewScale` of that size for the agent to look at.
 * With fullPage, the whole page rather than what is in view.
 *
 * @since n.e.x.t
 *
 * @param {number}  port                   The remote debugging port.
 * @param {Object}  [options]              Screenshot options.
 * @param {boolean} [options.fullPage]     Whether to capture the whole page. Default false.
 * @param {number}  [options.previewScale] The preview's scale. Default 0.5.
 * @return {Promise<Object>} The page's URL, the screenshot's size, and the base64 PNG and JPEG preview.
 */
export async function screenshotFrontTab(
	port,
	{ fullPage = false, previewScale = 0.5 } = {}
) {
	const tab = await frontTab( port );

	const [ metrics, { result: ratio } ] = await pageCommands(
		tab.webSocketURL,
		[
			[ 'Page.getLayoutMetrics', {} ],
			[
				'Runtime.evaluate',
				{ expression: 'window.devicePixelRatio', returnByValue: true },
			],
		]
	);

	// Chrome's clip scale counts device pixels; save at CSS size, as a user
	// sees the page, whatever the screen's pixel ratio.
	const css = 1 / ( ratio.value || 1 );
	const view = metrics.cssVisualViewport;

	const size = fullPage
		? metrics.cssContentSize
		: { width: view.clientWidth, height: view.clientHeight };

	const clip = {
		x: fullPage ? 0 : view.pageX,
		y: fullPage ? 0 : view.pageY,
		width: Math.ceil( size.width ),
		height: Math.ceil( size.height ),
	};

	const [ full, preview ] = await pageCommands( tab.webSocketURL, [
		[
			'Page.captureScreenshot',
			{
				format: 'png',
				clip: { ...clip, scale: css },
				captureBeyondViewport: fullPage,
			},
		],
		[
			'Page.captureScreenshot',
			{
				format: 'jpeg',
				quality: 80,
				clip: { ...clip, scale: css * previewScale },
				captureBeyondViewport: fullPage,
			},
		],
	] );

	return {
		url: tab.url,
		width: clip.width,
		height: clip.height,
		png: full.data,
		preview: preview.data,
	};
}

/**
 * Checks whether the QA Chrome has a Google sign-in cookie. Reads cookies
 * through the DevTools Protocol, so it works whatever tab the person is on, and
 * returns nothing about the cookies themselves.
 *
 * @since n.e.x.t
 *
 * @param {number} port The remote debugging port.
 * @return {Promise<boolean>} Whether a Google sign-in cookie is set.
 */
export async function googleSignedIn( port ) {
	const { cookies } = await browserCommand( port, 'Storage.getCookies' );

	return cookies.some(
		( cookie ) =>
			SIGN_IN_COOKIES.has( cookie.name ) &&
			/(^|\.)google\.com$/.test( cookie.domain )
	);
}
