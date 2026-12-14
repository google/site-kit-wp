#!/usr/bin/env node

/**
 * The qa-run MCP server, with everything a Site Kit QA run does outside the
 * browser, so the agent never needs a shell or to write files itself.
 *
 * It speaks MCP over stdio (newline-delimited JSON-RPC) with no dependencies.
 * Claude Code starts it from the plugin's .mcp.json (or the runner's copy). Diagnostics go to standard error.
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
import { createInterface } from 'node:readline';

/**
 * Internal dependencies
 */
import { stopChromeNow } from './lib/chrome.js';
import { runningProgramCount, stopAllPrograms } from './lib/process.js';
import { publishChrome } from './lib/session.js';
import { TOOLS } from './tools/index.js';
import { state } from './tools/utils.js';

const DEFAULT_PROTOCOL_VERSION = '2025-06-18';
const SERVER_INFO = { name: 'qa-run', version: '0.2.0' };

const INSTRUCTIONS =
	'Tools for a Site Kit QA run: start the run, create the test site, set feature flags, prepare and open Chrome profiles, ' +
	'time the video, log steps and findings, and finish the run with an HTML report. ' +
	'Follow the qa-journey skill for the order to call them in.';

// Tool calls in progress, by request id, so a cancel notification can stop them.
const inFlight = new Map();

/**
 * Writes a JSON-RPC message to standard output.
 *
 * @since n.e.x.t
 *
 * @param {Object|Object[]} message The message, or a batch of messages.
 */
function send( message ) {
	const line = JSON.stringify( message ) + '\n';

	process.stdout.write( line );
}

/**
 * Builds a JSON-RPC result response.
 *
 * @since n.e.x.t
 *
 * @param {string|number} id    The request ID.
 * @param {Object}        value The result.
 * @return {Object} The response.
 */
function result( id, value ) {
	return { jsonrpc: '2.0', id, result: value };
}

/**
 * Builds a JSON-RPC error response.
 *
 * @since n.e.x.t
 *
 * @param {string|number|null} id      The request ID, or null when unknown.
 * @param {number}             code    The JSON-RPC error code.
 * @param {string}             message The error message.
 * @return {Object} The response.
 */
function error( id, code, message ) {
	return { jsonrpc: '2.0', id, error: { code, message } };
}

/**
 * Runs a tool call, reporting progress if the client asked for it.
 *
 * @since n.e.x.t
 *
 * @param {string|number} id     The request ID.
 * @param {Object}        params The tools/call parameters.
 * @return {Promise<Object|null>} The response, or null if the call was cancelled.
 */
async function callTool( id, params ) {
	const tool = TOOLS.find( ( candidate ) => candidate.name === params?.name );

	if ( ! tool ) {
		return error( id, -32602, `Unknown tool: ${ params?.name }` );
	}

	const controller = new AbortController();
	const progressToken = params?._meta?.progressToken;

	let progress = 0;

	inFlight.set( id, controller );

	/**
	 * Sends a progress notification, if the client gave a progress token.
	 *
	 * @since n.e.x.t
	 *
	 * @param {string} message The progress message.
	 */
	function reportProgress( message ) {
		if ( progressToken === undefined || controller.signal.aborted ) {
			return;
		}

		progress += 1;

		send( {
			jsonrpc: '2.0',
			method: 'notifications/progress',
			params: { progressToken, progress, message },
		} );
	}

	try {
		const output = await tool.run( params.arguments || {}, {
			reportProgress,
			signal: controller.signal,
		} );

		// Tools return text, or a list of content blocks (text and images).
		const isContentList = Array.isArray( output );
		const content = isContentList
			? output
			: [ { type: 'text', text: output } ];

		return result( id, { content } );
	} catch ( caught ) {
		return result( id, {
			content: [ { type: 'text', text: caught.message } ],
			isError: true,
		} );
	} finally {
		inFlight.delete( id );

		// The client gave up on a cancelled call, so it gets no answer.
		if ( controller.signal.aborted ) {
			// eslint-disable-next-line no-unsafe-finally
			return null;
		}
	}
}

/**
 * Handles a JSON-RPC message that names a method, and returns the response to
 * send, or null.
 *
 * @since n.e.x.t
 *
 * @param {Object}                  request           The message.
 * @param {string|number|undefined} request.id        The request ID, if any.
 * @param {string}                  request.method    The method.
 * @param {Object}                  request.params    The method's parameters.
 * @param {boolean}                 request.isRequest Whether the message expects a response.
 * @return {Object|Promise<Object|null>|null} The response, or null.
 */
function handleMethod( { id, method, params, isRequest } ) {
	switch ( method ) {
		case 'initialize':
			// Who the client is, for the report.
			state.client = params?.clientInfo || null;

			return result( id, {
				protocolVersion:
					params?.protocolVersion || DEFAULT_PROTOCOL_VERSION,
				capabilities: { tools: { listChanged: false } },
				serverInfo: SERVER_INFO,
				instructions: INSTRUCTIONS,
			} );
		case 'ping':
			return isRequest ? result( id, {} ) : null;
		case 'tools/list': {
			const tools = TOOLS.map(
				( { name, description, inputSchema } ) => ( {
					name,
					description,
					inputSchema,
				} )
			);

			return result( id, { tools } );
		}
		case 'tools/call':
			return isRequest ? callTool( id, params ) : null;
		case 'notifications/cancelled':
			// `requestId` is a field of the MCP notifications/cancelled params.
			// eslint-disable-next-line sitekit/acronym-case
			inFlight.get( params?.requestId )?.abort();

			return null;
		default:
			// Other notifications need no answer.
			return isRequest
				? error( id, -32601, `Method not found: ${ method }` )
				: null;
	}
}

/**
 * Handles one JSON-RPC message, and returns the response to send, or null.
 *
 * @since n.e.x.t
 *
 * @param {*} message The parsed message.
 * @return {Object|Promise<Object|null>|null} The response, or null.
 */
function handle( message ) {
	const isInvalidMessage =
		! message || typeof message !== 'object' || Array.isArray( message );

	if ( isInvalidMessage ) {
		return error( null, -32600, 'Invalid request' );
	}

	const { id, method, params } = message;

	const isRequest = id !== undefined && id !== null;

	// A response to something we sent (we send no requests): nothing to do.
	if ( typeof method !== 'string' ) {
		const isResponse =
			isRequest && ( 'result' in message || 'error' in message );

		return isResponse
			? null
			: error( id ?? null, -32600, 'Invalid request' );
	}

	return handleMethod( { id, method, params, isRequest } );
}

/**
 * Parses one line of input, handles the message or batch in it, and sends any
 * response.
 *
 * @since n.e.x.t
 *
 * @param {string} line The line of input.
 */
async function handleLine( line ) {
	let parsed;

	try {
		parsed = JSON.parse( line );
	} catch {
		const parseError = error( null, -32700, 'Parse error' );

		send( parseError );

		return;
	}

	const isBatch = Array.isArray( parsed );

	if ( isBatch ) {
		if ( ! parsed.length ) {
			const invalidRequest = error( null, -32600, 'Invalid request' );

			send( invalidRequest );

			return;
		}

		const pendingResponses = parsed.map( handle );
		const allResponses = await Promise.all( pendingResponses );
		const responses = allResponses.filter( Boolean );

		if ( responses.length ) {
			send( responses );
		}

		return;
	}

	const response = await handle( parsed );

	if ( response ) {
		send( response );
	}
}

const lines = createInterface( { input: process.stdin } );

lines.on( 'line', ( line ) => {
	const isBlank = ! line.trim();

	if ( isBlank ) {
		return;
	}

	handleLine( line ).catch( ( caught ) => {
		process.stderr.write( `qa-run: ${ caught?.stack || caught }\n` );
	} );
} );

// When the client goes away or the server is stopped, stop the tool calls in
// progress and any programs they started (the InstaWP CLI, ffmpeg), then exit.
// Clients give a server well under a second between signals, so exit at once
// when nothing is running, and on a second signal force everything to stop.
let exiting = false;

/**
 * Stops the tool calls in progress and any programs they started, then exits.
 *
 * @since n.e.x.t
 *
 * @param {number} code The exit code.
 */
function shutDown( code ) {
	if ( exiting ) {
		stopAllPrograms( 'SIGKILL' );
		process.exit( code );
	}

	exiting = true;

	inFlight.forEach( ( controller ) => controller.abort() );

	// A run that will never finish: close its Chrome and delete its profiles,
	// which may be signed in to Google.
	if ( state.run && ! state.run.finished ) {
		state.run.sessions.forEach( stopChromeNow );
	}

	publishChrome( null );

	const runningPrograms = runningProgramCount();

	if ( ! runningPrograms ) {
		process.exit( code );
	}

	stopAllPrograms( 'SIGTERM' );

	setTimeout( () => {
		stopAllPrograms( 'SIGKILL' );
		process.exit( code );
	}, 200 ).unref();
}

lines.on( 'close', () => shutDown( 0 ) );

for ( const signal of [ 'SIGINT', 'SIGTERM', 'SIGHUP' ] ) {
	process.on( signal, () => shutDown( 1 ) );
}

process.on( 'unhandledRejection', ( reason ) => {
	process.stderr.write(
		`qa-run: unhandled rejection: ${ reason?.stack || reason }\n`
	);
} );
