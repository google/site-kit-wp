/**
 * PostCSS configuration.
 *
 * Site Kit by Google, Copyright 2025 Google LLC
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
const tailwindModule = require( '@tailwindcss/postcss' );
const autoprefixer = require( 'autoprefixer' );
const cssnano = require( 'cssnano' );
const postcss = require( 'postcss' );
const postcssImport = require( 'postcss-import' );
const importURL = require( 'postcss-import-url' );
const postcssNestedModule = require( 'postcss-nested' );
const presetEnv = require( 'postcss-preset-env' );

const postcssNested = postcssNestedModule.default || postcssNestedModule;
const tailwindcss = tailwindModule.default || tailwindModule;

/**
 * Runs groups of plugins one after the other, each group on the result of the
 * previous one.
 *
 * PostCSS runs every plugin's `Once` hook before any plugin's visitors, so in
 * a single run Tailwind would see nested rules before they are flattened.
 *
 * @since n.e.x.t
 *
 * @param {Array<Array<Object>>} passes Plugin groups, in order.
 * @return {Object} PostCSS plugin.
 */
function inSequence( passes ) {
	return {
		postcssPlugin: 'googlesitekit-css-passes',
		async Once( root, { result } ) {
			let current = root;
			for ( const plugins of passes ) {
				const passResult = await postcss( plugins ).process( current, {
					...result.opts,
					map: false,
				} );
				result.messages.push( ...passResult.messages );
				current = passResult.root;
			}
			if ( current !== root ) {
				root.removeAll();
				root.append( current.nodes );
			}
		},
	};
}
inSequence.postcss = true;

const passes = [
	// 1. Inline Site Kit's own imports (Tailwind's are left to Tailwind), then
	// flatten nesting the way Sass did: `.a { .b & {} }` becomes `.b .a`,
	// without the `:is()` that native nesting uses, which would change
	// specificity.
	[
		postcssImport( {
			filter: ( path ) => ! path.startsWith( 'tailwindcss' ),
		} ),
		postcssNested(),
	],
	// 2. Tailwind: theme, `@apply`, `@variant`, `@utility` and utilities, then
	// flatten the nesting that `@apply` of nested utilities leaves.
	[ tailwindcss( { optimize: false } ), postcssNested() ],
	// 3. Browser support. The cascade layers polyfill is off: the only layer
	// is Tailwind's `@layer properties` fallback, and the polyfill would raise
	// the specificity of every other rule to keep them above it.
	[
		presetEnv( { features: { 'cascade-layers': false } } ),
		importURL( { resolveUrls: true } ),
		autoprefixer( { grid: true } ),
	],
];

if ( process.env.NODE_ENV === 'production' ) {
	passes.push( [ cssnano() ] );
}

module.exports = {
	parser: false,
	plugins: [ inSequence( passes ) ],
};
