/**
 * Saves the configured audiences.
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
 * Internal dependencies
 */
import { type Registry } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';

/**
 * Saves the configured audiences, and clears the dismissed state of audience
 * tiles which should no longer be hidden.
 *
 * @since n.e.x.t
 *
 * @param {Object}   registry              Data registry.
 * @param {string[]} audienceResourceNames Resource names of the selected audiences.
 * @return {Promise<Object>} Object with `error` if saving the audiences failed, or `dismissedItemsError` if clearing the dismissed items failed.
 */
export async function saveConfiguredAudiences(
	registry: Registry,
	audienceResourceNames: string[]
): Promise< { error?: unknown; dismissedItemsError?: unknown } > {
	const { error } = await registry
		.dispatch( CORE_USER )
		.saveUserAudienceSettings( {
			configuredAudiences: audienceResourceNames,
		} );

	if ( error ) {
		return { error };
	}

	const dismissedItems: string[] | undefined = await registry
		.resolveSelect( CORE_USER )
		.getDismissedItems();

	const hiddenTileDismissedItems = dismissedItems?.filter( ( item ) =>
		item.startsWith( 'audience-tile-' )
	);

	// Determine the list of hidden audiences that have been unselected and need their dismissed state to be cleared.
	const hiddenAudienceDismissedItemsToClear =
		hiddenTileDismissedItems?.filter( ( item ) => {
			const audienceResourceName = item.replace( 'audience-tile-', '' );
			return ! audienceResourceNames.includes( audienceResourceName );
		} ) || [];

	// If all configured audiences are hidden, clear the dismissed state for the first one to unhide it.
	if (
		audienceResourceNames.every( ( audienceResourceName ) =>
			hiddenTileDismissedItems?.includes(
				`audience-tile-${ audienceResourceName }`
			)
		)
	) {
		hiddenAudienceDismissedItemsToClear.push(
			`audience-tile-${ audienceResourceNames[ 0 ] }`
		);
	}

	if ( hiddenAudienceDismissedItemsToClear.length === 0 ) {
		return {};
	}

	const { error: dismissedItemsError } = await registry
		.dispatch( CORE_USER )
		.removeDismissedItems( ...hiddenAudienceDismissedItemsToClear );

	return { dismissedItemsError };
}
