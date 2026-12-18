#!/usr/bin/env node
/* eslint-disable no-console */

/**
 * Reports unused selectors in the built admin stylesheets.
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
const fs = require( 'fs' );
const { createRequire } = require( 'module' );
const path = require( 'path' );
const zlib = require( 'zlib' );

/**
 * Internal dependencies
 */
const {
	rootDir,
	getDynamicPrefixes,
	getPurgeCSSOptions,
} = require( '../assets/webpack/purgecss.config' );

// The CSS toolchain is installed for the `assets` workspace.
const assetsRequire = createRequire(
	path.join( rootDir, 'assets/package.json' )
);
const postcss = assetsRequire( 'postcss' );
const { PurgeCSS } = assetsRequire( 'purgecss' );

const STYLESHEETS = [
	'googlesitekit-admin-css',
	'googlesitekit-adminbar-css',
	'googlesitekit-wp-dashboard-css',
	'googlesitekit-authorize-application-css',
];

const CSS_DIR = path.join( rootDir, 'dist/assets/css' );
const OUTPUT_DIR = path.join( rootDir, '.purgecss-report' );
const TOP_SELECTORS_PER_ORIGIN = 15;

function fail( message ) {
	console.error( message );
	process.exit( 1 );
}

function kb( bytes ) {
	return `${ ( bytes / 1024 ).toFixed( 1 ) } KB`;
}

function percent( part, whole ) {
	return whole ? `${ ( ( part / whole ) * 100 ).toFixed( 1 ) }%` : '0.0%';
}

function normalizeSelector( selector ) {
	return selector.replace( /\s+/g, ' ' ).trim();
}

/**
 * Finds the built file for a stylesheet, with or without a content hash.
 *
 * @since n.e.x.t
 *
 * @param {string} dir  Directory to look in.
 * @param {string} name Stylesheet entry name.
 * @return {string|undefined} Absolute path, if the file exists.
 */
function findStylesheet( dir, name ) {
	const pattern = new RegExp( `^${ name }(-[a-f0-9]+)?(\\.min)?\\.css$` );
	const file = fs.existsSync( dir )
		? fs.readdirSync( dir ).find( ( entry ) => pattern.test( entry ) )
		: undefined;

	return file ? path.join( dir, file ) : undefined;
}

/**
 * Names the Sass partial or third-party package a compiled rule came from.
 *
 * @since n.e.x.t
 *
 * @param {Object} rule PostCSS rule parsed with its source map.
 * @return {string} Origin label.
 */
function getOrigin( rule ) {
	const start = rule.source?.start;
	const original =
		start && rule.source.input.origin( start.line, start.column );
	const file = original?.file || original?.url;

	if ( ! file ) {
		return '(unmapped)';
	}

	const normalized = decodeURIComponent( file )
		.replace( /^file:\/\//, '' )
		.replace( /^webpack:\/\/[^/]*\//, '' )
		.replace( /\\/g, '/' );

	const packageMatch = normalized.match(
		/node_modules\/((?:@[^/]+\/)?[^/]+)/
	);
	if ( packageMatch ) {
		return packageMatch[ 1 ];
	}

	const sassMatch = normalized.match( /assets\/sass\/(.+)$/ );
	if ( sassMatch ) {
		return sassMatch[ 1 ];
	}

	return normalized.replace( /^\.\//, '' );
}

async function reportStylesheet( name, purgeCSS ) {
	const file = findStylesheet( CSS_DIR, name );
	if ( ! file ) {
		fail(
			`Missing ${ name } in ${ CSS_DIR }. Run "npm run build:dev" first.`
		);
	}
	if ( ! fs.existsSync( `${ file }.map` ) ) {
		fail(
			`Missing source map ${ file }.map. Run "npm run build:dev" first.`
		);
	}

	const css = fs.readFileSync( file, 'utf8' );
	async function purge( options ) {
		const [ purged ] = await purgeCSS.purge( {
			...options,
			css: [ { raw: css, name: file } ],
			rejected: true,
		} );

		return purged;
	}
	const result = await purge( getPurgeCSSOptions() );
	const unguarded = await purge(
		getPurgeCSSOptions( { keepDynamic: false } )
	);

	const rejected = new Set( result.rejected.map( normalizeSelector ) );
	const root = postcss.parse( css, { from: file } );
	const origins = {};
	let totalSelectors = 0;
	let rejectedSelectors = 0;

	root.walkRules( ( rule ) => {
		if ( rule.parent?.type === 'atrule' && /keyframes$/.test( rule.parent.name ) ) {
			return;
		}

		const selectors = rule.selectors.map( normalizeSelector );
		const removed = selectors.filter( ( selector ) =>
			rejected.has( selector )
		);
		totalSelectors += selectors.length;

		if ( ! removed.length ) {
			return;
		}

		const origin = getOrigin( rule );
		origins[ origin ] ||= { selectors: [], bytes: 0 };
		origins[ origin ].selectors.push( ...removed );
		if ( removed.length === selectors.length ) {
			origins[ origin ].bytes += Buffer.byteLength( rule.toString() );
		}

		rejectedSelectors += removed.length;
	} );

	const bytes = Buffer.byteLength( css );
	const purgedBytes = Buffer.byteLength( result.css );

	return {
		name,
		bytes,
		purgedBytes,
		removedBytes: bytes - purgedBytes,
		totalSelectors,
		rejectedSelectors,
		keptAsDynamic: unguarded.rejected.length - result.rejected.length,
		origins: Object.entries( origins )
			.map( ( [ origin, data ] ) => ( { origin, ...data } ) )
			.sort( ( a, b ) => b.bytes - a.bytes ),
	};
}

function toMarkdown( reports, dynamicPrefixes ) {
	const lines = [
		'# Unused selectors in the built admin stylesheets',
		'',
		'Sizes are for the unminified development build. Run with `--sizes` for shipped sizes.',
		'',
		'| Stylesheet | Size | Removable | Selectors | Unused | Kept as dynamic |',
		'|---|---|---|---|---|---|',
		...reports.map(
			( report ) =>
				`| ${ report.name } | ${ kb( report.bytes ) } | ${ kb(
					report.removedBytes
				) } (${ percent( report.removedBytes, report.bytes ) }) | ${
					report.totalSelectors
				} | ${ report.rejectedSelectors } (${ percent(
					report.rejectedSelectors,
					report.totalSelectors
				) }) | ${ report.keptAsDynamic } |`
		),
		'',
		'"Kept as dynamic" counts selectors that match no whole class name in source but start with a prefix that source code completes at runtime. They are not reported or removed.',
	];

	for ( const report of reports ) {
		lines.push( '', `## ${ report.name }`, '' );
		lines.push( '| Origin | Unused selectors | Whole rules removed |' );
		lines.push( '|---|---|---|' );
		for ( const origin of report.origins ) {
			lines.push(
				`| ${ origin.origin } | ${ origin.selectors.length } | ${ kb(
					origin.bytes
				) } |`
			);
		}
		for ( const origin of report.origins ) {
			lines.push( '', `### ${ origin.origin }`, '' );
			lines.push(
				...origin.selectors
					.slice( 0, TOP_SELECTORS_PER_ORIGIN )
					.map( ( selector ) => `- \`${ selector }\`` )
			);
			if ( origin.selectors.length > TOP_SELECTORS_PER_ORIGIN ) {
				lines.push(
					`- and ${
						origin.selectors.length - TOP_SELECTORS_PER_ORIGIN
					} more in report.json`
				);
			}
		}
	}

	lines.push(
		'',
		'## Class name prefixes completed at runtime',
		'',
		...dynamicPrefixes.map( ( prefix ) => `- \`${ prefix }\`` )
	);

	return lines.join( '\n' ) + '\n';
}

async function runReport() {
	const purgeCSS = new PurgeCSS();
	const dynamicPrefixes = getDynamicPrefixes();

	const reports = [];
	for ( const name of STYLESHEETS ) {
		reports.push(
			await reportStylesheet( name, purgeCSS )
		);
	}

	console.table(
		reports.map( ( report ) => ( {
			stylesheet: report.name,
			size: kb( report.bytes ),
			removable: `${ kb( report.removedBytes ) } (${ percent(
				report.removedBytes,
				report.bytes
			) })`,
			selectors: report.totalSelectors,
			unused: report.rejectedSelectors,
			'kept as dynamic': report.keptAsDynamic,
		} ) )
	);

	for ( const report of reports ) {
		console.log( `\n${ report.name }: top origins of unused styles` );
		console.table(
			report.origins.slice( 0, 10 ).map( ( origin ) => ( {
				origin: origin.origin,
				'unused selectors': origin.selectors.length,
				'whole rules removed': kb( origin.bytes ),
			} ) )
		);
	}

	fs.mkdirSync( OUTPUT_DIR, { recursive: true } );
	fs.writeFileSync(
		path.join( OUTPUT_DIR, 'report.json' ),
		JSON.stringify( { reports, dynamicPrefixes }, null, '\t' )
	);
	fs.writeFileSync(
		path.join( OUTPUT_DIR, 'report.md' ),
		toMarkdown( reports, dynamicPrefixes )
	);
	console.log( `\nFull report written to ${ OUTPUT_DIR }` );
}

function measure( file ) {
	const contents = fs.readFileSync( file );

	return {
		raw: contents.length,
		gzip: zlib.gzipSync( contents, { level: 9 } ).length,
	};
}

/**
 * Compares shipped stylesheet sizes between two build output directories.
 *
 * @since n.e.x.t
 *
 * @param {string} baselineDir Directory holding the default production CSS.
 * @param {string} purgedDir   Directory holding the purged production CSS.
 */
function runSizes( baselineDir, purgedDir ) {
	const rows = STYLESHEETS.map( ( name ) => {
		const baselineFile = findStylesheet( baselineDir, name );
		const purgedFile = findStylesheet( purgedDir, name );
		if ( ! baselineFile || ! purgedFile ) {
			fail( `Missing ${ name } in ${ baselineDir } or ${ purgedDir }.` );
		}

		const baseline = measure( baselineFile );
		const purged = measure( purgedFile );

		return {
			stylesheet: name,
			raw: kb( baseline.raw ),
			'raw purged': kb( purged.raw ),
			'raw saved': percent( baseline.raw - purged.raw, baseline.raw ),
			gzip: kb( baseline.gzip ),
			'gzip purged': kb( purged.gzip ),
			'gzip saved': percent( baseline.gzip - purged.gzip, baseline.gzip ),
			bytes: { baseline, purged },
		};
	} );

	console.table( rows.map( ( { bytes, ...row } ) => row ) );

	fs.mkdirSync( OUTPUT_DIR, { recursive: true } );
	fs.writeFileSync(
		path.join( OUTPUT_DIR, 'sizes.json' ),
		JSON.stringify( rows, null, '\t' )
	);
}

const args = process.argv.slice( 2 );

if ( args[ 0 ] === '--sizes' ) {
	if ( args.length !== 3 ) {
		fail( 'Usage: purgecss-report.js --sizes <baseline dir> <purged dir>' );
	}
	runSizes( path.resolve( args[ 1 ] ), path.resolve( args[ 2 ] ) );
} else {
	runReport().catch( ( error ) => fail( error.stack || error.message ) );
}
