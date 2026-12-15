/**
 * A PDF report row with a label, a value, and a progress bar below them.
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
 * Internal dependencies
 */
import { createPDFStyles } from '@/js/components/pdf-export/pdf-scale';
import { PDF_COLORS } from '@/js/components/pdf-export/pdf-theme';
import PDFTypography from './PDFTypography';

const styles = createPDFStyles( {
	labelRow: {
		flexDirection: 'row',
		// The row puts the value at its end. A value box that grows with
		// `textAlign: 'right'` would not: `@react-pdf` draws its text at the
		// left of the box.
		justifyContent: 'space-between',
	},
	label: {
		marginRight: 10,
		textOverflow: 'ellipsis',
		width: 170,
	},
	track: {
		backgroundColor: PDF_COLORS.SURFACES_SURFACE_1,
		borderRadius: 2,
		height: 3,
		marginTop: 3,
		// Figma draws the 3 high bar at the top of a 4 high frame, so 1 is
		// left below the bar.
		marginBottom: 1,
	},
	fill: {
		backgroundColor: PDF_COLORS.VIOLET_V_200,
		borderRadius: 2,
		height: 3,
	},
} );

export interface PDFProgressRowProps {
	/** The row's label, cut to one line with an ellipsis when it is wider than 170. */
	label: string;
	/** The value shown at the end of the row, already formatted, such as "32%". */
	value: string;
	/** The filled share of the bar, from `0` to `1`. */
	ratio: number;
}

const PDFProgressRow: FC< PDFProgressRowProps > = ( {
	label,
	value,
	ratio,
} ) => (
	<View>
		<View style={ styles.labelRow }>
			<PDFTypography
				type="label"
				size="medium"
				maxLines={ 1 }
				style={ styles.label }
			>
				{ label }
			</PDFTypography>
			<PDFTypography>{ value }</PDFTypography>
		</View>
		<View style={ styles.track }>
			{ /* `ratio > 0` is also false for `NaN`, such as a share computed as `0 / 0`. */ }
			{ ratio > 0 && (
				<View
					style={ [
						styles.fill,
						{ width: `${ Math.min( ratio, 1 ) * 100 }%` },
					] }
				/>
			) }
		</View>
	</View>
);

export default PDFProgressRow;
