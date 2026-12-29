/**
 * Sources links stories.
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
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { MODULES_SEARCH_CONSOLE } from '@/js/modules/search-console/datastore/constants';
import { Story } from '@/js/types/Story';
import { provideSiteInfo, provideUserInfo } from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import SourcesLinks from './SourcesLinks';

interface SourcesLinksStoryProps {
	/** The first day the two reports cover. */
	startDate: string;
	/** The last day the two reports cover. */
	endDate: string;
}

/**
 * Sets up the Analytics property and the Search Console property each link
 * leads to a report of.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry The registry to set up.
 * @return {void}
 */
function setupRegistry( registry: WPDataRegistry ) {
	provideUserInfo( registry );
	provideSiteInfo( registry );
	registry.dispatch( MODULES_ANALYTICS_4 ).setPropertyID( '1234567890' );
	registry
		.dispatch( MODULES_SEARCH_CONSOLE )
		.setPropertyID( 'https://example.com/' );
}

function Template( { startDate, endDate }: SourcesLinksStoryProps ) {
	// The links' styles are scoped to the widget, so the story renders
	// inside it.
	return (
		<WithRegistrySetup func={ setupRegistry }>
			<div className="googlesitekit-widget--analyticsTrafficOverview">
				<SourcesLinks startDate={ startDate } endDate={ endDate } />
			</div>
		</WithRegistrySetup>
	);
}

/**
 * The footer of the Typical Traffic Overview panel names its two sources,
 * each a link to its report for the selected date range.
 */
export const Default = Template.bind( {} ) as Story< SourcesLinksStoryProps >;
Default.storyName = 'Default';
Default.args = {
	startDate: '2025-01-09',
	endDate: '2025-02-05',
};
Default.scenario = {};

export default {
	title: 'Modules/Analytics4/Components/Traffic Overview/SourcesLinks',
	component: SourcesLinks,
};
