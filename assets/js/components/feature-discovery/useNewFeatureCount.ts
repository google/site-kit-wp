/**
 * New feature count hook.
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
import { useMemo } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import { CORE_FEATURE_DISCOVERY } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { getFreshFeatureCount } from '@/js/util/features-badge';

/**
 * Gets the number of unread features in the What's new list.
 *
 * Returns the cached count while it is fresh, and otherwise calculates it.
 *
 * @since n.e.x.t
 *
 * @param {Object}  options               Options.
 * @param {boolean} options.enabled       Whether to get the count. Nothing is selected while this is `false`.
 * @param {boolean} [options.ignoreCache] Optional. Whether to always calculate the count. Default `false`.
 * @return {(number|undefined)} Number of unread features, or `undefined` while it loads or when not enabled.
 */
export default function useNewFeatureCount( {
	enabled,
	ignoreCache = false,
}: {
	enabled: boolean;
	ignoreCache?: boolean;
} ): number | undefined {
	// `useSelect()` shallow-compares the result and keeps the previous object
	// if nothing changed. A new array always counts as changed, so the
	// modules are joined into a string.
	const fingerprint:
		| { connectedModulesKey: string; userID: number }
		| undefined = useSelect(
		( select: Select ) => {
			if ( ! enabled ) {
				return undefined;
			}

			const modules = select( CORE_MODULES ).getModules();
			const userID = select( CORE_USER ).getID();

			if ( ! modules || userID === undefined ) {
				return undefined;
			}

			return {
				connectedModulesKey: Object.keys( modules )
					.filter( ( slug ) =>
						select( CORE_MODULES ).isModuleConnected( slug )
					)
					.join( ',' ),
				userID,
			};
		},
		[ enabled ]
	);

	// Read once per fingerprint, so a count this page writes later does not
	// replace the count it calculates.
	const cachedCount = useMemo( () => {
		if ( ! fingerprint || ignoreCache ) {
			return null;
		}

		const { connectedModulesKey, userID } = fingerprint;

		return getFreshFeatureCount( {
			connectedModules: connectedModulesKey
				? connectedModulesKey.split( ',' )
				: [],
			pluginVersion: global.GOOGLESITEKIT_VERSION,
			userID,
		} );
	}, [ fingerprint, ignoreCache ] );

	return useSelect(
		( select: Select ) => {
			if ( fingerprint === undefined ) {
				return undefined;
			}

			// `cachedCount` is always `null` with `ignoreCache`, so the count is
			// then always calculated.
			if ( cachedCount !== null ) {
				return cachedCount;
			}

			return select( CORE_FEATURE_DISCOVERY ).getNewFeatureCount();
		},
		[ fingerprint, cachedCount ]
	);
}
