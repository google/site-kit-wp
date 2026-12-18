/**
 * PurgeCSS configuration shared by the report command and the opt-in purge build.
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

const rootDir = path.resolve( __dirname, '../..' );

const sassDir = path.join( rootDir, 'assets/sass' ) + path.sep;

// Packages whose own JS adds class names at runtime.
const runtimePackages = [ '@material/*', 'react-joyride' ];

const content = [
	path.join( rootDir, 'assets/js/**/*.{js,jsx,ts,tsx}' ),
	path.join( rootDir, 'assets/svg/**/*.svg' ),
	path.join( rootDir, 'includes/**/*.php' ),
	...runtimePackages.flatMap( ( name ) => [
		path.join( rootDir, 'node_modules', name, '**/*.js' ),
		path.join( rootDir, 'assets/node_modules', name, '**/*.js' ),
	] ),
];

const skippedContentGlobs = [
	'**/*.test.{js,jsx,ts,tsx}',
	'**/*.stories.{js,jsx,ts,tsx}',
	'**/__snapshots__/**',
	'**/__fixtures__/**',
	'**/__factories__/**',
	'**/@material/**/node_modules/**',
	path.join( rootDir, 'includes/Core/Email_Reporting/templates/**' ),
];

// Only names in these namespaces are judged. Everything else is on markup
// from WordPress core or a third-party library, which no source file here contains.
const safelist = {
	standard: [ /^(?!googlesitekit-|mdc-)/ ],
	deep: [],
	greedy: [],
};

let dynamicPrefixes;

/**
 * Collects class name prefixes that source code completes at runtime.
 *
 * A class such as `googlesitekit-notice--${ type }` never appears whole in
 * source, so every class starting with its static part has to be kept.
 *
 * @since n.e.x.t
 *
 * @return {string[]} Prefixes such as `googlesitekit-notice--`.
 */
function getDynamicPrefixes() {
	if ( dynamicPrefixes ) {
		return dynamicPrefixes;
	}

	const assetsRequire = createRequire(
		path.join( rootDir, 'assets/package.json' )
	);
	const fastGlob = createRequire( assetsRequire.resolve( 'purgecss' ) )(
		'fast-glob'
	);
	const patterns = [
		/([A-Za-z][A-Za-z0-9_-]*(?:-|__))\$\{/g,
		/['"]([A-Za-z][A-Za-z0-9_-]*(?:-|__))['"]\s*[.+]\s*[$A-Za-z(]/g,
		// A base class handed to a component that appends BEM suffixes to it.
		/\bbase\w*\s*[=:]\s*\{?\s*['"]([A-Za-z][A-Za-z0-9_-]*)['"]/g,
	];
	const prefixes = new Set();

	for ( const file of fastGlob.sync( content, {
		ignore: skippedContentGlobs,
	} ) ) {
		const source = fs.readFileSync( file, 'utf8' );
		for ( const pattern of patterns ) {
			for ( const match of source.matchAll( pattern ) ) {
				if ( /^(googlesitekit|mdc)-/.test( match[ 1 ] ) ) {
					prefixes.add( match[ 1 ] );
				}
			}
		}
	}

	dynamicPrefixes = [ ...prefixes ].sort();

	return dynamicPrefixes;
}

/**
 * Gets the PurgeCSS options that define which selectors count as used.
 *
 * @since n.e.x.t
 *
 * @param {Object}  [args]                  Optional arguments.
 * @param {boolean} [args.keepDynamic=true] Whether to keep classes that start with a runtime-completed prefix.
 * @return {Object} PurgeCSS options without the `css` input.
 */
function getPurgeCSSOptions( { keepDynamic = true } = {} ) {
	const dynamic = keepDynamic
		? getDynamicPrefixes().map( ( prefix ) => new RegExp( `^${ prefix }` ) )
		: [];

	return {
		content,
		skippedContentGlobs,
		safelist: {
			...safelist,
			standard: [ ...safelist.standard, ...dynamic ],
		},
		fontFace: false,
		keyframes: false,
		variables: false,
	};
}

/**
 * Checks whether a stylesheet source file is one of the plugin's own Sass files.
 *
 * @since n.e.x.t
 *
 * @param {string} file Absolute path of the file being processed.
 * @return {boolean} True if the file is under `assets/sass/`.
 */
function isPluginSass( file ) {
	return !! file && path.resolve( file ).startsWith( sassDir );
}

module.exports = {
	rootDir,
	getDynamicPrefixes,
	getPurgeCSSOptions,
	isPluginSass,
};
