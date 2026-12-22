/**
 * Storybook preview config.
 *
 * Site Kit by Google, Copyright 2021 Google LLC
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
import { createMemoryHistory } from 'history';
import { Router } from 'react-router';
import { useFirstMountState, useUnmount } from 'react-use';

/**
 * Internal dependencies
 */
import '../assets/sass/wpdashboard.scss';
import '../assets/sass/adminbar.scss';
import '../assets/sass/admin.scss';
import './assets/sass/wp-admin.scss';
import './assets/sass/blocks.scss';
import './assets/sass/stories/tokens.scss';
import './assets/sass/stories/type-scale.scss';
// Ensure all globals are set up before any other imports are run.
import './polyfill-globals';
import { setUsingCache } from 'googlesitekit-api';
import { RegistryProvider } from 'googlesitekit-data';
import { createTestRegistry, provideUserInfo } from '@tests/js/test-utils';
import FeaturesProvider from '../assets/js/components/FeaturesProvider';
import InViewProvider from '../assets/js/components/InViewProvider';
import { enabledFeatures } from '../assets/js/features';
import { CORE_UI } from '../assets/js/googlesitekit/datastore/ui/constants';
import { Cell, Grid, Row } from '../assets/js/material-components';
import { bootstrapFetchMocks } from './fetch-mocks';
import { reloadForFeatures } from './utils/reloadForFeatures';
import { resetGlobals } from './utils/resetGlobals';
import { isVRT, loadVRTFonts, trackVRTStoryState } from './utils/vrt';

setUsingCache( false );

bootstrapFetchMocks();

if ( isVRT() ) {
	trackVRTStoryState();
}

// Stories must not render until the web fonts have loaded: components such as
// MDC outlined fields and `DataBlockGroup` measure text on mount, and would
// otherwise measure it in the fallback font.
export const loaders = [
	async () => {
		if ( isVRT() ) {
			await loadVRTFonts();
		}

		return {};
	},
];

const inViewState = {
	key: 'renderStory',
	value: true,
};

// Decorators run from last added to first. (Eg. In reverse order as listed.)
export const decorators = [
	( Story, { parameters, kind } ) => {
		const styles = {};

		const { padding } = parameters || {};
		if ( padding !== undefined ) {
			styles.padding = padding;
		}

		// Render block stories in non-Site Kit context.
		if ( kind.startsWith( 'Blocks/' ) ) {
			return (
				<Grid style={ styles }>
					<Story />
				</Grid>
			);
		}

		return (
			<Grid className="googlesitekit-plugin-preview js" style={ styles }>
				<Row>
					<Cell size={ 12 } className="googlesitekit-plugin">
						<Story />
					</Cell>
				</Row>
			</Grid>
		);
	},
	// Features must be set up before test registry is initialized.
	( Story, { parameters } ) => {
		const { features = [], route } = parameters;
		const isFirstMount = useFirstMountState();
		useUnmount( () => enabledFeatures.clear() );

		if ( isFirstMount ) {
			enabledFeatures.clear();
			for ( const feature of features ) {
				enabledFeatures.add( feature );
			}
		}

		const registry = createTestRegistry();
		const history = createMemoryHistory();
		const featuresToEnable = new Set( features );

		// Populate most basic data which should not affect any tests.
		provideUserInfo( registry );

		// Storybook keeps the `google.charts` global that an earlier story
		// loaded. Without this value, `GoogleChart` takes that global for a
		// copy loaded by another plugin, and renders no chart.
		registry
			.dispatch( CORE_UI )
			.setValue( 'googleChartsCollisionError', false );

		if ( route ) {
			history.push( route );
		}

		// Expose registry as global for tinkering.
		global.registry = registry;

		return (
			<InViewProvider value={ inViewState }>
				<RegistryProvider value={ registry }>
					<FeaturesProvider value={ featuresToEnable }>
						<Router history={ history }>
							<Story />
						</Router>
					</FeaturesProvider>
				</RegistryProvider>
			</InViewProvider>
		);
	},
	( Story ) => {
		resetGlobals();

		return <Story />;
	},
	// Storybook runs the last decorator first, so a story that reloads the page
	// never reaches `resetGlobals()`.
	( Story, { parameters } ) => {
		const { features = [] } = parameters;

		if ( reloadForFeatures( features ) ) {
			return null;
		}

		return <Story />;
	},
];

export const parameters = {
	layout: 'fullscreen',
	options: {
		storySort: ( a, b ) => {
			function normalize( segmentName = '' ) {
				return segmentName
					.trim()
					.replace( /^[^A-Za-z0-9]+/, '' )
					.toLowerCase();
			}

			const aParts = ( a.title || '' ).split( '/' );
			const bParts = ( b.title || '' ).split( '/' );

			const lowestNumberOfSegments = Math.min(
				aParts.length,
				bParts.length
			);

			for ( let index = 0; index < lowestNumberOfSegments; index++ ) {
				const aStorySegment = normalize( aParts[ index ] );
				const bStorySegment = normalize( bParts[ index ] );

				// Find the first segment which does not match and sort by this title.
				if ( aStorySegment !== bStorySegment ) {
					// Sort folders before files by checking if they have children.
					const aIsFolderHere = aParts.length > index + 1;
					const bIsFolderHere = bParts.length > index + 1;

					if ( aIsFolderHere !== bIsFolderHere ) {
						return aIsFolderHere ? -1 : 1;
					}
					// Otherwise, sort alphabetically by normalized segment title.
					return aStorySegment.localeCompare( bStorySegment );
				}
			}

			// Fallback to compare full normalized titles, then names for stability.
			const titleCompare = normalize( a.title ).localeCompare(
				normalize( b.title )
			);
			if ( titleCompare !== 0 ) {
				return titleCompare;
			}
			return normalize( a.name ).localeCompare( normalize( b.name ) );
		},
	},
	async puppeteerTest( page ) {
		await page.waitForTimeout( 50 );

		expect(
			await page.$eval( 'body', ( element ) =>
				element.classList.contains( 'sb-show-errordisplay' )
			)
		).toBe( false );
	},
};
