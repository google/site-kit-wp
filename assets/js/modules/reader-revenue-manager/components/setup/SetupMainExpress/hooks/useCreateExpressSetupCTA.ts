/**
 * Reader Revenue Manager express setup `useCreateExpressSetupCTA` hook.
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
import type { CreateCTAParams } from '@/js/modules/reader-revenue-manager/datastore/ctas';
import { getCTAID } from '@/js/modules/reader-revenue-manager/utils/ctas';
import useCTAID from './useCTAID';
import useRefreshExpressSetupSettings, {
	type RefreshExpressSetupSettingsOptions,
} from './useRefreshExpressSetupSettings';

interface CreateExpressSetupCTAResult {
	response?: unknown;
	error?: unknown;
}

type CreateExpressSetupCTACallback = (
	params: CreateCTAParams
) => Promise< CreateExpressSetupCTAResult >;

/**
 * Gets a callback that creates a CTA during express setup, then refreshes the
 * publication and CTAs and saves the resulting settings, unless the
 * `saveSettings` option is `false`.
 *
 * Creating the CTA may make the publication live, so the onboarding state
 * saved earlier in the flow can be out of date, and the new CTA is missing
 * from the saved `configuredCTAs`.
 *
 * @since 1.191.0
 * @since 1.192.0 Sets the created CTA's identifier as the `ctaID` query arg.
 * @since n.e.x.t Added the `saveSettings` option.
 *
 * @param  options              Optional. Options.
 * @param  options.saveSettings Optional. Whether to save the settings after
 *                              the refresh. Default `true`.
 * @return {Function} Callback that takes the `createCTA()` params and resolves
 *                    to the `createCTA()` result.
 */
export default function useCreateExpressSetupCTA(
	options: RefreshExpressSetupSettingsOptions = {}
): CreateExpressSetupCTACallback {
	const { createCTA } = useDispatch( MODULES_READER_REVENUE_MANAGER );

	const refreshExpressSetupSettings =
		useRefreshExpressSetupSettings( options );

	const [ , setCTAID ] = useCTAID();

	return useCallback(
		async ( params: CreateCTAParams ) => {
			const result = await createCTA( params );

			if ( result.error ) {
				return result;
			}

			const ctaID = getCTAID(
				( result.response as { name?: string } | undefined )?.name
			);

			if ( ctaID ) {
				setCTAID( ctaID );
			}

			await refreshExpressSetupSettings();

			return result;
		},
		[ createCTA, refreshExpressSetupSettings, setCTAID ]
	);
}
