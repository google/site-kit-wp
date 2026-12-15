/**
 * `useSurveyAnalyticsGate` hook.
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
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import type { ErrorObject } from '@/js/util/errors';

export type SurveyAnalyticsGateState =
	| { status: 'pending' }
	| { status: 'analytics-not-connected' }
	| { status: 'no-property-access' }
	| { status: 'failed'; error: ErrorObject }
	| { status: 'ready' };

const PENDING_STATE: SurveyAnalyticsGateState = { status: 'pending' };
const NOT_CONNECTED_STATE: SurveyAnalyticsGateState = {
	status: 'analytics-not-connected',
};
const NO_ACCESS_STATE: SurveyAnalyticsGateState = {
	status: 'no-property-access',
};
const READY_STATE: SurveyAnalyticsGateState = { status: 'ready' };

/**
 * Checks that Google Analytics is connected and that the current user has
 * access to the connected property, both of which the survey setup requires.
 *
 * @since n.e.x.t
 *
 * @return {Object} The gate state: `pending` while the checks run,
 *                  `analytics-not-connected`, `no-property-access`, `failed`
 *                  with the error of the access check, or `ready`.
 */
export default function useSurveyAnalyticsGate(): SurveyAnalyticsGateState {
	const isAnalyticsConnected = useSelect(
		( select: Select ): boolean | undefined =>
			select( CORE_MODULES ).isModuleConnected( MODULE_SLUG_ANALYTICS_4 ),
		[]
	);

	// The access is checked only once Analytics is connected, since the
	// check needs a connected property.
	const hasPropertyAccess = useSelect(
		( select: Select ): boolean | undefined =>
			isAnalyticsConnected
				? select( CORE_MODULES ).hasModuleAccess(
						MODULE_SLUG_ANALYTICS_4
				  )
				: undefined,
		[ isAnalyticsConnected ]
	);

	const accessError = useSelect(
		( select: Select ): ErrorObject | undefined =>
			isAnalyticsConnected
				? select( CORE_MODULES ).getErrorForAction(
						'checkModuleAccess',
						[ MODULE_SLUG_ANALYTICS_4 ]
				  )
				: undefined,
		[ isAnalyticsConnected ]
	);

	if ( isAnalyticsConnected === false ) {
		return NOT_CONNECTED_STATE;
	}

	if ( accessError ) {
		return { status: 'failed', error: accessError };
	}

	if ( hasPropertyAccess === false ) {
		return NO_ACCESS_STATE;
	}

	if ( hasPropertyAccess === true ) {
		return READY_STATE;
	}

	return PENDING_STATE;
}
