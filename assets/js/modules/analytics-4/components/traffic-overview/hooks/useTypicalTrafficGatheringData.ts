/**
 * Traffic Overview `useTypicalTrafficGatheringData` hook.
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
import { Select, useInViewSelect } from 'googlesitekit-data';
import useCanViewSharedModule from '@/js/hooks/useCanViewSharedModule';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';

/**
 * Checks whether the typical traffic view shows its gathering-data state.
 *
 * The view shows it while the Analytics property is gathering data, as every
 * other Analytics widget does. Once `isGatheringData()` stops waiting for
 * data, three days after the property is created, a property that Analytics
 * still has no data for shows the view's zero-data state, as the other
 * widgets show theirs.
 *
 * @since 1.194.0
 *
 * @return {(boolean|undefined)} Whether the view shows its gathering-data state, or `undefined` until it is known whether the property is gathering data.
 */
export function useTypicalTrafficGatheringData(): boolean | undefined {
	const canViewSharedAnalytics4 = useCanViewSharedModule(
		MODULE_SLUG_ANALYTICS_4
	);

	return useInViewSelect< boolean | undefined >(
		( select: Select ) =>
			canViewSharedAnalytics4
				? select( MODULES_ANALYTICS_4 ).isGatheringData()
				: undefined,
		[ canViewSharedAnalytics4 ]
	);
}
