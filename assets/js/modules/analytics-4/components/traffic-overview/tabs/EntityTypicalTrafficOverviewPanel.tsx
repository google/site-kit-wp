/**
 * Typical Traffic Overview panel for the entity dashboard.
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
 * External dependencies
 */
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { Fragment } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Select, useInViewSelect } from 'googlesitekit-data';
import ReportError from '@/js/components/ReportError';
import useCanViewSharedModule from '@/js/hooks/useCanViewSharedModule';
import TypicalTrafficBreakdown from '@/js/modules/analytics-4/components/traffic-overview/breakdown/TypicalTrafficBreakdown';
import TypicalTrafficChart from '@/js/modules/analytics-4/components/traffic-overview/charts/TypicalTrafficChart';
import TrafficOverTimeHeading from '@/js/modules/analytics-4/components/traffic-overview/components/TrafficOverTimeHeading';
import TypicalTotalVisitors from '@/js/modules/analytics-4/components/traffic-overview/components/TypicalTotalVisitors';
import { TRAFFIC_OVERVIEW_TAB_ID } from '@/js/modules/analytics-4/components/traffic-overview/constants';
import { useEntityTrafficReports } from '@/js/modules/analytics-4/components/traffic-overview/hooks/useEntityTrafficReports';
import { useTypicalTrafficDateRange } from '@/js/modules/analytics-4/components/traffic-overview/hooks/useTypicalTrafficDateRange';
import {
	getDailyTrafficFromReport,
	getMetricValue,
} from '@/js/modules/analytics-4/components/traffic-overview/utils';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';

const EntityTypicalTrafficOverviewPanel: FC = () => {
	const { totalsReport, dailyVisitsReport, breakdownValues, loaded, errors } =
		useEntityTrafficReports();

	// The panel shows its gathering-data state while the property is gathering
	// data, as the other widgets do.
	const canViewSharedAnalytics4 = useCanViewSharedModule(
		MODULE_SLUG_ANALYTICS_4
	);
	const isGatheringData = useInViewSelect< boolean | undefined >(
		( select: Select ) =>
			canViewSharedAnalytics4
				? select( MODULES_ANALYTICS_4 ).isGatheringData()
				: undefined,
		[ canViewSharedAnalytics4 ]
	);

	// The typical traffic view ends its ranges on the last full day.
	const { startDate, endDate } = useTypicalTrafficDateRange();

	const isLoading = ! loaded || isGatheringData === undefined;

	return (
		<div
			className="googlesitekit-traffic-overview__panel googlesitekit-traffic-overview__panel--typical-traffic"
			role="tabpanel"
			aria-labelledby={ TRAFFIC_OVERVIEW_TAB_ID }
		>
			{ errors.length > 0 && (
				<ReportError
					moduleSlug={ MODULE_SLUG_ANALYTICS_4 }
					error={ errors }
				/>
			) }
			{ errors.length === 0 && (
				<Fragment>
					<div className="googlesitekit-traffic-overview__summary">
						<TrafficOverTimeHeading />
						<TypicalTotalVisitors
							report={ totalsReport }
							// The panel reads no visits over the range before,
							// so the figures show no change.
							totalVisits={ {
								current: getMetricValue(
									dailyVisitsReport?.totals?.[ 0 ]
								),
							} }
							loaded={ ! isLoading }
							gatheringData={ isGatheringData }
						/>
					</div>
					<TypicalTrafficChart
						dailyTraffic={ getDailyTrafficFromReport(
							dailyVisitsReport,
							startDate,
							endDate
						) }
						loaded={ ! isLoading }
						// While the property gathers data, the chart has no
						// visits to plot, so it renders nothing.
						gatheringData={ isGatheringData }
					/>
					<TypicalTrafficBreakdown
						values={ breakdownValues }
						loaded={ ! isLoading }
						gatheringData={ isGatheringData }
					/>
				</Fragment>
			) }
		</div>
	);
};

export default EntityTypicalTrafficOverviewPanel;
