/**
 * PDFProgressRow tests.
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
import TestRenderer from 'react-test-renderer';

/**
 * Internal dependencies
 */
import { scalePDFValue } from '@/js/components/pdf-export/pdf-scale';
import {
	flattenPDFStyle,
	renderPDFText,
} from '@/js/components/pdf-export/test-utils';
import PDFProgressRow from './PDFProgressRow';

/**
 * Renders a progress row and reads the bar it draws below the label and value.
 *
 * @since n.e.x.t
 *
 * @param ratio The filled share of the bar.
 * @return The track's style, and the fill's style or `undefined` when the row draws no fill.
 */
function renderBar( ratio: number ) {
	const tree = TestRenderer.create(
		<PDFProgressRow label="Direct" value="32%" ratio={ ratio } />
	).toJSON() as TestRenderer.ReactTestRendererJSON;
	const track = tree.children?.[ 1 ] as TestRenderer.ReactTestRendererJSON;
	const fill = track.children?.[ 0 ] as
		| TestRenderer.ReactTestRendererJSON
		| undefined;

	return {
		track: flattenPDFStyle( track.props.style ),
		fill: fill && flattenPDFStyle( fill.props.style ),
	};
}

describe( 'PDFProgressRow', () => {
	it( 'should render the label and the value as text', () => {
		expect(
			renderPDFText(
				<PDFProgressRow label="Direct" value="32%" ratio={ 0.32 } />
			)
		).toEqual( [ 'Direct', '32%' ] );
	} );

	it( 'should render the label 170 wide in the medium label type, cut to one line with an ellipsis, 10 before the value', () => {
		// The label is the first text the row renders, before the value.
		const [ label ] = TestRenderer.create(
			<PDFProgressRow label="Direct" value="32%" ratio={ 0.32 } />
		).root.findAllByType( Text );

		expect( flattenPDFStyle( label.props.style ) ).toMatchObject( {
			fontWeight: 500,
			marginRight: scalePDFValue( 10 ),
			maxLines: 1,
			textOverflow: 'ellipsis',
			width: scalePDFValue( 170 ),
		} );
	} );

	it( 'should put the value at the end of the row, after the label', () => {
		const tree = TestRenderer.create(
			<PDFProgressRow label="Direct" value="32%" ratio={ 0.32 } />
		).toJSON() as TestRenderer.ReactTestRendererJSON;
		const labelRow = tree
			.children?.[ 0 ] as TestRenderer.ReactTestRendererJSON;

		expect( flattenPDFStyle( labelRow.props.style ) ).toMatchObject( {
			flexDirection: 'row',
			justifyContent: 'space-between',
		} );
	} );

	it( 'should draw the fill at the ratio share of the track width', () => {
		expect( renderBar( 0.25 ).fill?.width ).toBe( '25%' );
	} );

	it.each( [
		[ 'zero', 0 ],
		[ 'negative', -0.5 ],
		[ 'NaN', NaN ],
	] )( 'should draw no fill for a %s ratio', ( _name, ratio ) => {
		expect( renderBar( ratio ).fill ).toBeUndefined();
	} );

	it( 'should draw a full-width fill for a ratio above 1', () => {
		expect( renderBar( 1.5 ).fill?.width ).toBe( '100%' );
	} );

	it( 'should draw the track in the surface color and the fill in violet', () => {
		const { track, fill } = renderBar( 0.25 );

		expect( track.backgroundColor ).toBe( '#ebeef0' );
		expect( fill?.backgroundColor ).toBe( '#a983e6' );
	} );

	it( 'should draw a 3 high bar, 3 below the text and 1 above the next row', () => {
		const { track, fill } = renderBar( 0.25 );

		expect( track ).toMatchObject( {
			height: scalePDFValue( 3 ),
			marginTop: scalePDFValue( 3 ),
			marginBottom: scalePDFValue( 1 ),
		} );
		expect( fill?.height ).toBe( scalePDFValue( 3 ) );
	} );
} );
