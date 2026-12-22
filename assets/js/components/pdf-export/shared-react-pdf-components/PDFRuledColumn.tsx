/**
 * A PDF report column with a grey line and a dot down its left edge.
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
import PDFConnector from './PDFConnector';

const styles = createPDFStyles( {
	container: {
		flexDirection: 'row',
	},
	connector: {
		marginVertical: 0,
	},
	content: {
		// With an automatic basis, `@react-pdf` wraps text in the column at
		// the column's full width, without subtracting the connector, so a
		// wrapped line runs past the column's right edge.
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		paddingVertical: 8,
	},
} );

export interface PDFRuledColumnProps {
	/** Styles to merge onto the outer view's base styles. */
	style?: Style | Style[];
}

const PDFRuledColumn: FC< PDFRuledColumnProps > = ( { style, children } ) => {
	const baseStyles: Style[] = [ styles.container ];

	return (
		<View style={ style ? baseStyles.concat( style ) : baseStyles }>
			<PDFConnector
				lineAboveDotHeight={ 15 }
				style={ styles.connector }
			/>
			<View style={ styles.content }>{ children }</View>
		</View>
	);
};

export default PDFRuledColumn;
