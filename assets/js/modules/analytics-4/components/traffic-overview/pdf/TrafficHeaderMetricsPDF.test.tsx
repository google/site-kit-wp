/**
 * TrafficHeaderMetricsPDF component tests.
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
import TestRenderer from 'react-test-renderer';

/**
 * Internal dependencies
 */
import {
	flattenPDFStyle,
	renderPDFText,
} from '@/js/components/pdf-export/test-utils';
import TrafficHeaderMetricsPDF from './TrafficHeaderMetricsPDF';

describe( 'TrafficHeaderMetricsPDF', () => {
	it( 'should show the formatted visits total above "Total visits"', () => {
		const texts = renderPDFText(
			<TrafficHeaderMetricsPDF
				totalVisits={ { current: 1234, previous: 1000 } }
				uniqueVisitors={ 870 }
				dayCount={ 28 }
			/>
		);

		expect( texts.slice( 0, 2 ) ).toEqual( [ '1.2K', 'Total visits' ] );
	} );

	it( 'should give the visits total no fixed height, which would hide it in the PDF', () => {
		const { root } = TestRenderer.create(
			<TrafficHeaderMetricsPDF
				totalVisits={ { current: 1234, previous: 1000 } }
				uniqueVisitors={ 870 }
				dayCount={ 28 }
			/>
		);
		const [ value ] = root.findAll(
			( node ) =>
				typeof node.type === 'string' && node.props.children === '1.2K'
		);

		expect( flattenPDFStyle( value.props.style ) ).not.toHaveProperty(
			'height'
		);
	} );

	it( 'should show the formatted unique visitors total above "Unique visitors", as its own figure', () => {
		const texts = renderPDFText(
			<TrafficHeaderMetricsPDF
				totalVisits={ { current: 1234, previous: 1000 } }
				uniqueVisitors={ 2345 }
				dayCount={ 28 }
			/>
		);

		expect( texts.slice( -2 ) ).toEqual( [ '2.3K', 'Unique visitors' ] );
	} );

	it( 'should show the change badge and "Vs. prev. 28 days" when there is an earlier total', () => {
		const texts = renderPDFText(
			<TrafficHeaderMetricsPDF
				totalVisits={ { current: 1234, previous: 1000 } }
				uniqueVisitors={ 870 }
				dayCount={ 28 }
			/>
		);

		expect( texts ).toEqual( [
			'1.2K',
			'Total visits',
			'+23.4%',
			'Vs. prev. 28 days',
			'870',
			'Unique visitors',
		] );
	} );

	it( 'should show "Vs. prev. 1 day" for a range of one day', () => {
		const texts = renderPDFText(
			<TrafficHeaderMetricsPDF
				totalVisits={ { current: 20, previous: 10 } }
				uniqueVisitors={ 5 }
				dayCount={ 1 }
			/>
		);

		expect( texts ).toContain( 'Vs. prev. 1 day' );
	} );

	it( 'should not show the change badge or the "Vs. prev." label when the earlier total is 0', () => {
		const texts = renderPDFText(
			<TrafficHeaderMetricsPDF
				totalVisits={ { current: 1234, previous: 0 } }
				uniqueVisitors={ 870 }
				dayCount={ 28 }
			/>
		);

		expect( texts ).toEqual( [
			'1.2K',
			'Total visits',
			'870',
			'Unique visitors',
		] );
	} );

	it( 'should not show the change badge or the "Vs. prev." label when the earlier total is missing', () => {
		const texts = renderPDFText(
			<TrafficHeaderMetricsPDF
				totalVisits={ { current: 1234 } }
				uniqueVisitors={ 870 }
				dayCount={ 28 }
			/>
		);

		expect( texts ).toEqual( [
			'1.2K',
			'Total visits',
			'870',
			'Unique visitors',
		] );
	} );

	it( 'should not show the change badge or the "Vs. prev." label when there are no visits and the earlier total is missing', () => {
		const texts = renderPDFText(
			<TrafficHeaderMetricsPDF
				totalVisits={ { current: 0 } }
				uniqueVisitors={ 0 }
				dayCount={ 28 }
			/>
		);

		expect( texts ).toEqual( [
			'0',
			'Total visits',
			'0',
			'Unique visitors',
		] );
	} );

	it( 'should not show the change badge or the "Vs. prev." label when the range has no days', () => {
		const texts = renderPDFText(
			<TrafficHeaderMetricsPDF
				totalVisits={ { current: 1234, previous: 1000 } }
				uniqueVisitors={ 870 }
				dayCount={ 0 }
			/>
		);

		expect( texts ).toEqual( [
			'1.2K',
			'Total visits',
			'870',
			'Unique visitors',
		] );
	} );
} );
