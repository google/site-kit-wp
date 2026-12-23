/**
 * Tag Manager TrackingOverlapNotice stories.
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
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { parseLiveContainerVersionIDs } from '@/js/modules/tagmanager/datastore/__factories__/utils';
import * as fixtures from '@/js/modules/tagmanager/datastore/__fixtures__';
import { MODULES_TAGMANAGER } from '@/js/modules/tagmanager/datastore/constants';
import { Story } from '@/js/types/Story';
import { provideModules, provideSiteInfo } from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import TrackingOverlapNotice from './TrackingOverlapNotice';

function Template() {
	function setupRegistry( registry: WPDataRegistry ) {
		const liveContainerVersion =
			fixtures.liveContainerVersions.web.googleTag;
		const { accountID, internalContainerID } =
			parseLiveContainerVersionIDs( liveContainerVersion );

		provideSiteInfo( registry );
		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, active: true, connected: true },
		] );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			measurementID: 'G-ABC12DE34F',
			googleTagID: 'GT-ABC1234',
		} );
		registry
			.dispatch( CORE_SITE )
			.receiveGetConversionTrackingSettings( { enabled: true } );
		registry.dispatch( MODULES_TAGMANAGER ).receiveGetSettings( {
			accountID,
			internalContainerID,
		} );
		registry
			.dispatch( MODULES_TAGMANAGER )
			.receiveGetLiveContainerVersion( liveContainerVersion, {
				accountID,
				internalContainerID,
			} );
	}

	return (
		<WithRegistrySetup func={ setupRegistry }>
			<TrackingOverlapNotice />
		</WithRegistrySetup>
	);
}

export const Default = Template.bind( {} ) as Story;
Default.storyName = 'Default';
Default.scenario = {};

export default {
	title: 'Modules/TagManager/Components/TrackingOverlapNotice',
	component: TrackingOverlapNotice,
};
