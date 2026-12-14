#!/usr/bin/env node
/* eslint-disable no-console */

/**
 * Renders the Mermaid diagrams in a Markdown file to PNGs.
 *
 * Usage: node markdown-mermaid-to-png.ts [--check] [--puppeteer-config <file>] <input.md>
 *
 * Replaces each ```mermaid fence with an image linking to the rendered PNG
 * at `diagrams/<input>-NN.png`, writing `<input>-rendered.md`. PNGs are
 * prefixed with the input's name so documents sharing a directory don't
 * overwrite each other's diagrams. Diagrams render to a temporary directory
 * first, and replace the input's PNGs only if every one renders, so a failure
 * leaves the previous PNGs and `<input>-rendered.md` untouched. With `--check`,
 * the diagrams are only validated, and nothing is written next to the input.
 *
 * A Puppeteer config is passed to mmdc as `--puppeteerConfigFile`: the file
 * given by `--puppeteer-config`, or else `design-doc/puppeteer-config.json` if
 * it exists. The latter is ignored by git, for per-machine settings such as
 * `{"executablePath":"/opt/google/chrome/chrome"}` where Chrome's sandbox is
 * unavailable to Puppeteer's own Chrome.
 */

/**
 * External dependencies
 */
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

type MmdcCommand = [ command: string, args: string[] ];

// Pinned so npx doesn't run whatever version was published most recently. An
// `mmdc` already on the PATH is used as is.
const MERMAID_CLI_PACKAGE = '@mermaid-js/mermaid-cli@12.2.0';

// Per-machine Puppeteer config, used when `--puppeteer-config` isn't given.
const LOCAL_PUPPETEER_CONFIG = fileURLToPath(
	new URL( '../../design-doc/puppeteer-config.json', import.meta.url )
);

const USAGE =
	'Usage: node markdown-mermaid-to-png.ts [--check] [--puppeteer-config <file>] <input.md>\n\n' +
	'  --check                    Render every diagram to a temporary directory to\n' +
	'                             validate it, without writing anything next to the input.\n' +
	'  --puppeteer-config <file>  Puppeteer config for mmdc. Defaults to\n' +
	'                             design-doc/puppeteer-config.json, if it exists.';

function ensureDir( dirPath: string ): void {
	fs.mkdirSync( dirPath, { recursive: true } );
}

function errorMessage( err: unknown ): string {
	return err instanceof Error ? err.message : String( err );
}

/**
 * Returns the command and leading arguments used to run the Mermaid CLI:
 * `mmdc` if it is on the PATH, otherwise `mmdc` fetched on demand via `npx`.
 *
 * @since n.e.x.t
 *
 * @return The command, and an array of arguments to pass before mmdc's own.
 */
function resolveMmdc(): MmdcCommand {
	const probe = spawnSync( 'mmdc', [ '--version' ], { stdio: 'ignore' } );
	if ( ! probe.error ) {
		return [ 'mmdc', [] ];
	}
	return [ 'npx', [ '-y', '-p', MERMAID_CLI_PACKAGE, 'mmdc' ] ];
}

/**
 * Checks whether a file is a diagram rendered from the given document, named
 * `<inputBase>-NN.png`.
 *
 * @since n.e.x.t
 *
 * @param  file      File name in the diagrams directory.
 * @param  inputBase Base name of the input document, without `.md`.
 * @return {boolean} True if the file is one of the document's diagrams.
 */
function isOwnDiagram( file: string, inputBase: string ): boolean {
	return (
		file.startsWith( `${ inputBase }-` ) &&
		/^\d+\.png$/.test( file.slice( inputBase.length + 1 ) )
	);
}

/**
 * Replaces the document's diagrams in the diagrams directory with the ones just
 * rendered, removing any it no longer has. Other documents' diagrams in the
 * same directory are left alone.
 *
 * @since n.e.x.t
 *
 * @param  renderDir  Directory the diagrams were rendered to.
 * @param  diagramDir The document's diagrams directory.
 * @param  inputBase  Base name of the input document, without `.md`.
 * @return {void}
 */
function replaceDiagrams(
	renderDir: string,
	diagramDir: string,
	inputBase: string
): void {
	ensureDir( diagramDir );
	for ( const file of fs.readdirSync( diagramDir ) ) {
		if ( isOwnDiagram( file, inputBase ) ) {
			fs.unlinkSync( path.join( diagramDir, file ) );
		}
	}
	// Copied rather than moved, since the temporary directory may be on another
	// file system.
	for ( const file of fs.readdirSync( renderDir ) ) {
		fs.copyFileSync(
			path.join( renderDir, file ),
			path.join( diagramDir, file )
		);
	}
}

function renderDiagram(
	mmdc: MmdcCommand,
	body: string,
	index: number,
	diagramDir: string,
	prefix: string
): string {
	const [ command, commandArgs ] = mmdc;
	const paddedIndex = String( index ).padStart( 2, '0' );
	const outFilename = `${ prefix }-${ paddedIndex }.png`;
	const outPngPath = path.join( diagramDir, outFilename );
	const tmpPath = path.join(
		os.tmpdir(),
		`mmd-${ process.pid }-${ index }.mmd`
	);

	fs.writeFileSync( tmpPath, body, 'utf8' );

	// An opaque background keeps dark text legible when the doc is viewed in
	// dark mode.
	const result = spawnSync(
		command,
		[
			...commandArgs,
			'--input',
			tmpPath,
			'--output',
			outPngPath,
			'--backgroundColor',
			'white',
			'--scale',
			'3',
		],
		{
			encoding: 'utf8',
			stdio: 'pipe',
		}
	);

	try {
		fs.unlinkSync( tmpPath );
	} catch {}

	if ( result.status !== 0 || result.error ) {
		const errMsg = result.stderr || result.error?.message || '(no output)';
		throw new Error(
			`mmdc exited ${ result.status } for diagram ${ paddedIndex }:\n${ errMsg }`
		);
	}

	console.log( `  [${ paddedIndex }] → ${ outPngPath }` );
	return outFilename;
}

interface Options {
	check: boolean;
	puppeteerConfig: string | null;
	input: string;
}

/**
 * Parses the command-line arguments, exiting with usage on invalid input.
 *
 * The Puppeteer config is the file given by `--puppeteer-config`, or else
 * `design-doc/puppeteer-config.json` if it exists, or else none.
 *
 * @since n.e.x.t
 *
 * @param  args Command-line arguments, without the node and script paths.
 * @return {Options} The parsed options.
 */
function parseArgs( args: string[] ): Options {
	let check = false;
	let puppeteerConfig: string | null = null;
	const positional: string[] = [];

	for ( let index = 0; index < args.length; index++ ) {
		if ( args[ index ] === '--check' ) {
			check = true;
		} else if (
			args[ index ] === '--puppeteer-config' &&
			args[ index + 1 ]
		) {
			puppeteerConfig = path.resolve( args[ ++index ] );
		} else {
			positional.push( args[ index ] );
		}
	}

	if ( positional.length !== 1 ) {
		console.error( USAGE );
		process.exit( 1 );
	}

	if ( puppeteerConfig && ! fs.existsSync( puppeteerConfig ) ) {
		console.error( `File not found: ${ puppeteerConfig }` );
		process.exit( 1 );
	}

	if ( ! puppeteerConfig && fs.existsSync( LOCAL_PUPPETEER_CONFIG ) ) {
		puppeteerConfig = LOCAL_PUPPETEER_CONFIG;
	}

	return { check, puppeteerConfig, input: positional[ 0 ] };
}

function main(): void {
	const { check, puppeteerConfig, input } = parseArgs(
		process.argv.slice( 2 )
	);

	const mmdc = resolveMmdc();
	if ( puppeteerConfig ) {
		console.log( `Using Puppeteer config ${ puppeteerConfig }` );
		mmdc[ 1 ].push( '--puppeteerConfigFile', puppeteerConfig );
	}

	const inputPath = path.resolve( input );

	if ( ! fs.existsSync( inputPath ) ) {
		console.error( `File not found: ${ inputPath }` );
		process.exit( 1 );
	}

	const inputDir = path.dirname( inputPath );
	const inputBase = path.basename( inputPath, '.md' );
	const diagramDir = path.join( inputDir, 'diagrams' );
	const outputPath = path.join( inputDir, `${ inputBase }-rendered.md` );
	const renderDir = fs.mkdtempSync( path.join( os.tmpdir(), 'mmd-' ) );

	const src = fs.readFileSync( inputPath, 'utf8' );

	// Matches fenced mermaid blocks flush with the left margin.
	// The `m` flag makes ^ anchor to line start, so indented fences
	// (inside blockquotes, etc.) are intentionally skipped.
	const MERMAID_FENCE = /^```mermaid\n([\s\S]*?)^```$/gm;

	let diagramIndex = 0;
	const errors: string[] = [];

	const rendered = src.replace(
		MERMAID_FENCE,
		( fullMatch: string, body: string ) => {
			diagramIndex++;
			try {
				const outFilename = renderDiagram(
					mmdc,
					body,
					diagramIndex,
					renderDir,
					inputBase
				);
				return `![Diagram ${ diagramIndex }](diagrams/${ outFilename })`;
			} catch ( err ) {
				errors.push( errorMessage( err ) );
				console.error( `  Error: ${ errorMessage( err ) }` );
				return fullMatch;
			}
		}
	);

	console.log(
		`\nDone. ${
			diagramIndex - errors.length
		}/${ diagramIndex } diagrams rendered.`
	);

	if ( ! check ) {
		if ( errors.length === 0 ) {
			replaceDiagrams( renderDir, diagramDir, inputBase );
			fs.writeFileSync( outputPath, rendered, 'utf8' );
			console.log( `Output: ${ outputPath }` );
		} else {
			console.error(
				'Nothing was written: the previous diagrams and rendered copy are unchanged.'
			);
		}
	}

	fs.rmSync( renderDir, { recursive: true, force: true } );

	if ( errors.length > 0 ) {
		process.exit( 1 );
	}
}

main();
