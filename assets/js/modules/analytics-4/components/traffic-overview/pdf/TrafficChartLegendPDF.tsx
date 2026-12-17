/**
 * Traffic chart legend PDF component for @react-pdf/renderer.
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
import { createPDFStyles } from '@/js/components/pdf-export/pdf-scale';
import { PDF_COLORS } from '@/js/components/pdf-export/pdf-theme';
import PDFBadge from '@/js/components/pdf-export/shared-react-pdf-components/PDFBadge';
import PDFTypography from '@/js/components/pdf-export/shared-react-pdf-components/PDFTypography';
import { getTypicalTrafficLegendItem } from '@/js/modules/analytics-4/components/traffic-overview/utils';

const styles = createPDFStyles( {
	legend: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 57,
		height: 28,
	},
	item: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
	},
	lineSwatch: {
		width: 29,
		height: 3,
		backgroundColor: PDF_COLORS.VIOLET_V_600,
	},
	// As opaque as the band the chart draws behind the line.
	areaSwatch: {
		width: 25,
		height: 10,
		opacity: 0.5,
		backgroundColor: PDF_COLORS.VIOLET_V_50,
	},
	// The dashboard's legend labels are smaller than any typography size.
	// react-pdf sets the text higher in its line than the design does, so
	// the label moves down to center on the swatch and the badge.
	label: {
		fontSize: 10,
		letterSpacing: 0.4,
		lineHeight: 1.6,
		marginTop: 3,
	},
} );

export interface TrafficChartLegendPDFProps {
	/** The number of days in the range, which the visits label names. */
	dayCount: number;
	/** Whether the chart draws the typical traffic range band. */
	hasTypicalTrafficRange: boolean;
}

const TrafficChartLegendPDF: FC< TrafficChartLegendPDFProps > = ( {
	dayCount,
	hasTypicalTrafficRange,
} ) => {
	return (
		<View style={ styles.legend }>
			<View style={ styles.item }>
				<View style={ styles.lineSwatch } />
				<PDFTypography type="body" size="small" style={ styles.label }>
					{ sprintf(
						/* translators: %d: the number of days in the selected date range, such as "28" */
						_n(
							'Visits in the last %d day',
							'Visits in the last %d days',
							dayCount,
							'google-site-kit'
						),
						dayCount
					) }
				</PDFTypography>
			</View>
			{ hasTypicalTrafficRange && (
				<View style={ styles.item }>
					<View style={ styles.areaSwatch } />
					<PDFTypography
						type="body"
						size="small"
						style={ styles.label }
					>
						{ getTypicalTrafficLegendItem( {} ).label }
					</PDFTypography>
					<PDFBadge
						label={ __( 'Beta', 'google-site-kit' ) }
						backgroundColor={ PDF_COLORS.VIOLET_V_50 }
						color={ PDF_COLORS.VIOLET_V_500 }
					/>
				</View>
			) }
		</View>
	);
};

export default TrafficChartLegendPDF;
