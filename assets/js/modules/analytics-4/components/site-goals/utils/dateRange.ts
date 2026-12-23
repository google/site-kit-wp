/**
 * Site Goals date range utilities.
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
import { Select } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { ReportOptions } from '@/js/modules/analytics-4/datastore/types';
import { getDayCount, getPreviousDate } from '@/js/util';

/** The dates the Site Goals widgets request reports for. */
type SiteGoalsDateRange = Pick<
	ReportOptions,
	'startDate' | 'endDate' | 'compareStartDate' | 'compareEndDate'
>;

/**
 * Selects the dates of the selected date range, as the Site Goals widgets use
 * them.
 *
 * The dashboard's date ranges can end on the reference date, today. The Site
 * Goals widgets end theirs the day before it, the last full day, so on "Last 28
 * days" their numbers cover the same days as the AI insight above them.
 *
 * @since n.e.x.t
 *
 * @param {Select}  select            The registry `select` function.
 * @param {Object}  [options]         Optional. The date range options.
 * @param {boolean} [options.compare] Optional. Whether to include the dates of the range just before the selected one. Defaults to `false`.
 * @return {SiteGoalsDateRange} The dates.
 */
export function selectSiteGoalsDateRangeDates(
	select: Select,
	{ compare = false }: { compare?: boolean } = {}
): SiteGoalsDateRange {
	return select( CORE_USER ).getDateRangeDates( {
		compare,
		referenceDate: getPreviousDate(
			select( CORE_USER ).getReferenceDate(),
			1
		),
	} );
}

/**
 * Selects the number of days the Site Goals widgets show for the selected date
 * range.
 *
 * `getDateRangeNumberOfDays()` counts up to the reference date. For a custom
 * range of 28 days that ends today, it returns 28, while the widgets show 27.
 *
 * @since n.e.x.t
 *
 * @param {Select} select The registry `select` function.
 * @return {number} The number of days.
 */
export function selectSiteGoalsDateRangeDays( select: Select ): number {
	const { startDate, endDate } = selectSiteGoalsDateRangeDates( select );

	return getDayCount( startDate, endDate );
}
