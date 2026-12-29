/**
 * Tag Manager factory utils.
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
 * Internal dependencies
 */
import * as fixtures from '@/js/modules/tagmanager/datastore/__fixtures__';
import { MODULES_TAGMANAGER } from '@/js/modules/tagmanager/datastore/constants';
import {
	buildLiveContainerVersionAMP,
	buildLiveContainerVersionWeb,
} from './builders';

export function parseLiveContainerVersionIDs(
	{ accountId, containerId, container }, // eslint-disable-line sitekit/acronym-case
	callback
) {
	const ids = {
		accountID: accountId, // eslint-disable-line sitekit/acronym-case
		containerID: container.publicId, // eslint-disable-line sitekit/acronym-case
		ampContainerID: container.publicId, // eslint-disable-line sitekit/acronym-case
		internalContainerID: containerId, // eslint-disable-line sitekit/acronym-case
		internalAMPContainerID: containerId, // eslint-disable-line sitekit/acronym-case
	};
	if ( callback ) {
		callback( ids );
	}
	return ids;
}

/**
 * Receives a live container version along with its account and container, and selects them.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry             Data registry.
 * @param {Object} liveContainerVersion Live container version of a web container.
 */
export function receiveAndSelectLiveContainer(
	registry,
	liveContainerVersion
) {
	const { accountID, containerID, internalContainerID } =
		parseLiveContainerVersionIDs( liveContainerVersion );

	registry
		.dispatch( MODULES_TAGMANAGER )
		.receiveGetAccounts( fixtures.accounts );
	registry
		.dispatch( MODULES_TAGMANAGER )
		.receiveGetContainers( [ liveContainerVersion.container ], {
			accountID,
		} );
	registry
		.dispatch( MODULES_TAGMANAGER )
		.receiveGetLiveContainerVersion( liveContainerVersion, {
			accountID,
			internalContainerID,
		} );
	registry.dispatch( MODULES_TAGMANAGER ).setAccountID( accountID );
	registry.dispatch( MODULES_TAGMANAGER ).setContainerID( containerID );
	registry
		.dispatch( MODULES_TAGMANAGER )
		.setInternalContainerID( internalContainerID );
}

export function createBuildAndReceivers( registry ) {
	return {
		buildAndReceiveWebAndAMP: ( {
			webPropertyID,
			ampPropertyID,
			accountID = '12345',
		} = {} ) => {
			const liveContainerVersionWeb = buildLiveContainerVersionWeb( {
				accountID,
				propertyID: webPropertyID,
			} );
			const liveContainerVersionAMP = buildLiveContainerVersionAMP( {
				accountID,
				propertyID: ampPropertyID,
			} );
			registry.dispatch( MODULES_TAGMANAGER ).setAccountID( accountID );
			parseLiveContainerVersionIDs(
				liveContainerVersionWeb,
				( { containerID, internalContainerID } ) => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setContainerID( containerID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalContainerID( internalContainerID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion(
							liveContainerVersionWeb,
							{ accountID, internalContainerID }
						);
				}
			);
			parseLiveContainerVersionIDs(
				liveContainerVersionAMP,
				( { containerID, internalContainerID } ) => {
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setAMPContainerID( containerID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.setInternalAMPContainerID( internalContainerID );
					registry
						.dispatch( MODULES_TAGMANAGER )
						.receiveGetLiveContainerVersion(
							liveContainerVersionAMP,
							{ accountID, internalContainerID }
						);
				}
			);
			return {
				accountID,
				liveContainerVersionWeb,
				liveContainerVersionAMP,
			};
		},
	};
}
