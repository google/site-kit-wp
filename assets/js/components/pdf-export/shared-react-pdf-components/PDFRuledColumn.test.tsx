/**
 * PDFRuledColumn tests.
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
import { Text } from '@react-pdf/renderer';

/**
 * Internal dependencies
 */
import { scalePDFValue } from '@/js/components/pdf-export/pdf-scale';
import {
	renderPDFChildStyles,
	renderPDFConnectorStyles,
	renderPDFStyle,
	renderPDFText,
} from '@/js/components/pdf-export/test-utils';
import PDFRuledColumn from './PDFRuledColumn';

describe( 'PDFRuledColumn', () => {
	it( 'should render the connector with a 15 high line above the dot and no vertical margin', () => {
		const [ { container, lineAboveDot } ] = renderPDFConnectorStyles(
			<PDFRuledColumn>
				<Text>Visits by channels</Text>
			</PDFRuledColumn>
		);

		expect( lineAboveDot.height ).toBe( scalePDFValue( 15 ) );
		expect( container.marginVertical ).toBe( 0 );
	} );

	it( 'should render its children', () => {
		expect(
			renderPDFText(
				<PDFRuledColumn>
					<Text>Visits by channels</Text>
				</PDFRuledColumn>
			)
		).toEqual( [ 'Visits by channels' ] );
	} );

	it( 'should put the connector and the content side by side, with the content taking the rest of the width', () => {
		const column = (
			<PDFRuledColumn>
				<Text>Visits by channels</Text>
			</PDFRuledColumn>
		);
		const [ , content ] = renderPDFChildStyles( column );

		expect( renderPDFStyle( column ).flexDirection ).toBe( 'row' );
		expect( content ).toMatchObject( {
			flexBasis: 0,
			flexGrow: 1,
			paddingVertical: scalePDFValue( 8 ),
		} );
	} );

	it( 'should merge the style prop onto the outer view style, and override the base style where both set a value', () => {
		expect(
			renderPDFStyle(
				<PDFRuledColumn style={ { paddingRight: 16 } }>
					<Text>Visits by channels</Text>
				</PDFRuledColumn>
			)
		).toMatchObject( { flexDirection: 'row', paddingRight: 16 } );
		expect(
			renderPDFStyle(
				<PDFRuledColumn style={ { flexDirection: 'row-reverse' } }>
					<Text>Visits by channels</Text>
				</PDFRuledColumn>
			).flexDirection
		).toBe( 'row-reverse' );
	} );
} );
