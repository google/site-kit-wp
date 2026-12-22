/**
 * Date input matcher for the date range picker.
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
import memize from 'memize';

/**
 * Internal dependencies
 */
import { addDays, stringToDate } from '@/js/util/dates';

export type DateInputMatcher = ( input: string ) => string | null;

// The form the date fields show. When two forms produce the same text, the one
// added first wins, so this is added before the others.
const FIELD_DATE_STYLE: Intl.DateTimeFormatOptions = {
	month: 'short',
	day: 'numeric',
	year: 'numeric',
};

const OTHER_DATE_STYLES: Intl.DateTimeFormatOptions[] = [
	{ month: 'long', day: 'numeric', year: 'numeric' },
	{ month: 'numeric', day: 'numeric', year: 'numeric' },
	{ month: '2-digit', day: '2-digit', year: 'numeric' },
];

const COMBINING_MARKS = /[\u0300-\u036f]/g;

// The invisible text direction characters `Intl` adds to some right-to-left
// output.
const BIDIRECTIONAL_CONTROLS =
	/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

/**
 * Folds text so that differences of case, accents, repeated spaces and text
 * direction characters are ignored. Separators are kept.
 *
 * @since n.e.x.t
 * @private
 *
 * @param {string} text   Text to fold.
 * @param {string} locale Language tag the text is written in.
 * @return {string} Folded text.
 */
export function foldDateInput( text: string, locale: string ): string {
	return text
		.toLocaleLowerCase( locale )
		.normalize( 'NFD' )
		.replace( COMBINING_MARKS, '' )
		.replace( BIDIRECTIONAL_CONTROLS, '' )
		.replace( /\s+/g, ' ' )
		.trim();
}

/**
 * Creates a function that matches typed text to a date the picker offers.
 *
 * Memoized, so the dates are only formatted once for each locale and window.
 *
 * @since n.e.x.t
 *
 * @param {string} locale    Language tag to match dates in.
 * @param {string} startDate First selectable date in YYYY-MM-DD format.
 * @param {string} endDate   Last selectable date in YYYY-MM-DD format.
 * @return {DateInputMatcher} Function returning the matching date in YYYY-MM-DD format, or `null`.
 */
export const createDateInputMatcher = memize(
	(
		locale: string,
		startDate: string,
		endDate: string
	): DateInputMatcher => {
		const dates: string[] = [];
		for (
			let date = startDate;
			date <= endDate;
			date = addDays( date, 1 )
		) {
			dates.push( date );
		}

		const datesByText = new Map< string, string >();

		function addDateText( text: string, date: string ) {
			const foldedText = foldDateInput( text, locale );

			if ( ! datesByText.has( foldedText ) ) {
				datesByText.set( foldedText, date );
			}
		}

		function addDateStyle( style: Intl.DateTimeFormatOptions ) {
			const formatter = new Intl.DateTimeFormat( locale, style );

			dates.forEach( ( date ) =>
				addDateText( formatter.format( stringToDate( date ) ), date )
			);
		}

		addDateStyle( FIELD_DATE_STYLE );

		// Added before the other forms, because the all-numeric form can put
		// the day before the month, e.g. "2025-10-11" for November 10 in `ug-CN`.
		dates.forEach( ( date ) => addDateText( date, date ) );

		OTHER_DATE_STYLES.forEach( addDateStyle );

		return ( input ) =>
			datesByText.get( foldDateInput( input, locale ) ) ?? null;
	}
);
