/**
 * Traffic insight reset notice stories.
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
import { Story } from '@/js/types/Story';
import { provideSiteInfo, provideUserCapabilities } from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import TrafficInsightResetNotice, {
	TrafficInsightResetNoticeProps,
} from './TrafficInsightResetNotice';

/**
 * Sets up a user who can set up Site Kit, who sees the notice, and the site
 * info the reset button reads.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry The registry to set up.
 * @return {void}
 */
function setupRegistry( registry: WPDataRegistry ) {
	provideSiteInfo( registry );
	provideUserCapabilities( registry );
}

function Template( { siteNotFound }: TrafficInsightResetNoticeProps ) {
	// The notice's styles are scoped to the widget and the panel, so the story
	// renders inside both.
	return (
		<WithRegistrySetup func={ setupRegistry }>
			<div className="googlesitekit-widget--analyticsTrafficOverview">
				<div className="googlesitekit-traffic-overview__panel googlesitekit-traffic-overview__panel--typical-traffic">
					<TrafficInsightResetNotice siteNotFound={ siteNotFound } />
				</div>
			</div>
		</WithRegistrySetup>
	);
}

/**
 * The Site Kit service has no record of the site, so the notice takes the
 * place of the generated insights and offers a reset of Site Kit.
 */
export const SiteNotFound = Template.bind(
	{}
) as Story< TrafficInsightResetNoticeProps >;
SiteNotFound.storyName = 'Site Not Found';
SiteNotFound.args = {
	siteNotFound: true,
};
SiteNotFound.scenario = {};

export default {
	title: 'Modules/Analytics4/Components/Traffic Overview/TrafficInsightResetNotice',
	component: TrafficInsightResetNotice,
};
