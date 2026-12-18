/**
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
const autoprefixer = require( 'autoprefixer' );
const cssnano = require( 'cssnano' );
const importURL = require( 'postcss-import-url' );
const presetEnv = require( 'postcss-preset-env' );

/**
 * Internal dependencies
 */
const {
	getPurgeCSSOptions,
	isPluginSass,
} = require( './webpack/purgecss.config' );

module.exports = ( api ) => {
	const plugins = [
		presetEnv(),
		importURL( { resolveUrls: true } ),
		autoprefixer( { grid: true } ),
	];

	if ( process.env.PURGE && isPluginSass( api.file ) ) {
		// Loaded lazily so the default build never touches PurgeCSS.
		const purgeCSSPlugin = require( '@fullhuman/postcss-purgecss' );
		plugins.push(
			( purgeCSSPlugin.default || purgeCSSPlugin )( getPurgeCSSOptions() )
		);
	}

	if ( process.env.NODE_ENV === 'production' ) {
		plugins.push( cssnano() );
	}

	return {
		parser: false,
		plugins,
	};
};
