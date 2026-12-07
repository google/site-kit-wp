/**
 * Traffic Overview typical traffic availability notice.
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
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import DocumentationLink from '@/js/components/DocumentationLink';
import Notice from '@/js/components/Notice';
import { NOTICE_TYPES } from '@/js/components/Notice/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { TYPICAL_TRAFFIC_LOW_TRAFFIC_NOTICE_SLUG } from '@/js/modules/analytics-4/components/traffic-overview/constants';
import { useTypicalTrafficDateRange } from '@/js/modules/analytics-4/components/traffic-overview/hooks/useTypicalTrafficDateRange';
import {
	TypicalTrafficAvailability,
	getTypicalTrafficAvailabilityText,
} from '@/js/modules/analytics-4/components/traffic-overview/utils';
import { MONTH_IN_SECONDS } from '@/js/util/dates';

export interface TypicalTrafficAvailabilityNoticeProps {
	/** Which parts of the typical traffic view the selected date range has, as `getTypicalTrafficAvailability()` reads them. */
	availability: TypicalTrafficAvailability;
	/** Whether the panel shows the generated insights, with the `trafficInsights` feature. Without them, a range too long for the insight has nothing to explain. */
	insightsEnabled?: boolean;
	/** Whether the panel's figures have arrived. The notice waits for them, so it doesn't show before the sections around it. */
	loaded?: boolean;
}

const TypicalTrafficAvailabilityNotice: FC<
	TypicalTrafficAvailabilityNoticeProps
> = ( { availability, insightsEnabled = false, loaded = true } ) => {
	// A waiting part's notice says when to check back only for a range that
	// ends on the last day a range can end on, the last full day. An earlier
	// range never gains the history it lacks, so the notice asks for one that
	// ends later.
	const { endDate, latestDate: latestSelectableDate } =
		useTypicalTrafficDateRange();

	const { lowTraffic } = availability;

	// Only a site with low traffic has the warning, so only its notice asks
	// for the dismissed items.
	const isLowTrafficNoticeDismissed = useSelect(
		( select: Select ) =>
			lowTraffic
				? select( CORE_USER ).isItemDismissed(
						TYPICAL_TRAFFIC_LOW_TRAFFIC_NOTICE_SLUG
				  )
				: false,
		[ lowTraffic ]
	);

	const { dismissItem } = useDispatch( CORE_USER );

	if ( ! loaded ) {
		return null;
	}

	// One notice says whatever the range lacks, so notices about its parts
	// never stack.
	const text = getTypicalTrafficAvailabilityText( availability, {
		endDate,
		latestSelectableDate,
		insightsEnabled,
	} );

	if ( ! text ) {
		return null;
	}

	if ( lowTraffic ) {
		// The warning waits for the dismissed items, so a warning the user
		// has dismissed doesn't show for a moment.
		if ( isLowTrafficNoticeDismissed !== false ) {
			return null;
		}

		// Waiting doesn't bring back what a site with low traffic lacks, so
		// the design draws its notice as a warning rather than an info
		// notice.
		return (
			<Notice
				type={ NOTICE_TYPES.WARNING }
				className="googlesitekit-traffic-overview__low-traffic-notice"
				description={
					<Fragment>
						{ text }{ ' ' }
						<DocumentationLink slug="typical-traffic-low-traffic">
							{ __( 'Learn more', 'google-site-kit' ) }
						</DocumentationLink>
					</Fragment>
				}
				// The warning comes back after 30 days for a site that
				// still has low traffic, and for one whose traffic drops
				// again later.
				dismissButton={ {
					label: __( 'Got it', 'google-site-kit' ),
					onClick: () =>
						dismissItem( TYPICAL_TRAFFIC_LOW_TRAFFIC_NOTICE_SLUG, {
							expiresInSeconds: MONTH_IN_SECONDS,
						} ),
				} }
			/>
		);
	}

	return (
		// `INFO_CIRCLE` gives the info icon of the key factors' notice, and
		// the panel's styles give it its gray background.
		<Notice
			type={ NOTICE_TYPES.INFO_CIRCLE }
			className="googlesitekit-traffic-overview__availability-notice"
			description={ text }
		/>
	);
};

export default TypicalTrafficAvailabilityNotice;
