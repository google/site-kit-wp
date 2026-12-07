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
import { hasNoRecordedTraffic } from '@/js/modules/analytics-4/components/traffic-overview/utils';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { DecodedBenchmarkingResponse } from '@/js/modules/analytics-4/utils/benchmarking/types';

/**
 * Checks whether the typical traffic view shows its gathering-data state.
 *
 * The view shows it while the Analytics property is gathering data, and while
 * Analytics has no data for the property yet. `isGatheringData()` stops
 * waiting for data three days after the property is created, so the second
 * comes from the benchmarking response, which says when the site has no
 * recorded traffic up to the end of the selected range.
 *
 * @since n.e.x.t
 *
 * @param {Object} [benchmarkingResponse] Optional. The benchmarking response for the selected range, or `undefined` while there is none, as on the entity dashboard, which requests none.
 * @return {(boolean|undefined)} Whether the view shows its gathering-data state, or `undefined` until it is known whether the property is gathering data.
 */
export function useTypicalTrafficGatheringData(
	benchmarkingResponse?: DecodedBenchmarkingResponse
): boolean | undefined {
	const canViewSharedAnalytics4 = useCanViewSharedModule(
		MODULE_SLUG_ANALYTICS_4
	);

	const isPropertyGatheringData = useInViewSelect< boolean | undefined >(
		( select: Select ) =>
			canViewSharedAnalytics4
				? select( MODULES_ANALYTICS_4 ).isGatheringData()
				: undefined,
		[ canViewSharedAnalytics4 ]
	);

	if ( isPropertyGatheringData === undefined ) {
		return undefined;
	}

	return (
		isPropertyGatheringData || hasNoRecordedTraffic( benchmarkingResponse )
	);
}
