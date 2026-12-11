#!/usr/bin/env node
/**
 * The qa-browser launcher starts Playwright MCP attached to the QA Chrome,
 * through a relay that follows whichever Chrome the run tools open, with the
 * layout-shift and error observer loaded into every page.
 *
 * Every platform's manifest starts this file rather than Playwright MCP
 * directly, so its flags live in one place, the observer is found next to this
 * file on any platform, and Playwright runs in the same workspace as qa-run
 * (named screenshots and videos are saved relative to it).
 */

/**
 * External dependencies
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Internal dependencies
 */
import { WORKSPACE } from '../qa-run/lib/config.js';
import { publishedChromePort } from '../qa-run/lib/session.js';
import { startRelay } from './relay.js';

const PLAYWRIGHT_MCP = '@playwright/mcp@0.0.86';

mkdirSync( WORKSPACE, { recursive: true } );

// Playwright connects to the relay, which follows whichever Chrome qa-run
// opens for the agent.
const relay = await startRelay( publishedChromePort );

const args = [
	'-y',
	PLAYWRIGHT_MCP,
	'--cdp-endpoint',
	`http://127.0.0.1:${ relay.port }`,
	'--caps',
	'vision,devtools',
	'--viewport-size',
	'1440x900',
	'--console-level',
	'warning',
	'--init-script',
	join( dirname( fileURLToPath( import.meta.url ) ), 'observers.js' ),
	'--output-dir',
	join( WORKSPACE, 'runs', '_mcp-output' ),
	// Use the workspace as the root for file paths on every platform, rather
	// than whatever roots (if any) the client advertises.
	'--ignore-roots',
	// Show saved files' full paths, so the agent finds them whatever its own
	// working folder is.
	'--file-paths',
	'absolute',
	'--redact-url-params',
	'code,access_token,id_token,state,nonce',
	'--codegen',
	'none',
	'--timeout-action',
	'10000',
];

// Prefer the npx that came with this Node.js: GUI apps may start servers
// without Homebrew's folder on PATH.
const bundledNpx = join( dirname( process.execPath ), 'npx' );
const child = spawn( existsSync( bundledNpx ) ? bundledNpx : 'npx', args, {
	cwd: WORKSPACE,
	stdio: 'inherit',
} );

child.on( 'exit', ( code, signal ) => process.exit( signal ? 1 : code ?? 0 ) );
child.on( 'error', ( error ) => {
	process.stderr.write(
		`qa-browser: could not start Playwright MCP: ${ error.message }\n`
	);
	process.exit( 1 );
} );

for ( const signal of [ 'SIGINT', 'SIGTERM', 'SIGHUP' ] ) {
	process.on( signal, () => child.kill( signal ) );
}
