/**
 * `usePendingSetupReturnURL` hook.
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
import { useEffect, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { type Registry, type Select, useRegistry } from 'googlesitekit-data';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { getPendingSetupReturnURL } from '@/js/googlesitekit/feature-discovery/pending-setup';

/**
 * Gets the hub URL to return the user to, where the setup in progress was
 * started from the hub for the given feature.
 *
 * The URL is resolved once on mount, and whenever the feature slug changes,
 * without consuming the pending setup record.
 *
 * @since n.e.x.t
 *
 * @param {string} [featureSlug] Slug of the feature whose setup is in progress.
 * @return {(string|undefined)} The hub's admin URL, or `undefined` where the setup wasn't started from the hub for the feature.
 */
export default function usePendingSetupReturnURL(
	featureSlug?: string
): string | undefined {
	// `@wordpress/data` types `useRegistry()` as returning `Function`.
	const registry = useRegistry() as unknown as Registry;
	const [ returnURL, setReturnURL ] = useState< string | undefined >();

	useEffect( () => {
		setReturnURL( undefined );

		if ( ! featureSlug ) {
			return undefined;
		}

		let isMounted = true;

		async function resolveReturnURL( slug: string ) {
			// The hub URL is built from the site's admin URL.
			await registry.resolveSelect( CORE_SITE ).getSiteInfo();

			const url = await getPendingSetupReturnURL(
				registry.select as Select,
				slug
			);

			if ( isMounted ) {
				setReturnURL( url );
			}
		}

		resolveReturnURL( featureSlug );

		return () => {
			isMounted = false;
		};
	}, [ featureSlug, registry ] );

	return returnURL;
}
