/**
 * Key metrics selection helpers tests.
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
import { getSaveableKeyMetricSlugs } from './key-metrics-selection';

jest.mock( '@/js/components/KeyMetrics/key-metrics-widgets', () => ( {
	KEY_METRICS_WIDGETS: {
		// Like the conversion event metrics, this check reads a property of
		// its own entry through `this`.
		'metric-with-own-check': {
			requiredConversionEventName: 'purchase',
			displayInSelectionPanel() {
				return this.requiredConversionEventName === 'purchase';
			},
		},
		'metric-hidden-by-check': {
			displayInSelectionPanel: () => false,
		},
		'metric-without-check': {},
	},
} ) );

describe( 'getSaveableKeyMetricSlugs', () => {
	function select() {
		return {
			isKeyMetricAvailable: () => true,
			hasCustomDimensions: () => true,
		};
	}

	it( 'should call each metric display check with the metric as `this`', () => {
		expect( getSaveableKeyMetricSlugs( select, false ) ).toEqual( [
			'metric-with-own-check',
			'metric-without-check',
		] );
	} );
} );
