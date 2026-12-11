/**
 * A relay between Playwright MCP and the QA Chrome.
 *
 * Playwright MCP is told one DevTools address when it starts, before any
 * Chrome is open, while Chrome picks a new free port each time the run tools
 * open it. So Playwright connects to this relay instead, on a port the relay
 * picks for itself, and the relay passes each request and DevTools connection
 * on to whichever Chrome the run tools say is the agent's.
 */

/**
 * External dependencies
 */
import { createServer, request } from 'node:http';
import { connect } from 'node:net';

const NO_CHROME =
	'No QA Chrome is open for the browser tools. Call open_chrome first.';

/**
 * Starts the relay on a free port on 127.0.0.1.
 *
 * @since n.e.x.t
 *
 * @param {Function} chromePort Returns the agent's Chrome's debugging port, or null.
 * @return {Promise<{port: number, close: Function}>} The relay's port, and a function that stops it.
 */
export function startRelay( chromePort ) {
	let relayPort = 0;

	// Chrome's /json answers give its own address for DevTools connections;
	// point those at the relay instead.
	function rewrite( text, port ) {
		return text
			.replaceAll( `127.0.0.1:${ port }`, `127.0.0.1:${ relayPort }` )
			.replaceAll( `localhost:${ port }`, `127.0.0.1:${ relayPort }` );
	}

	const server = createServer( ( incoming, outgoing ) => {
		const port = chromePort();
		if ( ! port ) {
			outgoing.writeHead( 503, { 'content-type': 'text/plain' } );
			outgoing.end( NO_CHROME );
			return;
		}
		const upstream = request(
			{
				host: '127.0.0.1',
				port,
				method: incoming.method,
				path: incoming.url,
				headers: { ...incoming.headers, host: `127.0.0.1:${ port }` },
			},
			( answer ) => {
				const chunks = [];
				answer.on( 'data', ( chunk ) => chunks.push( chunk ) );
				answer.on( 'end', () => {
					const body = rewrite(
						Buffer.concat( chunks ).toString( 'utf8' ),
						port
					);
					const headers = { ...answer.headers };
					delete headers[ 'content-length' ];
					outgoing.writeHead( answer.statusCode, headers );
					outgoing.end( body );
				} );
			}
		);
		upstream.on( 'error', () => {
			if ( ! outgoing.headersSent ) {
				outgoing.writeHead( 503, { 'content-type': 'text/plain' } );
			}
			outgoing.end( NO_CHROME );
		} );
		incoming.pipe( upstream );
	} );

	// DevTools connections are WebSockets: open a raw connection to Chrome,
	// replay the upgrade request, then pass the bytes both ways.
	server.on( 'upgrade', ( incoming, socket, head ) => {
		const port = chromePort();
		if ( ! port ) {
			socket.end( 'HTTP/1.1 503 Service Unavailable\r\n\r\n' );
			return;
		}
		const upstream = connect( port, '127.0.0.1', () => {
			const lines = [ `${ incoming.method } ${ incoming.url } HTTP/1.1` ];
			for (
				let index = 0;
				index < incoming.rawHeaders.length;
				index += 2
			) {
				const name = incoming.rawHeaders[ index ];
				const value =
					name.toLowerCase() === 'host'
						? `127.0.0.1:${ port }`
						: incoming.rawHeaders[ index + 1 ];
				lines.push( `${ name }: ${ value }` );
			}
			upstream.write( lines.join( '\r\n' ) + '\r\n\r\n' );
			if ( head?.length ) {
				upstream.write( head );
			}
			socket.pipe( upstream ).pipe( socket );
		} );
		function close() {
			socket.destroy();
			upstream.destroy();
		}
		upstream.on( 'error', close );
		socket.on( 'error', close );
	} );

	return new Promise( ( resolve, reject ) => {
		server.on( 'error', reject );
		server.listen( 0, '127.0.0.1', () => {
			relayPort = server.address().port;
			resolve( { port: relayPort, close: () => server.close() } );
		} );
	} );
}
