/**
 * Site Goals test utility functions tests.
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
import { conversionInsightsEndpoint } from './test-utils';

describe( 'Site Goals test utilities', () => {
	describe( 'conversionInsightsEndpoint', () => {
		it( 'should match a request to the conversion-insights datapoint, with or without a query string', () => {
			expect(
				conversionInsightsEndpoint.test(
					'/google-site-kit/v1/modules/analytics-4/data/conversion-insights'
				)
			).toBe( true );
			expect(
				conversionInsightsEndpoint.test(
					'/google-site-kit/v1/modules/analytics-4/data/conversion-insights?_locale=user'
				)
			).toBe( true );
		} );

		it( 'should not match a request to the conversion-insights-feedback datapoint, with or without a query string', () => {
			expect(
				conversionInsightsEndpoint.test(
					'/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback'
				)
			).toBe( false );
			expect(
				conversionInsightsEndpoint.test(
					'/google-site-kit/v1/modules/analytics-4/data/conversion-insights-feedback?_locale=user'
				)
			).toBe( false );
		} );
	} );
} );
