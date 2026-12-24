/**
 * Date input matcher tests.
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
import { stringToDate } from '@/js/util/dates';
import { createDateInputMatcher } from './createDateInputMatcher';

describe( 'createDateInputMatcher', () => {
	function createMatcher( locale: string ) {
		return createDateInputMatcher( locale, '2025-08-01', '2026-09-07' );
	}

	it.each( [
		'Aug 4, 2026',
		'August 4, 2026',
		'8/4/2026',
		'08/04/2026',
		'2026-08-04',
	] )( 'should resolve %s in en-US', ( input ) => {
		expect( createMatcher( 'en-US' )( input ) ).toBe( '2026-08-04' );
	} );

	it.each( [ 'en-US', 'de-DE', 'th-TH', 'fa-IR', 'ar-EG' ] )(
		'should resolve YYYY-MM-DD and the form the field shows in %s',
		( locale ) => {
			const fieldText = new Intl.DateTimeFormat( locale, {
				year: 'numeric',
				month: 'short',
				day: 'numeric',
			} ).format( stringToDate( '2026-08-04' ) );

			expect( createMatcher( locale )( '2026-08-04' ) ).toBe(
				'2026-08-04'
			);
			expect( createMatcher( locale )( fieldText ) ).toBe( '2026-08-04' );
		}
	);

	it.each( [
		[ 'en-US', 'AUGUST  4,  2026' ],
		[ 'en-US', '  aug 4,\u00a02026 ' ],
		[ 'en-US', '\u200e8/4/2026\u200f' ],
		[ 'fr-FR', '4 aout 2026' ],
	] )(
		'should ignore case, accents, spacing and direction characters in %s for "%s"',
		( locale, input ) => {
			expect( createMatcher( locale )( input ) ).toBe( '2026-08-04' );
		}
	);

	it.each( [ 'ug-CN', 'kir' ] )(
		'should read YYYY-MM-DD as year, month, day in %s, where the all-numeric form can put the day first',
		( locale ) => {
			expect( createMatcher( locale )( '2025-10-11' ) ).toBe(
				'2025-10-11'
			);
		}
	);

	it( 'should keep separators, so that similar dates stay distinct', () => {
		const matchDate = createMatcher( 'de-DE' );

		expect( matchDate( '1.11.2025' ) ).toBe( '2025-11-01' );
		expect( matchDate( '11.1.2026' ) ).toBe( '2026-01-11' );
		expect( matchDate( '1112025' ) ).toBeNull();
	} );

	it( 'should resolve the first and last dates of the window, and none outside it', () => {
		const matchDate = createMatcher( 'en-US' );

		expect( matchDate( 'Aug 1, 2025' ) ).toBe( '2025-08-01' );
		expect( matchDate( 'Sep 7, 2026' ) ).toBe( '2026-09-07' );
		expect( matchDate( 'Jul 31, 2025' ) ).toBeNull();
		expect( matchDate( 'Sep 8, 2026' ) ).toBeNull();
	} );

	it.each( [ 'yesterday', '8/4/26', 'Aug 4', 'Feb 30, 2026', '' ] )(
		'should not resolve "%s"',
		( input ) => {
			expect( createMatcher( 'en-US' )( input ) ).toBeNull();
		}
	);

	it( 'should return the same matcher for the same locale and window', () => {
		expect( createMatcher( 'en-US' ) ).toBe( createMatcher( 'en-US' ) );
		expect( createMatcher( 'en-US' ) ).not.toBe( createMatcher( 'de-DE' ) );
	} );
} );
