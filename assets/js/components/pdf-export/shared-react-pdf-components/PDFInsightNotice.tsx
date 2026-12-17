/**
 * A light blue PDF report notice with a round icon beside its message.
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
import type { Style } from '@react-pdf/stylesheet';
import { FC } from 'react';

/**
 * Internal dependencies
 */
import { createPDFStyles } from '@/js/components/pdf-export/pdf-scale';
import { PDF_COLORS } from '@/js/components/pdf-export/pdf-theme';
import { PDFIcon } from '@/js/components/pdf-export/types';
import PDFTypography from './PDFTypography';

const styles = createPDFStyles( {
	box: {
		alignItems: 'center',
		backgroundColor: PDF_COLORS.BLUE_B_50,
		borderRadius: 8,
		flexDirection: 'row',
		// Figma draws the box 72 high for a message of one or two lines, and a
		// longer message makes the box taller instead of overflowing it.
		minHeight: 72,
		paddingHorizontal: 24,
		paddingVertical: 16,
	},
	iconCircle: {
		alignItems: 'center',
		backgroundColor: PDF_COLORS.BLUE_B_100,
		borderRadius: 15,
		height: 30,
		justifyContent: 'center',
		marginRight: 10,
		width: 30,
	},
	message: {
		color: PDF_COLORS.BLUE_B_700,
		// With an automatic basis, `@react-pdf` wraps the message at the box's
		// full width, without subtracting the icon circle, so a long message
		// runs into the box's right padding.
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
	},
} );

export interface PDFInsightNoticeProps {
	/** The icon drawn in the circle beside the message. */
	Icon: PDFIcon;
	/** Styles to merge onto the box's base styles. */
	style?: Style | Style[];
}

const PDFInsightNotice: FC< PDFInsightNoticeProps > = ( {
	Icon,
	style,
	children,
} ) => {
	const baseStyles: Style[] = [ styles.box ];

	return (
		<View style={ style ? baseStyles.concat( style ) : baseStyles }>
			<View style={ styles.iconCircle }>
				<Icon size={ 18 } />
			</View>
			<PDFTypography style={ styles.message }>{ children }</PDFTypography>
		</View>
	);
};

export default PDFInsightNotice;
