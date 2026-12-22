/**
 * TrafficChartLegendPDF component tests.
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
 * Internal dependencies
 */
import { renderPDFText } from '@/js/components/pdf-export/test-utils';
import * as trafficOverviewUtils from '@/js/modules/analytics-4/components/traffic-overview/utils';
import TrafficChartLegendPDF from './TrafficChartLegendPDF';

jest.mock( '@/js/modules/analytics-4/components/traffic-overview/utils', () => {
	const actual = jest.requireActual(
		'@/js/modules/analytics-4/components/traffic-overview/utils'
	);

	return {
		...actual,
		getTypicalTrafficLegendItem: jest.fn(
			actual.getTypicalTrafficLegendItem
		),
	};
} );

describe( 'TrafficChartLegendPDF', () => {
	it( 'should show "Last 28 days traffic" for 28 days', () => {
		const texts = renderPDFText(
			<TrafficChartLegendPDF
				dayCount={ 28 }
				hasTypicalTrafficRange={ false }
			/>
		);

		expect( texts ).toEqual( [ 'Last 28 days traffic' ] );
	} );

	it( 'should show "Last 1 day traffic" for 1 day', () => {
		const texts = renderPDFText(
			<TrafficChartLegendPDF
				dayCount={ 1 }
				hasTypicalTrafficRange={ false }
			/>
		);

		expect( texts ).toEqual( [ 'Last 1 day traffic' ] );
	} );

	it( 'should show "Typical traffic range" and "Beta" when the chart draws the band', () => {
		const texts = renderPDFText(
			<TrafficChartLegendPDF dayCount={ 28 } hasTypicalTrafficRange />
		);

		expect( texts ).toEqual( [
			'Last 28 days traffic',
			'Typical traffic range',
			'Beta',
		] );
	} );

	it( 'should not show "Beta" when the dashboard legend drops its badge', () => {
		const getTypicalTrafficLegendItem = jest.mocked(
			trafficOverviewUtils.getTypicalTrafficLegendItem
		);
		getTypicalTrafficLegendItem.mockReturnValueOnce( {
			...getTypicalTrafficLegendItem( {} ),
			isBeta: false,
		} );

		const texts = renderPDFText(
			<TrafficChartLegendPDF dayCount={ 28 } hasTypicalTrafficRange />
		);

		expect( texts ).toEqual( [
			'Last 28 days traffic',
			'Typical traffic range',
		] );
	} );
} );
