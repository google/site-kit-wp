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

const COLOR_PROPERTIES = [
	'fill',
	'stroke',
	'stop-color',
	'color',
	'flood-color',
	'lighting-color',
];

const FILLED_SHAPES = [
	'path',
	'circle',
	'ellipse',
	'rect',
	'polygon',
	'polyline',
	'text',
];

// The PDF loader replaces only this exact spelling of `currentColor`.
const ALLOWED_COLOR = /^(currentColor|none|transparent|inherit|url\(#[^)]+\))$/;

function getStyleDeclarationNames( element: SVGElement ): string[] {
	return ( element.getAttribute( 'style' ) || '' )
		.split( ';' )
		.map( ( declaration ) =>
			declaration.split( ':' )[ 0 ].trim().toLowerCase()
		)
		.filter( Boolean );
}

function getOwnFill( element: SVGElement ): string | null {
	return (
		element.style?.getPropertyValue( 'fill' ) ||
		element.getAttribute( 'fill' )
	);
}

function hasFill( shape: SVGElement ): boolean {
	let element: Element | null = shape;

	while ( element ) {
		const fill = getOwnFill( element as SVGElement );

		if ( fill && fill !== 'inherit' ) {
			return true;
		}

		element = element.parentElement;
	}

	return false;
}

/**
 * Finds every color in an SVG icon that is not `currentColor`.
 *
 * @since n.e.x.t
 *
 * @param {string} source SVG source.
 * @return {Array} Problems found, each with its element, attribute and value.
 */
function getColorProblems( source: string ): ColorProblem[] {
	const document = new DOMParser().parseFromString( source, 'image/svg+xml' );

	if ( document.getElementsByTagName( 'parsererror' ).length ) {
		return [ { element: 'parsererror' } ];
	}

	const problems: ColorProblem[] = [];

	document.querySelectorAll< SVGElement >( '*' ).forEach( ( element ) => {
		const { localName } = element;

		if ( localName === 'style' ) {
			problems.push( { element: localName } );
			return;
		}

		if ( element.closest( 'mask, clipPath' ) ) {
			return;
		}

		const styleNames = getStyleDeclarationNames( element );

		COLOR_PROPERTIES.forEach( ( property ) => {
			const attributeValue = element.getAttribute( property );

			if (
				attributeValue !== null &&
				! ALLOWED_COLOR.test( attributeValue )
			) {
				problems.push( {
					element: localName,
					attribute: property,
					value: attributeValue,
				} );
			}

			if ( ! styleNames.includes( property ) ) {
				return;
			}

			// jsdom returns an empty value for colors it cannot parse, such as `lab()`.
			const styleValue =
				element.style?.getPropertyValue( property ) || '';

			if ( ! ALLOWED_COLOR.test( styleValue ) ) {
				problems.push( {
					element: localName,
					attribute: `style ${ property }`,
					value: styleValue,
				} );
			}
		} );

		if ( FILLED_SHAPES.includes( localName ) && ! hasFill( element ) ) {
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
		it.each( [
			'currentColor',
			'none',
			'transparent',
			'inherit',
			'url(#a)',
		] )( 'should allow a fill of "%s"', ( value ) => {
			expect(
				getColorProblems(
					svg( `<path fill="${ value }" />`, 'fill="currentColor"' )
				)
			).toEqual( [] );
		} );

		it( 'should not allow a fill of "currentcolor"', () => {
			expect(
				getColorProblems( svg( '<path fill="currentcolor" />' ) )
			).toEqual( [
				{ element: 'path', attribute: 'fill', value: 'currentcolor' },
			] );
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

		it.each( [
			'#FFF',
			'#FFFA',
			'rgb(255, 255, 255)',
			'hsl(0, 0%, 100%)',
			'white',
			'url(icons.svg#a)',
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

		it( 'should not allow a color in an inline style', () => {
			expect(
				getColorProblems( svg( '<path style="fill: #FFF" />' ) )
			).toEqual( [
				{ element: 'path', attribute: 'style fill', value: '#FFF' },
			] );
		} );

		it( 'should allow an inline style of "fill: currentColor"', () => {
			expect(
				getColorProblems(
					svg( '<path style="fill: currentColor" d="M0 0h1v1z" />' )
				)
			).toEqual( [] );
		} );

		it( 'should not allow a "stop-color: lab(50% 40 59)" inline style that jsdom reads as empty', () => {
			expect(
				getColorProblems(
					svg(
						'<linearGradient id="a"><stop style="stop-color: lab(50% 40 59)" /></linearGradient>'
					)
				)
			).toEqual( [
				{ element: 'stop', attribute: 'style stop-color', value: '' },
			] );
		} );

		it( 'should not allow a <path> with no fill on it or on any ancestor', () => {
			expect(
				getColorProblems( svg( '<g><path d="M0 0h1v1z" /></g>' ) )
			).toEqual( [ { element: 'path', attribute: 'fill' } ] );
		} );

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

		it( 'should allow a <path> with fill="inherit" that gets fill="currentColor" from the root <svg>', () => {
			expect(
				getColorProblems(
					svg(
						'<path fill="inherit" d="M0 0h1v1z" />',
						'fill="currentColor"'
					)
				)
			).toEqual( [] );
		} );

		it( 'should not allow a <path> with fill="inherit" and no fill on any ancestor', () => {
			expect(
				getColorProblems(
					svg( '<path fill="inherit" d="M0 0h1v1z" />' )
				)
			).toEqual( [ { element: 'path', attribute: 'fill' } ] );
		} );

		it( 'should read an inline style fill of "inherit" before a fill attribute', () => {
			expect(
				getColorProblems(
					svg(
						'<path style="fill: inherit" fill="currentColor" d="M0 0h1v1z" />'
					)
				)
			).toEqual( [ { element: 'path', attribute: 'fill' } ] );
		} );

		it( 'should allow a <line> with only stroke="currentColor"', () => {
			expect(
				getColorProblems(
					svg( '<line stroke="currentColor" x2="10" />' )
				)
			).toEqual( [] );
		} );

		it( 'should not allow a <style> block', () => {
			expect(
				getColorProblems(
					svg(
						'<style>.a { fill: currentColor; }</style>',
						'fill="currentColor"'
					)
				)
			).toEqual( [ { element: 'style' } ] );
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
