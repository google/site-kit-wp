/**
 * Traffic header metrics PDF component for @react-pdf/renderer.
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
import { View } from '@react-pdf/renderer';
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { __, _n, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import getPDFTileChange from '@/js/components/pdf-export/getPDFTileChange';
import { createPDFStyles } from '@/js/components/pdf-export/pdf-scale';
import { PDF_COLORS } from '@/js/components/pdf-export/pdf-theme';
import PDFChangeBadge from '@/js/components/pdf-export/shared-react-pdf-components/PDFChangeBadge';
import PDFTypography from '@/js/components/pdf-export/shared-react-pdf-components/PDFTypography';
import { numFmt } from '@/js/util';
import { TypicalTrafficOverviewPDFData } from './getTypicalTrafficOverviewPDFData';

const styles = createPDFStyles( {
	container: {
		flexDirection: 'row',
		alignItems: 'flex-start',
		gap: 36,
	},
	totalVisits: {
		flexDirection: 'row',
		gap: 16,
		// A minimum rather than a fixed width, so a wide total pushes the
		// divider along instead of running over it.
		minWidth: 248,
		paddingRight: 36,
		borderRightWidth: 1,
		borderRightStyle: 'solid',
		borderRightColor: PDF_COLORS.SURFACES_SURFACE_1,
	},
	// The design's box is 6px shorter than the value's line height, which
	// lines the value's top up with the badge. A fixed height shorter than the
	// line height would make react-pdf drop the text.
	totalVisitsValue: {
		marginTop: -6,
	},
	change: {
		alignItems: 'flex-start',
		gap: 3,
		paddingVertical: 9,
	},
	secondary: {
		color: PDF_COLORS.SURFACES_ON_SURFACE_VARIANT,
	},
	// The design centers the value's 28px line in a 32px box.
	uniqueVisitors: {
		paddingTop: 6,
		paddingBottom: 4,
	},
} );

export interface TrafficHeaderMetricsPDFProps {
	/** The visits over the range, and over the range before it. */
	totalVisits: NonNullable<
		TypicalTrafficOverviewPDFData[ 'data' ]
	>[ 'totalVisits' ];
	/** The unique visitors over the range. */
	uniqueVisitors: number;
	/** The number of days in the range, which the comparison label names. */
	dayCount: number;
}

const TrafficHeaderMetricsPDF: FC< TrafficHeaderMetricsPDFProps > = ( {
	totalVisits,
	uniqueVisitors,
	dayCount,
} ) => {
	// No previous visits print no change, as on the dashboard.
	const { change, changeType } = getPDFTileChange(
		totalVisits.previous || 0,
		totalVisits.current
	);

	const showChange =
		totalVisits.previous !== undefined && !! change && dayCount > 0;

	return (
		<View style={ styles.container }>
			<View style={ styles.totalVisits }>
				<View>
					<PDFTypography
						type="display"
						size="large"
						style={ styles.totalVisitsValue }
					>
						{ numFmt( totalVisits.current ) }
					</PDFTypography>
					<PDFTypography type="body" size="medium">
						{ __( 'Total visits', 'google-site-kit' ) }
					</PDFTypography>
				</View>
				{ showChange && (
					<View style={ styles.change }>
						<PDFChangeBadge
							change={ change }
							changeType={ changeType }
						/>
						<PDFTypography
							type="body"
							size="small"
							style={ styles.secondary }
						>
							{ sprintf(
								/* translators: %d: number of days in the comparison period */
								_n(
									'Vs. prev. %d day',
									'Vs. prev. %d days',
									dayCount,
									'google-site-kit'
								),
								dayCount
							) }
						</PDFTypography>
					</View>
				) }
			</View>
			<View style={ styles.uniqueVisitors }>
				<PDFTypography
					type="headline"
					size="small"
					style={ styles.secondary }
				>
					{ numFmt( uniqueVisitors ) }
				</PDFTypography>
				<PDFTypography
					type="body"
					size="small"
					style={ styles.secondary }
				>
					{ __( 'Unique visitors', 'google-site-kit' ) }
				</PDFTypography>
			</View>
		</View>
	);
};

export default TrafficHeaderMetricsPDF;
