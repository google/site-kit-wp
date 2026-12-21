/**
 * Reader Revenue Manager express setup `useRefreshExpressSetupSettings` hook.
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
import { useCallback } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { useDispatch } from 'googlesitekit-data';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';

export interface RefreshExpressSetupSettingsOptions {
	/**
	 * Whether to save the settings after the refresh. Defaults to `true`.
	 * Without saving, any settings changed in the store stay unsaved.
	 */
	saveSettings?: boolean;
}

/**
 * Gets a callback that refreshes the publication and CTAs, then saves the
 * resulting settings unless told not to.
 *
 * Creating or updating a CTA may make the publication live, so the onboarding
 * state saved earlier in the flow can be out of date, and the saved
 * `configuredCTAs` can be missing the CTA or hold its old details.
 *
 * @since 1.194.0
 * @since n.e.x.t Added the `saveSettings` option.
 *
 * @param  options              Optional. Options.
 * @param  options.saveSettings Optional. Whether to save the settings after
 *                              the refresh. Default `true`.
 * @return {Function} Callback that resolves once the refresh, and any save,
 *                    finishes.
 */
export default function useRefreshExpressSetupSettings( {
	saveSettings: shouldSaveSettings = true,
}: RefreshExpressSetupSettingsOptions = {} ): () => Promise< void > {
	const {
		refreshPublication,
		refreshCTAs,
		setPublicationOnboardingStateChanged,
		saveSettings,
	} = useDispatch( MODULES_READER_REVENUE_MANAGER );

	return useCallback( async () => {
		// Request the publication and its CTAs again rather than reading the
		// selectors: their resolvers do nothing when the store already has
		// data, so selecting would not refresh it.
		await Promise.all( [ refreshPublication(), refreshCTAs() ] );

		if ( ! shouldSaveSettings ) {
			return;
		}

		// Save only after both fetches finish, as `saveSettings()` sends the
		// whole settings object from the store.
		setPublicationOnboardingStateChanged( false );
		await saveSettings();
	}, [
		refreshPublication,
		refreshCTAs,
		saveSettings,
		setPublicationOnboardingStateChanged,
		shouldSaveSettings,
	] );
}
