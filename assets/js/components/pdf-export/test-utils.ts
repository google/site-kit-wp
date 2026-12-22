/**
 * PDF export test utility functions.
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
import { ReactElement } from 'react';
import TestRenderer from 'react-test-renderer';

/**
 * Internal dependencies
 */
import { Registry } from 'googlesitekit-data';
import PDFConnector from '@/js/components/pdf-export/shared-react-pdf-components/PDFConnector';
import { CORE_PDF } from '@/js/googlesitekit/datastore/pdf/constants';
import { PDFStatus } from '@/js/googlesitekit/datastore/pdf/pdf';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { surveyTriggerEndpoint } from '@tests/js/mock-survey-endpoints';
import {
	act,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	waitFor,
} from '@tests/js/test-utils';

/**
 * Renders a PDF element to its JSON tree as a string.
 *
 * A style passed as an array and a prop on a `@react-pdf` primitive never reach
 * the rendered DOM, so an assertion on either one reads the JSON tree.
 *
 * @since 1.186.0
 *
 * @param element The PDF element to render.
 * @return The rendered tree, as a JSON string.
 */
export function renderJSON( element: ReactElement ) {
	return JSON.stringify( TestRenderer.create( element ).toJSON() );
}

/**
 * Provides the site info, user authentication, and empty survey timeout list a
 * survey trigger needs, and mocks the trigger endpoint.
 *
 * @since 1.184.0
 * @since 1.186.0 Added the `dismissedItems` parameter.
 * @since 1.193.0 Sets user capabilities on the registry instance.
 * @since n.e.x.t Takes the shared `Registry` type.
 *
 * @param  registry       The test registry the component under test renders with.
 * @param  dismissedItems The slugs already in WordPress user meta. They pick one of the three PDF export surveys.
 * @return {void}
 */
export function setupSurveyTriggerTest(
	registry: Registry,
	dismissedItems: string[] = []
) {
	provideSiteInfo( registry );
	provideUserAuthentication( registry );
	provideUserCapabilities( registry );
	registry.dispatch( CORE_USER ).receiveGetSurveyTimeouts( [] );
	registry.dispatch( CORE_USER ).receiveGetDismissedItems( dismissedItems );

	fetchMock.post( surveyTriggerEndpoint, { status: 200, body: {} } );
}

/**
 * Sets the PDF export status on the given registry, inside `act()`.
 *
 * @since 1.184.0
 * @since n.e.x.t Takes the shared `Registry` type.
 *
 * @param  registry The test registry the component under test renders with.
 * @param  status   The PDF export status to set, such as `'progress'` or `'success'`.
 * @return {void}
 */
export function setPDFExportStatus( registry: Registry, status: PDFStatus ) {
	act( () => {
		registry.dispatch( CORE_PDF ).setStatus( status );
	} );
}

/**
 * Waits for the survey trigger endpoint to receive a request for the given
 * trigger ID and time to live.
 *
 * @since 1.184.0
 * @since 1.186.0 Added the `ttl` parameter.
 *
 * @param triggerID The survey trigger ID the request body holds, such as `'view_pdf_export_downloaded'`.
 * @param ttl       The seconds the survey service waits before it offers the same survey again.
 * @return A promise that resolves once the request lands, and rejects on timeout.
 */
export function expectSurveyTriggerFetch( triggerID: string, ttl: number ) {
	return waitFor( () =>
		expect( fetchMock ).toHaveFetched( surveyTriggerEndpoint, {
			body: { data: { triggerID, ttl } },
		} )
	);
}

/**
 * Collects every text string in a `react-test-renderer` tree, so a test can
 * assert on rendered copy without walking the tree itself.
 *
 * @since 1.187.0
 *
 * @param node A tree's root, a child node, or a leaf, as returned by
 *             `TestRenderer.create( element ).toJSON()`.
 * @return The collected text strings, in render order.
 */
export function findTextStrings(
	node:
		| string
		| number
		| TestRenderer.ReactTestRendererJSON
		| null
		| undefined
): string[] {
	if ( node === null || node === undefined ) {
		return [];
	}
	if ( typeof node === 'string' ) {
		return [ node ];
	}
	if ( typeof node === 'number' ) {
		return [ String( node ) ];
	}
	if ( ! Array.isArray( node.children ) ) {
		return [];
	}
	return node.children.flatMap( ( child ) => findTextStrings( child ) );
}

/**
 * Renders a PDF element and collects every text string it outputs.
 *
 * @since 1.188.0
 *
 * @param element The PDF element to render.
 * @return The rendered text strings, in render order. Empty when the element renders nothing.
 */
export function renderPDFText( element: ReactElement ): string[] {
	const tree = TestRenderer.create( element ).toJSON();

	if ( ! tree || Array.isArray( tree ) ) {
		return [];
	}

	return findTextStrings( tree );
}

/**
 * Flattens a `@react-pdf` style, given as one object or as an array of them,
 * into a single object.
 *
 * @since 1.191.0
 *
 * @param style The style a node renders with.
 * @return The flattened style.
 */
export function flattenPDFStyle( style: unknown ): Record< string, unknown > {
	return Object.assign( {}, ...[ style ].flat() );
}

/**
 * Renders a PDF element and flattens the style of its root node.
 *
 * A `@react-pdf` primitive takes its style as one object or as an array of
 * them, so the style is flattened into a single object before a test reads it.
 *
 * @since 1.188.0
 *
 * @param element The PDF element to render.
 * @return The flattened style of the rendered root node.
 */
export function renderPDFStyle(
	element: ReactElement
): Record< string, unknown > {
	const tree = TestRenderer.create(
		element
	).toJSON() as TestRenderer.ReactTestRendererJSON;

	return flattenPDFStyle( tree.props.style );
}

/**
 * Renders a PDF element and flattens the style of each of its children.
 *
 * @since 1.188.0
 *
 * @param element The PDF element to render.
 * @return The flattened style of every child node, in render order.
 */
export function renderPDFChildStyles(
	element: ReactElement
): Record< string, unknown >[] {
	const tree = TestRenderer.create(
		element
	).toJSON() as TestRenderer.ReactTestRendererJSON;

	return ( tree.children ?? [] ).map( ( child ) =>
		flattenPDFStyle(
			( child as TestRenderer.ReactTestRendererJSON ).props.style
		)
	);
}

/**
 * Renders a PDF element and flattens the styles of each `PDFConnector` in it.
 *
 * @since n.e.x.t
 *
 * @param element The PDF element to render.
 * @return For each connector, in render order, the style of its outer view and of the line above its dot.
 */
export function renderPDFConnectorStyles( element: ReactElement ) {
	return TestRenderer.create( element )
		.root.findAllByType( PDFConnector )
		.map( ( connector ) => {
			const [ container, lineAboveDot ] = connector.findAllByType( View );

			return {
				container: flattenPDFStyle( container.props.style ),
				lineAboveDot: flattenPDFStyle( lineAboveDot.props.style ),
			};
		} );
}

/**
 * Mocks what `chart-axis.ts` reads: a canvas that measures each character as
 * half the font size wide, and the Google Charts `DateFormat` and
 * `NumberFormat`, which write English labels, such as `Sep 23` and `58K`.
 *
 * Call `mockChartAxisLabels()` before each test, and add its result to the
 * `google.visualization` mock.
 *
 * @since 1.190.0
 *
 * @return {Object} The `DateFormat` and `NumberFormat` mocks.
 */
export function mockChartAxisLabels() {
	jest.spyOn(
		global.HTMLCanvasElement.prototype,
		'getContext'
	).mockImplementation( () => {
		const context = {
			font: '',
			measureText: ( text: string ) => ( {
				width: ( text.length * parseFloat( context.font ) ) / 2,
			} ),
		};

		return context as unknown as CanvasRenderingContext2D;
	} );

	const dateFormat = new Intl.DateTimeFormat( 'en-US', {
		month: 'short',
		day: 'numeric',
	} );
	const shortFormat = new Intl.NumberFormat( 'en-US', {
		notation: 'compact',
		maximumFractionDigits: 1,
	} );

	return {
		DateFormat: jest.fn( () => ( {
			formatValue: ( date: Date ) => dateFormat.format( date ),
		} ) ),
		NumberFormat: jest.fn( () => ( {
			formatValue: ( value: number ) => shortFormat.format( value ),
		} ) ),
	};
}
