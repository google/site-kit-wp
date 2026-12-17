/**
 * PDFInsightNotice tests.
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
import { ComponentProps } from 'react';

/**
 * Internal dependencies
 */
import { scalePDFValue } from '@/js/components/pdf-export/pdf-scale';
import {
	renderPDFChildStyles,
	renderPDFStyle,
	renderPDFText,
} from '@/js/components/pdf-export/test-utils';
import { PDFIcon } from '@/js/components/pdf-export/types';
import PDFInsightNotice from './PDFInsightNotice';

/**
 * Stands in for a PDF icon and writes the size it is drawn at as text.
 *
 * @since n.e.x.t
 *
 * @param props      Icon props.
 * @param props.size The size the notice draws the icon at.
 * @return The size, as text.
 */
function IconWithSize( { size }: ComponentProps< PDFIcon > ) {
	return <Text>{ `Icon ${ size }` }</Text>;
}

describe( 'PDFInsightNotice', () => {
	it( 'should render the message as text', () => {
		expect(
			renderPDFText(
				<PDFInsightNotice Icon={ IconWithSize }>
					Your site’s traffic since yesterday is typical
				</PDFInsightNotice>
			)
		).toContain( 'Your site’s traffic since yesterday is typical' );
	} );

	it( 'should render the icon passed in Icon at size 18', () => {
		expect(
			renderPDFText(
				<PDFInsightNotice Icon={ IconWithSize }>
					Your site’s traffic since yesterday is typical
				</PDFInsightNotice>
			)
		).toContain( 'Icon 18' );
	} );

	it( 'should draw the box in light blue, the icon circle in mid blue, and the message in dark blue', () => {
		const notice = (
			<PDFInsightNotice Icon={ IconWithSize }>
				Your site’s traffic since yesterday is typical
			</PDFInsightNotice>
		);
		const [ iconCircle, message ] = renderPDFChildStyles( notice );

		expect( renderPDFStyle( notice ).backgroundColor ).toBe( '#dce8ff' );
		expect( iconCircle.backgroundColor ).toBe( '#bed4ff' );
		expect( message.color ).toBe( '#1b3870' );
	} );

	it( 'should keep the box at least 72 high, with the icon circle centered and the message wrapping beside it', () => {
		const notice = (
			<PDFInsightNotice Icon={ IconWithSize }>
				Your site’s traffic since yesterday is typical
			</PDFInsightNotice>
		);
		const box = renderPDFStyle( notice );
		const [ , message ] = renderPDFChildStyles( notice );

		expect( box.minHeight ).toBe( scalePDFValue( 72 ) );
		expect( box.height ).toBeUndefined();
		expect( box.alignItems ).toBe( 'center' );
		expect( message.flexBasis ).toBe( 0 );
	} );

	it( 'should merge the style prop on top of the box style', () => {
		const box = renderPDFStyle(
			<PDFInsightNotice
				Icon={ IconWithSize }
				style={ { backgroundColor: '#bed4ff' } }
			>
				Your site’s traffic since yesterday is typical
			</PDFInsightNotice>
		);

		expect( box.backgroundColor ).toBe( '#bed4ff' );
		expect( box.borderRadius ).toBe( scalePDFValue( 8 ) );
	} );
} );
