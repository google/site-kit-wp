/**
 * Icon color tests.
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
import fs from 'fs';
import path from 'path';

interface ColorProblem {
	element: string;
	attribute?: string;
	value?: string;
}

const ALLOWED_ELEMENTS = [
	'svg',
	'g',
	'path',
	'circle',
	'ellipse',
	'rect',
	'line',
	'polygon',
	'polyline',
	'mask',
	'clipPath',
	'defs',
	'title',
];

const FILLED_SHAPES = [
	'path',
	'circle',
	'ellipse',
	'rect',
	'polygon',
	'polyline',
];

const COLOR_PROPERTIES = [ 'fill', 'stroke', 'color' ];

// The PDF loader replaces only this exact spelling of `currentColor`.
const ALLOWED_COLOR = /^(currentColor|none)$/;

/**
 * Finds everything in an SVG icon that could draw a color other than
 * `currentColor`: an element outside the allowed list, a `style` attribute, a
 * color other than `currentColor` or `none`, and a shape with no fill.
 *
 * @since n.e.x.t
 *
 * @param {string} source SVG source.
 * @return {Array} Problems found, each with its element, attribute and value.
 */
function getColorProblems( source: string ): ColorProblem[] {
	const document = new DOMParser().parseFromString( source, 'image/svg+xml' );
	const problems: ColorProblem[] = [];

	document.querySelectorAll( '*' ).forEach( ( element ) => {
		const { localName } = element;

		if ( ! ALLOWED_ELEMENTS.includes( localName ) ) {
			problems.push( { element: localName } );
			return;
		}

		const style = element.getAttribute( 'style' );

		if ( style !== null ) {
			problems.push( {
				element: localName,
				attribute: 'style',
				value: style,
			} );
		}

		if ( element.closest( 'mask, clipPath' ) ) {
			return;
		}

		COLOR_PROPERTIES.forEach( ( property ) => {
			const value = element.getAttribute( property );

			if ( value !== null && ! ALLOWED_COLOR.test( value ) ) {
				problems.push( {
					element: localName,
					attribute: property,
					value,
				} );
			}
		} );

		if (
			FILLED_SHAPES.includes( localName ) &&
			! element.closest( '[fill]' )
		) {
			problems.push( { element: localName, attribute: 'fill' } );
		}
	} );

	return problems;
}

function svg( content: string, attributes = '' ): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" ${ attributes }>${ content }</svg>`;
}

describe( 'icons', () => {
	describe( 'getColorProblems', () => {
		it.each( [ 'currentColor', 'none' ] )(
			'should allow a fill of "%s"',
			( value ) => {
				expect(
					getColorProblems(
						svg( `<path fill="${ value }" d="M0 0h1v1z" />` )
					)
				).toEqual( [] );
			}
		);

		it.each( [
			'currentcolor',
			'#FFF',
			'#FFFA',
			'rgb(255, 255, 255)',
			'hsl(0, 0%, 100%)',
			'white',
			'transparent',
			'inherit',
			'url(#a)',
		] )( 'should not allow a fill attribute of "%s"', ( value ) => {
			expect(
				getColorProblems( svg( `<path fill="${ value }" />` ) )
			).toEqual( [ { element: 'path', attribute: 'fill', value } ] );
		} );

		it( 'should not allow a hex stroke attribute', () => {
			expect(
				getColorProblems( svg( '<line stroke="#3C7251" x2="10" />' ) )
			).toEqual( [
				{ element: 'line', attribute: 'stroke', value: '#3C7251' },
			] );
		} );

		it( 'should not allow a color attribute other than currentColor', () => {
			expect(
				getColorProblems(
					svg(
						'<g color="red"><path fill="currentColor" d="M0 0h1v1z" /></g>'
					)
				)
			).toEqual( [ { element: 'g', attribute: 'color', value: 'red' } ] );
		} );

		it.each( [ 'mask', 'clipPath' ] )(
			'should ignore colors and missing fills inside a <%s>',
			( container ) => {
				expect(
					getColorProblems(
						svg(
							`<${ container } id="a"><path fill="white" /><rect /></${ container }>`
						)
					)
				).toEqual( [] );
			}
		);

		it.each( [ 'fill: currentColor', '/**/fill: red' ] )(
			'should not allow a style attribute of "%s"',
			( value ) => {
				expect(
					getColorProblems(
						svg( `<path fill="currentColor" style="${ value }" />` )
					)
				).toEqual( [ { element: 'path', attribute: 'style', value } ] );
			}
		);

		it.each( [
			'path',
			'circle',
			'ellipse',
			'rect',
			'polygon',
			'polyline',
		] )(
			'should not allow a <%s> with no fill on it or on any ancestor',
			( shape ) => {
				expect(
					getColorProblems( svg( `<g><${ shape } /></g>` ) )
				).toEqual( [ { element: shape, attribute: 'fill' } ] );
			}
		);

		it( 'should allow a <path> that gets fill="currentColor" from the root <svg>', () => {
			expect(
				getColorProblems(
					svg(
						'<g><path d="M0 0h1v1z" /></g>',
						'fill="currentColor"'
					)
				)
			).toEqual( [] );
		} );

		it( 'should allow a <line> with only stroke="currentColor"', () => {
			expect(
				getColorProblems(
					svg( '<line stroke="currentColor" x2="10" />' )
				)
			).toEqual( [] );
		} );

		it.each( [
			[ '<style>.a { fill: red; }</style>', [ 'style' ] ],
			[
				'<path fill="currentColor"><set attributeName="fill" to="red" /></path>',
				[ 'set' ],
			],
			[
				'<path fill="currentColor"><animate attributeName="fill" values="red;blue" dur="1s" /></path>',
				[ 'animate' ],
			],
			[
				'<image href="data:image/png;base64,AAAA" width="10" height="10" />',
				[ 'image' ],
			],
			[
				'<linearGradient id="g"><stop offset="0" /></linearGradient>',
				[ 'linearGradient', 'stop' ],
			],
			[ '<text fill="currentColor">a</text>', [ 'text' ] ],
		] )( 'should not allow the elements in %s', ( content, elements ) => {
			expect( getColorProblems( svg( content ) ) ).toEqual(
				elements.map( ( element ) => ( { element } ) )
			);
		} );

		it( 'should not allow a file that does not parse', () => {
			expect( getColorProblems( '<svg><path></svg>' ) ).toEqual( [
				{ element: 'parsererror' },
			] );
		} );
	} );

	const icons = fs
		.readdirSync( __dirname )
		.filter( ( file ) => file.endsWith( '.svg' ) );

	it.each( icons )( 'should draw %s with currentColor only', ( icon ) => {
		const source = fs.readFileSync( path.join( __dirname, icon ), 'utf8' );

		expect( getColorProblems( source ) ).toEqual( [] );
	} );
} );
