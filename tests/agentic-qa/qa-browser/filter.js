/**
 * Filters the MCP messages between the client and Playwright MCP, so that
 * some of Playwright MCP's tools are not offered at all.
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
 * Tools the agent must not have. browser_run_code_unsafe runs any code in
 * Playwright MCP's own process, outside the browser, which is as much as a
 * shell.
 */
export const BLOCKED_TOOLS = new Set( [ 'browser_run_code_unsafe' ] );

/**
 * Splits a stream into lines (MCP's stdio transport sends one JSON message per
 * line), calling back with each complete line.
 *
 * @since n.e.x.t
 *
 * @param {Function} onLine Called with each line, without its newline.
 * @return {Function} Takes each chunk of the stream.
 */
function lines( onLine ) {
	let buffer = '';

	return ( chunk ) => {
		buffer += chunk;

		let end = buffer.indexOf( '\n' );

		while ( end !== -1 ) {
			const line = buffer.slice( 0, end );

			buffer = buffer.slice( end + 1 );

			onLine( line );

			end = buffer.indexOf( '\n' );
		}
	};
}

/**
 * Parses a line as a JSON-RPC message, or returns null.
 *
 * @since n.e.x.t
 *
 * @param {string} line The line.
 * @return {?Object} The message.
 */
function parse( line ) {
	try {
		const message = JSON.parse( line );

		return message && typeof message === 'object' ? message : null;
	} catch {
		return null;
	}
}

/**
 * Connects the client (this process's stdin and stdout) to Playwright MCP's
 * stdin and stdout, removing the blocked tools from tools/list results and
 * refusing calls to them.
 *
 * @since n.e.x.t
 *
 * @param {Object} client        The client side.
 * @param {Object} client.input  Readable stream from the client.
 * @param {Object} client.output Writable stream to the client.
 * @param {Object} server        Playwright MCP's side.
 * @param {Object} server.input  Writable stream to Playwright MCP.
 * @param {Object} server.output Readable stream from Playwright MCP.
 */
export function connect( client, server ) {
	// IDs of the client's tools/list requests, whose results are filtered.
	const listRequests = new Set();

	client.input.setEncoding( 'utf8' );

	const onClientData = lines( ( line ) => {
		const message = parse( line );

		if ( message?.method === 'tools/list' && 'id' in message ) {
			listRequests.add( message.id );
		}

		const isBlockedCall =
			message?.method === 'tools/call' &&
			BLOCKED_TOOLS.has( message.params?.name );

		if ( isBlockedCall ) {
			const refusal = JSON.stringify( {
				jsonrpc: '2.0',
				id: message.id,
				error: {
					code: -32602,
					message: `Tool ${ message.params.name } is not available in QA runs.`,
				},
			} );

			client.output.write( `${ refusal }\n` );

			return;
		}

		server.input.write( `${ line }\n` );
	} );

	client.input.on( 'data', onClientData );
	client.input.on( 'end', () => server.input.end() );

	server.output.setEncoding( 'utf8' );

	const onServerData = lines( ( line ) => {
		const message = parse( line );

		const isListResult =
			message &&
			listRequests.has( message.id ) &&
			Array.isArray( message.result?.tools );

		if ( isListResult ) {
			listRequests.delete( message.id );

			message.result.tools = message.result.tools.filter(
				( tool ) => ! BLOCKED_TOOLS.has( tool.name )
			);

			const filtered = JSON.stringify( message );

			client.output.write( `${ filtered }\n` );

			return;
		}

		client.output.write( `${ line }\n` );
	} );

	server.output.on( 'data', onServerData );
}
