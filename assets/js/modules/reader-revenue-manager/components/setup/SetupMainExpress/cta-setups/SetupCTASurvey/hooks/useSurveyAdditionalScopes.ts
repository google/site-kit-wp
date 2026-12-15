/**
 * `useSurveyAdditionalScopes` hook.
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
import { Select, useSelect } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	EDIT_SCOPE,
	MODULES_ANALYTICS_4,
} from '@/js/modules/analytics-4/datastore/constants';
import { isValidPropertyID } from '@/js/modules/analytics-4/utils/validation';
import { SURVEY_CUSTOM_DIMENSIONS } from '@/js/modules/reader-revenue-manager/datastore/constants';

// Module-level constants, so the array passed to `useExpressSetupScopes()`
// keeps the same identity across renders.
const NO_SCOPES: string[] = [];
const EDIT_SCOPES: string[] = [ EDIT_SCOPE ];

/* eslint-disable-next-line sitekit/jsdoc-no-unnamed-boolean-params */
/**
 * Gets the scopes the survey setup requires on top of the express setup's
 * own scopes.
 *
 * The Analytics edit scope is required when any survey custom dimension is
 * missing from the connected property, so that Site Kit can create it.
 *
 * @since n.e.x.t
 *
 * @param {boolean} isEnabled Whether to check the property. Pass `true` only once Analytics is connected and the user has access to its property.
 * @return {(string[]|undefined)} The additional scopes, or `undefined` while disabled or while the data is loading.
 */
export default function useSurveyAdditionalScopes(
	isEnabled: boolean
): string[] | undefined {
	const propertyID = useSelect(
		( select: Select ): string | undefined =>
			isEnabled
				? select( MODULES_ANALYTICS_4 ).getPropertyID()
				: undefined,
		[ isEnabled ]
	);

	const shouldCheck = isEnabled && isValidPropertyID( propertyID );

	const customDimensions = useSelect(
		( select: Select ): string[] | undefined =>
			shouldCheck
				? select( MODULES_ANALYTICS_4 ).getCustomDimensions(
						propertyID
				  )
				: undefined,
		[ propertyID, shouldCheck ]
	);

	const loadError = useSelect(
		( select: Select ): unknown =>
			shouldCheck
				? select( MODULES_ANALYTICS_4 ).getCustomDimensionsError(
						propertyID
				  )
				: undefined,
		[ propertyID, shouldCheck ]
	);

	const hasEditScope = useSelect(
		( select: Select ): boolean | undefined =>
			isEnabled ? select( CORE_USER ).hasScope( EDIT_SCOPE ) : undefined,
		[ isEnabled ]
	);

	if ( ! shouldCheck ) {
		return undefined;
	}

	// `useSurveyCustomDimensions()` shows the error once the express setup's
	// own scopes are granted.
	if ( loadError ) {
		return NO_SCOPES;
	}

	if ( customDimensions === undefined || hasEditScope === undefined ) {
		return undefined;
	}

	const hasMissingDimensions = SURVEY_CUSTOM_DIMENSIONS.some(
		( dimension ) => ! customDimensions.includes( dimension )
	);

	return hasMissingDimensions && ! hasEditScope ? EDIT_SCOPES : NO_SCOPES;
}
