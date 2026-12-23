/**
 * Common webpack config partial.
 *
 * Site Kit by Google, Copyright 2023 Google LLC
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
const path = require( 'path' );

/**
 * Internal dependencies
 */
const features = require( '../feature-flags.json' );

const rootDir = path.resolve( __dirname, '..' );

exports.rootDir = rootDir;

exports.formattedFeaturesToPHPArray = features
	.map( ( feature ) => `'${ feature }'` )
	.join( ',' );

function projectPath( relativePath ) {
	return path.resolve( fs.realpathSync( process.cwd() ), relativePath );
}

exports.projectPath = projectPath;

exports.resolve = {
	alias: {
		'@': path.resolve( rootDir, 'assets' ),
		'@wordpress/api-fetch__non-shim': require.resolve(
			'@wordpress/api-fetch'
		),
		'@wordpress/api-fetch$': path.resolve(
			rootDir,
			'assets/js/api-fetch-shim.ts'
		),
		'@wordpress/i18n__non-shim': require.resolve( '@wordpress/i18n' ),
		// React 17 ships `jsx-runtime` as a file but does not expose it via an
		// `exports` field, so ESM packages (e.g. `@react-pdf/renderer`) that
		// import `react/jsx-runtime` fail webpack's strict resolution. Pin the
		// extension explicitly until React 18 is adopted.
		'react/jsx-runtime$': require.resolve( 'react/jsx-runtime.js' ),
		'react/jsx-dev-runtime$': require.resolve( 'react/jsx-dev-runtime.js' ),
	},
	extensions: [ '.tsx', '.ts', '.js', '.jsx', '.mjs' ],
	modules: [ projectPath( '.' ), 'node_modules' ],
};

const manifestTemplate = `<?php
/**
 * @package   Google\\Site_Kit
 * @copyright ${ new Date().getFullYear() } Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

return array(
	{{assets}}
);
`;

exports.manifestTemplate = manifestTemplate;

exports.configTemplate = `<?php
/**
 * @package   Google\\Site_Kit
 * @copyright ${ new Date().getFullYear() } Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

return array(
	'features' => {{features}},
);
`;

const manifestSeed = {};
exports.manifestArgs = ( mode ) => ( {
	fileName: path.resolve( rootDir, 'dist/manifest.php' ),
	seed: manifestSeed,
	generate( seedObj, files ) {
		function entry( filename, hash ) {
			if ( mode === 'production' ) {
				return [ filename, null ];
			}
			return [ filename, hash ];
		}
		files.forEach( ( file ) => {
			if ( file.name.match( /\.css$/ ) ) {
				// CSS file paths contain the destination directory which needs to be stripped
				// because the MiniCssExtractPlugin does not have separate
				// options for `file` and `path` like normal entries.
				seedObj[ file.chunk.name ] = entry(
					path.basename( file.path ),
					file.chunk.contentHash[ 'css/mini-extract' ]
				);
			} else if ( file.chunk.name === 'runtime' ) {
				seedObj[ 'googlesitekit-runtime' ] = entry(
					file.path,
					file.chunk.contentHash.javascript
				);
			} else if ( file.isInitial ) {
				// Normal entries.
				seedObj[ file.chunk.name ] = entry(
					file.path,
					file.chunk.contentHash.javascript
				);
			}
		} );
		return seedObj;
	},
	serialize( manifest ) {
		const handles = Object.keys( manifest ).map( ( key ) =>
			key.replace( /\.(css|js)$/, '' )
		);
		const maxLen = Math.max( ...handles.map( ( key ) => key.length ) );

		function arrayToPHP( values ) {
			return `array( ${ values
				.map( ( value ) =>
					Array.isArray( value )
						? arrayToPHP( value )
						: JSON.stringify( value )
				)
				.join( ', ' ) } )`;
		}

		function manifestEntryToPHP( [ handle, entry ] ) {
			const alignment = ''.padEnd( maxLen - handle.length );
			return `'${ handle }' ${ alignment }=> ${ arrayToPHP( entry ) },`;
		}

		const content = manifestTemplate.replace(
			'{{assets}}',
			Object.entries( manifest ).map( manifestEntryToPHP ).join( '\n\t' )
		);

		return content;
	},
} );

const siteKitExternals = {
	'googlesitekit-api': [ 'googlesitekit', 'api' ],
	'googlesitekit-data': [ 'googlesitekit', 'data' ],
	'googlesitekit-feature-discovery': [ 'googlesitekit', 'featureDiscovery' ],
	'googlesitekit-modules': [ 'googlesitekit', 'modules' ],
	'googlesitekit-intents': [ 'googlesitekit', 'intents' ],
	'googlesitekit-tools': [ 'googlesitekit', 'tools' ],
	'googlesitekit-widgets': [ 'googlesitekit', 'widgets' ],
	'googlesitekit-notifications': [ 'googlesitekit', 'notifications' ],
	'googlesitekit-components': [ 'googlesitekit', 'components' ],
	'@wordpress/i18n': [ 'googlesitekit', 'i18n' ],
};

exports.siteKitExternals = siteKitExternals;

exports.externals = { ...siteKitExternals };

/**
 * SVGR replaces its default SVGO configuration with a custom one rather than
 * merging the two. So this object sets SVGR's own defaults,
 * `removeViewBox: false` and `prefixIds`, next to the override below.
 */
const svgoConfig = {
	plugins: [
		{
			name: 'preset-default',
			params: {
				overrides: {
					removeViewBox: false,
					// Curve-to-arc conversion is lossy and visibly distorts
					// exactly overlapping shapes.
					convertPathData: false,
					// A path-level `fill="none"` duplicates the root's value,
					// but it is what protects stroke-based icons from
					// container CSS that sets `fill` on the svg element.
					removeUnknownsAndDefaults: {
						uselessOverrides: false,
					},
				},
			},
		},
		'prefixIds',
	],
};

/**
 * Renders a source SVG file with `@react-pdf/renderer` primitives.
 *
 * The library parses no SVG markup and draws its own `Svg`, `Path`, and `G`
 * components. SVGR's `native` mode already renames each element to that set, so
 * this template only redirects the import. An element that the library doesn't
 * export fails at render, rather than dropping a shape with no error.
 *
 * @since 1.184.0
 *
 * @param {Object}   variables               The component name and the JSX that SVGR built from the file.
 * @param {string}   variables.componentName The generated component's name.
 * @param {Object}   variables.jsx           The drawing, as JSX.
 * @param {Object}   context                 SVGR's template helpers.
 * @param {Function} context.tpl             SVGR's Babel template tag.
 * @return {Object} The generated module's AST.
 */
function reactPDFTemplate( variables, { tpl } ) {
	return tpl`
import { Circle, ClipPath, Defs, Ellipse, G, Image, Line, LinearGradient, Path, Polygon, Polyline, RadialGradient, Rect, Stop, Svg, Text, Tspan } from '@react-pdf/renderer';

const ${ variables.componentName } = ( props ) => ${ variables.jsx };

export default ${ variables.componentName };
`;
}

const svgRule = {
	test: /\.svg$/,
	oneOf: [
		{
			resourceQuery: /url/,
			use: 'url-loader',
		},
		{
			// A PDF icon imports its source SVG with `?pdf`. The report then
			// renders the whole drawing: every shape, each shape's own fill,
			// and the fill rule. `currentColor` becomes the caller's `color`.
			resourceQuery: /pdf/,
			use: [
				{
					loader: '@svgr/webpack',
					options: {
						native: true,
						dimensions: false,
						template: reactPDFTemplate,
						replaceAttrValues: {
							currentColor: '{props.color}',
						},
						svgoConfig,
					},
				},
			],
		},
		{
			resourceQuery: /path/,
			type: 'asset/resource',
			generator: {
				filename: 'images/[name]-[contenthash][ext]',
			},
		},
		{
			use: [
				{
					loader: '@svgr/webpack',
					options: {
						// Strip width & height attributes in SVGs to allow
						// manual override using props.
						dimensions: false,
						svgoConfig,
					},
				},
			],
		},
	],
};

exports.svgRule = svgRule;

const ttfRule = {
	test: /\.ttf$/,
	type: 'asset/resource',
	generator: {
		filename: 'fonts/[name]-[contenthash][ext]',
	},
};

exports.ttfRule = ttfRule;

/**
 * An import of a PNG never reads the picture. Webpack copies the file into the
 * build folder under a unique name, and the import holds the URL of that copy.
 */
const pngRule = {
	test: /\.png$/,
	type: 'asset/resource',
	generator: {
		filename: 'images/[name]-[contenthash][ext]',
	},
};

exports.pngRule = pngRule;

exports.createRules = ( mode ) => [
	svgRule,
	ttfRule,
	pngRule,
	{
		test: /\.tsx?$/,
		exclude: /node_modules/,
		use: [
			{
				loader: 'babel-loader',
				options: {
					sourceMap: mode !== 'production',
					babelrc: false,
					configFile: false,
					cacheDirectory: true,
					presets: [
						'@babel/preset-typescript',
						'@wordpress/default',
						'@babel/preset-react',
					],
				},
			},
		],
	},
	{
		test: /\.jsx?$/,
		exclude: /node_modules/,
		use: [
			{
				loader: 'babel-loader',
				options: {
					sourceMap: mode !== 'production',
					babelrc: false,
					configFile: false,
					cacheDirectory: true,
					presets: [ '@wordpress/babel-preset-default' ],
				},
			},
		],
	},
];

// Get the app version from the google-site-kit.php file - optional chaining operator not supported here
const googleSiteKitFile = fs.readFileSync(
	path.resolve( rootDir, 'google-site-kit.php' ),
	'utf8'
);
const googleSiteKitVersion = googleSiteKitFile.match(
	/(?<='GOOGLESITEKIT_VERSION',\s+')\d+.\d+.\d+(?=')/gi
);
exports.GOOGLESITEKIT_VERSION = googleSiteKitVersion
	? googleSiteKitVersion[ 0 ]
	: '';

const corePackages = [
	'api-fetch',
	'block-editor',
	'blocks',
	'components',
	'compose',
	'data',
	'dom-ready',
	'editor',
	'edit-post',
	'element',
	'icons',
	'keycodes',
	'plugins',
	'url',
];

exports.corePackages = corePackages;

const gutenbergExternals = {
	'@wordpress/i18n': [ 'googlesitekit', 'i18n' ],
	'googlesitekit-api': [ 'googlesitekit', 'api' ],
	'googlesitekit-data': [ 'googlesitekit', 'data' ],
	'googlesitekit-modules': [ 'googlesitekit', 'modules' ],
};

exports.gutenbergExternals = gutenbergExternals;

corePackages.forEach( ( name ) => {
	gutenbergExternals[ `@wordpress-core/${ name }` ] = [
		'wp',
		name.replace( /-([a-z])/g, ( match, letter ) => letter.toUpperCase() ),
	];
} );
