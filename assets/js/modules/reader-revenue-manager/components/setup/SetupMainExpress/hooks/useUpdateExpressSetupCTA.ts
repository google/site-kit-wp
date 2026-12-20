/**
 * Reader Revenue Manager express setup `useUpdateExpressSetupCTA` hook.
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
import type { UpdateCTAParams } from '@/js/modules/reader-revenue-manager/datastore/ctas';
import useRefreshExpressSetupSettings, {
	type RefreshExpressSetupSettingsOptions,
} from './useRefreshExpressSetupSettings';

interface UpdateExpressSetupCTAResult {
	response?: unknown;
	error?: unknown;
}

type UpdateExpressSetupCTACallback = (
	params: UpdateCTAParams
) => Promise< UpdateExpressSetupCTAResult >;

/**
 * Gets a callback that updates a CTA during express setup, then refreshes the
 * publication and CTAs and saves the resulting settings, unless the
 * `saveSettings` option is `false`.
 *
 * Updating the CTA may make the publication live, so the onboarding state
 * saved earlier in the flow can be out of date, and the saved `configuredCTAs`
 * still hold the CTA's previous details.
 *
 * @since 1.194.0
 * @since n.e.x.t Added the `saveSettings` option.
 *
 * @param  options              Optional. Options.
 * @param  options.saveSettings Optional. Whether to save the settings after
 *                              the refresh. Default `true`.
 * @return {Function} Callback that takes the `updateCTA()` params and resolves
 *                    to the `updateCTA()` result.
 */
export default function useUpdateExpressSetupCTA(
	options: RefreshExpressSetupSettingsOptions = {}
): UpdateExpressSetupCTACallback {
	const { updateCTA } = useDispatch( MODULES_READER_REVENUE_MANAGER );

	const refreshExpressSetupSettings =
		useRefreshExpressSetupSettings( options );

	return useCallback(
		async ( params: UpdateCTAParams ) => {
			const result = await updateCTA( params );

			if ( result.error ) {
				return result;
			}

			await refreshExpressSetupSettings();

			return result;
		},
		[ refreshExpressSetupSettings, updateCTA ]
	);
}
