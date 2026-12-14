/**
 * Run a program with an argument list (never through a shell), collect its
 * output, and stop it if the call is cancelled.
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
import { spawn } from 'node:child_process';

/**
 * Internal dependencies
 */
import { fail } from './config.js';

// Process groups still running, so they can be stopped if the server exits.
const running = new Set();

/**
 * Sends a signal to a process group, ignoring one that is already gone.
 *
 * @since n.e.x.t
 *
 * @param {number} pid  The group's process ID.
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
 * Counts the programs still running.
 *
 * @since n.e.x.t
 *
 * @return {number} The number of programs still running.
 */
export function runningProgramCount() {
	return running.size;
}

/**
 * Stops every program still running. The server calls this when it exits, since
 * each program runs in its own process group and would otherwise outlive it.
 *
 * @since n.e.x.t
 *
 * @param {string} [name] The signal to send. Default SIGTERM.
 */
export function stopAllPrograms( name = 'SIGTERM' ) {
	running.forEach( ( pid ) => signalGroup( pid, name ) );
}

/**
 * Runs a program with an argument list (never through a shell), collects its
 * output, and stops it if the call is cancelled.
 *
 * @since n.e.x.t
 *
 * @param {string}      command        The program.
 * @param {string[]}    args           Its arguments.
 * @param {Object}      [options]      Options.
 * @param {Object}      options.env    Extra environment variables.
 * @param {AbortSignal} options.signal Stops the program when aborted.
 * @param {Function}    options.onLine Gets each line of standard output.
 * @param {string}      options.cwd    Working folder.
 * @return {Promise<{code: number, stdout: string, stderr: string}>} The result. A program
 *         that cannot start has code -1 and the reason in stderr.
 */
export function runProgram(
	command,
	args,
	{ env = {}, signal, onLine, cwd } = {}
) {
	if ( signal?.aborted ) {
		fail( 'Cancelled.' );
	}

	return new Promise( ( resolve ) => {
		// Its own process group, so cancelling stops anything it started too
		// (npx, for example, runs the InstaWP CLI as a child process).
		const child = spawn( command, args, {
			cwd,
			env: { ...process.env, ...env },
			stdio: [ 'ignore', 'pipe', 'pipe' ],
			detached: true,
		} );

		let stdout = '';
		let stderr = '';
		let pending = '';
		let killTimer;

		if ( child.pid ) {
			running.add( child.pid );
		}

		function killGroup( name ) {
			return signalGroup( child.pid, name );
		}

		function stop() {
			killGroup( 'SIGTERM' );

			killTimer = setTimeout( () => killGroup( 'SIGKILL' ), 5000 );
		}

		signal?.addEventListener( 'abort', stop, { once: true } );

		child.stdout.on( 'data', ( chunk ) => {
			stdout += chunk;
			pending += chunk;

			const lines = pending.split( '\n' );

			pending = lines.pop();

			lines.filter( Boolean ).forEach( ( line ) => onLine?.( line ) );
		} );

		child.stderr.on( 'data', ( chunk ) => {
			stderr += chunk;
		} );

		function finish( result ) {
			running.delete( child.pid );
			clearTimeout( killTimer );
			signal?.removeEventListener( 'abort', stop );
			resolve( result );
		}

		child.on( 'close', ( code ) => {
			if ( pending ) {
				onLine?.( pending );
			}

			const trimmedStderr = stderr.trim();
			const trimmedStdout = stdout.trim();

			finish( {
				code: code ?? -1,
				stdout: trimmedStdout,
				stderr: trimmedStderr,
			} );
		} );

		child.on( 'error', ( error ) => {
			finish( { code: -1, stdout: '', stderr: error.message } );
		} );
	} );
}

/**
 * Waits, unless the signal is aborted first.
 *
 * @since n.e.x.t
 *
 * @param {number}      ms       How long to wait, in milliseconds.
 * @param {AbortSignal} [signal] Stops the wait, with an error, when aborted.
 * @return {Promise<void>} Resolves after the wait.
 */
export function sleep( ms, signal ) {
	return new Promise( ( resolve, reject ) => {
		if ( signal?.aborted ) {
			const error = new Error( 'Cancelled.' );

			reject( error );

			return;
		}

		const timer = setTimeout( () => {
			signal?.removeEventListener( 'abort', onAbort );
			resolve();
		}, ms );

		function onAbort() {
			const error = new Error( 'Cancelled.' );

			clearTimeout( timer );
			reject( error );
		}

		signal?.addEventListener( 'abort', onAbort, { once: true } );
	} );
}

export function throwIfCancelled( signal ) {
	if ( signal?.aborted ) {
		fail( 'Cancelled.' );
	}
}
