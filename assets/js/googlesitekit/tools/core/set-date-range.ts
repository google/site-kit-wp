/**
 * Set date range tool.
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
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { DASHBOARD_VIEW_CONTEXTS } from '@/js/googlesitekit/tools/constants';
import { type ToolSettings } from '@/js/googlesitekit/tools/types';
import { setDashboardDateRange } from '@/js/util/dashboard-date-range';
import { getAvailableDateRanges } from '@/js/util/dates';

export const setDateRangeTool: ToolSettings< { days: number } > = {
	description:
		'Sets the date range used by all reports on the Site Kit dashboard.',
	inputSchema: {
		type: 'object',
		properties: {
			days: { type: 'integer', enum: [ 7, 14, 28, 90 ] },
		},
		required: [ 'days' ],
	},
	viewContexts: DASHBOARD_VIEW_CONTEXTS,
	execute( { days }, { registry } ) {
		const dateRange = `last-${ days }-days`;

		setDashboardDateRange( registry, dateRange );

		return { dateRange };
	},
	commands( { registry } ) {
		const currentDateRange = registry.select( CORE_USER ).getDateRange();

		const presets = Object.values( getAvailableDateRanges() )
			.filter( ( { slug } ) => slug !== currentDateRange )
			.map( ( { slug, label, days } ) => ( {
				id: slug,
				label: sprintf(
					/* translators: %s: Date range, e.g. "Last 7 days". */
					__( 'Set date range: %s', 'google-site-kit' ),
					label
				),
				keywords: [ __( 'date range', 'google-site-kit' ) ],
				input: { days },
			} ) );

		return Promise.resolve( presets );
	},
};
