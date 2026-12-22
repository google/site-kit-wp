/**
 * Internationalization Utilities.
 *
 * Site Kit by Google, Copyright 2021 Google LLC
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
import { get, isFinite, isPlainObject } from 'lodash';
import memize from 'memize';

/**
 * WordPress dependencies
 */
import { __, _x, sprintf } from '@wordpress/i18n';

/**
 * Loose formatting options shared across the number/duration formatting
 * helpers below. A handful of commonly used fields are explicitly typed;
 * an index signature allows any other `Intl.NumberFormatOptions` (or Site
 * Kit's own shorthand values, e.g. `style: 'metric'`) to pass through.
 */
export type NumFmtOptions = {
	locale?: string;
	style?: string;
	unitDisplay?: string;
} & Record< string, unknown >;

/**
 * Converts seconds to a display ready string indicating
 * the number of hours, minutes and seconds that have elapsed.
 *
 * For example, passing 65 returns '1m 5s'.
 *
 * @since 1.0.0
 * @since 1.28.0 Refactored and renamed to improve localization.
 * @private
 *
 * @param {number}                     durationInSeconds The number of seconds.
 * @param {(Intl.NumberFormatOptions)} [options]         Optional formatting options.
 * @return {string} Human readable string indicating time elapsed.
 */
function durationFormat(
	durationInSeconds: number,
	options: NumFmtOptions = {}
): string {
	const { formatUnit, formatDecimal } = createDurationFormat(
		durationInSeconds,
		options
	);

	try {
		// Some browsers, e.g. Safari, throw a RangeError when options.style is
		// not one of decimal, percent, or currency.
		return formatUnit();
	} catch {
		// Fallback to XXh YYm ZZs using localized decimals with hardcoded units.
		return formatDecimal();
	}
}

/**
 * Converts seconds to a display ready string indicating
 * the number of hours, minutes and seconds that have elapsed
 * in ISO format - HH:mm:ss.
 *
 * If the duration is less than an hour, the HH part of the string
 * is truncated.
 * For example, passing 65 returns '01:05'.
 * Passing 5400 returns '01:30:00'.
 *
 * @since 1.111.0
 * @private
 *
 * @param {number} durationInSeconds The number of seconds.
 * @return {string} Human readable string indicating time elapsed.
 */
function durationISOFormat( durationInSeconds: number ): string {
	const parsed = parseDuration( durationInSeconds );

	const seconds = ( '0' + parsed.seconds ).slice( -2 );
	const minutes = ( '0' + parsed.minutes ).slice( -2 );
	const hours = ( '0' + parsed.hours ).slice( -2 );

	return hours === '00'
		? `${ minutes }:${ seconds }`
		: `${ hours }:${ minutes }:${ seconds }`;
}

/**
 * Parses the duration in seconds into hours, minutes and seconds.
 *
 * @since 1.111.0
 * @private
 *
 * @param {number} durationInSeconds The number of seconds.
 * @return {Object} Number of hours, minutes and seconds equivalent
 * to the given duration in seconds.
 */
function parseDuration( durationInSeconds: number ): {
	hours: number;
	minutes: number;
	seconds: number;
} {
	let parsedDurationInSeconds = parseInt( String( durationInSeconds ), 10 );

	if ( Number.isNaN( parsedDurationInSeconds ) ) {
		parsedDurationInSeconds = 0;
	}

	const hours = Math.floor( parsedDurationInSeconds / 60 / 60 );
	const minutes = Math.floor( ( parsedDurationInSeconds / 60 ) % 60 );
	const seconds = Math.floor( parsedDurationInSeconds % 60 );

	return { hours, minutes, seconds };
}

/**
 * Creates duration formatting utilities.
 *
 * Not intended to be used directly.
 * Use `numFmt( number, { style: 'duration' } )` instead.
 *
 * @since 1.29.0
 * @private
 *
 * @param {number} durationInSeconds Duration to format.
 * @param {Object} [options]         Formatting options.
 * @return {Object} Formatting functions.
 */
export function createDurationFormat(
	durationInSeconds: number,
	options: NumFmtOptions = {}
): {
	hours: number;
	minutes: number;
	seconds: number;
	formatUnit: () => string;
	formatDecimal: () => string;
} {
	const { hours, minutes, seconds } = parseDuration( durationInSeconds );

	return {
		hours,
		minutes,
		seconds,
		formatUnit() {
			const { unitDisplay = 'short', ...restOptions } = options;
			const commonOptions = {
				unitDisplay,
				...restOptions,
				style: 'unit',
			};

			if ( durationInSeconds === 0 ) {
				return numberFormat( seconds, {
					...commonOptions,
					unit: 'second',
				} );
			}

			return sprintf(
				/* translators: 1: formatted seconds, 2: formatted minutes, 3: formatted hours */
				_x(
					'%3$s %2$s %1$s',
					'duration of time: hh mm ss',
					'google-site-kit'
				),
				seconds
					? numberFormat( seconds, {
							...commonOptions,
							unit: 'second',
					  } )
					: '',
				minutes
					? numberFormat( minutes, {
							...commonOptions,
							unit: 'minute',
					  } )
					: '',
				hours
					? numberFormat( hours, { ...commonOptions, unit: 'hour' } )
					: ''
			).trim();
		},
		/**
		 * Formats the duration using integers and translatable strings.
		 * This is only used as a fallback when the above `formatUnit` fails.
		 *
		 * @since 1.29.0
		 *
		 * @return {string} Formatted duration.
		 */
		formatDecimal() {
			const formattedSeconds = sprintf(
				// translators: %s: number of seconds with "s" as the abbreviated unit.
				__( '%ds', 'google-site-kit' ),
				seconds
			);

			if ( durationInSeconds === 0 ) {
				return formattedSeconds;
			}

			const formattedMinutes = sprintf(
				// translators: %s: number of minutes with "m" as the abbreviated unit.
				__( '%dm', 'google-site-kit' ),
				minutes
			);
			const formattedHours = sprintf(
				// translators: %s: number of hours with "h" as the abbreviated unit.
				__( '%dh', 'google-site-kit' ),
				hours
			);

			return sprintf(
				/* translators: 1: formatted seconds, 2: formatted minutes, 3: formatted hours */
				_x(
					'%3$s %2$s %1$s',
					'duration of time: hh mm ss',
					'google-site-kit'
				),
				seconds ? formattedSeconds : '',
				minutes ? formattedMinutes : '',
				hours ? formattedHours : ''
			).trim();
		},
	};
}

/**
 * Prepares a number to be used in readableLargeNumber.
 *
 * @since 1.7.0
 *
 * @param {number} number The large number to prepare.
 * @return {number} The prepared number.
 */
export function prepareForReadableLargeNumber( number: number ): number {
	if ( 1000000 <= number ) {
		return Math.round( number / 100000 ) / 10;
	}

	if ( 10000 <= number ) {
		return Math.round( number / 1000 );
	}

	if ( 1000 <= number ) {
		return Math.round( number / 100 ) / 10;
	}
	return number;
}

/**
 * Formats a large number for shortened display.
 *
 * @since 1.0.0
 *
 * @param {(number|string)} number The large number to format.
 * @return {string} The formatted number.
 */
export function readableLargeNumber( number: number | string ): string {
	const numericValue = Number( number );

	const withSingleDecimal = {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1,
	};

	// Numbers over 1,000,000 round normally and display a single decimal unless the decimal is 0.
	if ( 1000000 <= numericValue ) {
		return sprintf(
			// translators: %s: an abbreviated number in millions.
			__( '%sM', 'google-site-kit' ),
			numberFormat(
				prepareForReadableLargeNumber( numericValue ),
				numericValue % 10 === 0 ? {} : withSingleDecimal
			)
		);
	}

	// Numbers between 10,000 and 1,000,000 round normally and have no decimals
	if ( 10000 <= numericValue ) {
		return sprintf(
			// translators: %s: an abbreviated number in thousands.
			__( '%sK', 'google-site-kit' ),
			numberFormat( prepareForReadableLargeNumber( numericValue ) )
		);
	}

	// Numbers between 1,000 and 10,000 round normally and display a single decimal unless the decimal is 0.
	if ( 1000 <= numericValue ) {
		return sprintf(
			// translators: %s: an abbreviated number in thousands.
			__( '%sK', 'google-site-kit' ),
			numberFormat(
				prepareForReadableLargeNumber( numericValue ),
				numericValue % 10 === 0 ? {} : withSingleDecimal
			)
		);
	}

	return numberFormat( numericValue, {
		signDisplay: 'never',
		maximumFractionDigits: 1,
	} );
}

/**
 * Parses formatting options and returns an object with options for selected formatting.
 *
 * @since 1.103.0
 *
 * @param {(Intl.NumberFormatOptions|string)} options Formatting options or unit shorthand. Possible shorthand values are '%', 's', or a currency code.
 * @return {Object} Formatting options.
 */
export function expandNumFmtOptions(
	options: string | NumFmtOptions
): NumFmtOptions {
	let formatOptions: NumFmtOptions = {};

	// Expand shorthand values for units.
	if ( '%' === options ) {
		formatOptions = {
			style: 'percent',
			maximumFractionDigits: 2,
		};
	} else if ( 's' === options ) {
		formatOptions = {
			style: 'duration',
			unitDisplay: 'narrow',
		};
	} else if ( !! options && typeof options === 'string' ) {
		formatOptions = {
			style: 'currency',
			currency: options,
		};
	} else if ( isPlainObject( options ) ) {
		formatOptions = { ...( options as NumFmtOptions ) };
	}

	return formatOptions;
}

/**
 * Formats a number with unit using the JS Internationalization Number Format API.
 *
 * In addition to the supported 'style' values of the lower-level `numberFormat` function, this function
 * supports two additional 'style' values 'metric' and 'duration' (expects a number in seconds).
 *
 * Another differentiation in behavior is that by default the function will use 'metric' formatting instead
 * of 'decimal' formatting.
 *
 * @since 1.24.0
 *
 * @param {number|string}                     number    The number to format.
 * @param {(Intl.NumberFormatOptions|string)} [options] Formatting options or unit shorthand.
 *                                                      Possible shorthand values are '%', 's',
 *                                                      or a currency code.
 * @return {string} The formatted number.
 */
export function numFmt(
	number: number | string,
	options: string | NumFmtOptions = {}
): string {
	// Cast parsable values to numeric types.
	number = isFinite( number ) ? number : Number( number );

	if ( ! isFinite( number ) ) {
		// eslint-disable-next-line no-console
		console.warn( 'Invalid number', number, typeof number );
		number = 0;
	}

	const formatOptions = expandNumFmtOptions( options );
	const { style = 'metric' } = formatOptions; // Note: `metric` is our custom, default style.

	if ( 'metric' === style ) {
		return readableLargeNumber( number );
	}

	if ( 'duration' === style ) {
		return durationFormat( number as number, formatOptions );
	}

	if ( 'durationISO' === style ) {
		return durationISOFormat( number as number );
	}

	return numberFormat( number as number, formatOptions );
}

// Warn once for a given message.
const warnOnce = memize( console.warn ); // eslint-disable-line no-console

/**
 * Formats a number using the JS Internationalization Number Format API.
 *
 * @since 1.8.0
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/NumberFormat/NumberFormat|`options` parameter} For all available formatting options.
 *
 * @param {number}                   number           The number to format.
 * @param {Intl.NumberFormatOptions} [options]        Formatting options.
 * @param {string}                   [options.locale] Locale to use for formatting. Defaults to current locale used by Site Kit.
 * @return {string} The formatted number.
 */
export function numberFormat(
	number: number,
	options: NumFmtOptions = {}
): string {
	const { locale = getLocale(), ...formatOptions } = options;

	try {
		/**
		 * Per https://github.com/google/site-kit-wp/issues/3255 there have been issues with some versions of Safari
		 * on some operating systems throwing issues with some parameters in the formatOptions.
		 *
		 * If an error is thrown, we remove some troublesome params from the formatOptions object and fallback to no formatting.
		 *
		 * This allows us to degrade somewhat gracefully without breaking the dashboard for users of unaffected browsers.
		 */
		return new Intl.NumberFormat(
			locale,
			formatOptions as Intl.NumberFormatOptions
		).format( number );
	} catch ( error ) {
		warnOnce(
			`Site Kit numberFormat error: Intl.NumberFormat( ${ JSON.stringify(
				locale
			) }, ${ JSON.stringify(
				formatOptions
			) } ).format( ${ typeof number } )`,
			error.message
		);
	}

	// Remove these key/values from formatOptions.
	const unstableFormatOptionValues: Record< string, string > = {
		currencyDisplay: 'narrow',
		currencySign: 'accounting',
		style: 'unit',
	};

	// Remove these keys from formatOptions irrespective of value.
	const unstableFormatOptions = [ 'signDisplay', 'compactDisplay' ];

	const reducedFormatOptions: Record< string, unknown > = {};

	for ( const [ key, value ] of Object.entries( formatOptions ) ) {
		if (
			unstableFormatOptionValues[ key ] &&
			value === unstableFormatOptionValues[ key ]
		) {
			continue;
		}
		if ( unstableFormatOptions.includes( key ) ) {
			continue;
		}
		reducedFormatOptions[ key ] = value;
	}

	try {
		return new Intl.NumberFormat(
			locale,
			reducedFormatOptions as Intl.NumberFormatOptions
		).format( number );
	} catch {
		return new Intl.NumberFormat( locale ).format( number );
	}
}

/**
 * Flattens an array of strings into a string using the JS Internationalization List Format API.
 *
 * @since 1.23.0
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/ListFormat/ListFormat|`options` parameter} For all available options.
 *
 * @param {Array}  list             The list to flatten.
 * @param {Object} [options]        Formatting options.
 * @param {string} [options.locale] Locale to use for formatting. Defaults to current locale used by Site Kit.
 * @param {string} [options.style]  Length of the formatted message. Defaults to long.
 * @param {string} [options.type]   Type of list. Defaults to 'conjunction' (A, B, and C).
 *                                  Also available 'disjunction' (A, B, or C)
 *                                  Also available 'unit' (5 pounds, 12 ounces)
 * @return {string} The flattened list.
 */
export function listFormat(
	list: string[],
	options: NumFmtOptions = {}
): string {
	const {
		locale = getLocale(),
		style = 'long',
		type = 'conjunction',
	} = options;

	// Not all browsers support Intl.Listformat per
	// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/ListFormat/ListFormat#Browser_compatibility
	// We've seen that the built versions don't polyfill for the unsupported browsers (iOS/safari) so we provide a fallback.
	// `Intl.ListFormat` is not in the configured TS `lib`, so it's accessed
	// via `any` here rather than widening the project-wide `lib` setting.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- see comment above.
	if ( ( Intl as any ).ListFormat ) {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- see comment above.
		const formatter = new ( Intl as any ).ListFormat( locale, {
			style,
			type,
		} );
		return formatter.format( list );
	}

	/* translators: used between list items, there is a space after the comma. */
	const listSeparator = __( ', ', 'google-site-kit' );
	return list.join( listSeparator );
}

/**
 * Checks whether a language tag can be used with browser APIs.
 *
 * Memoized since `getLocale()` runs every time a number or date is formatted.
 *
 * @since 1.192.0
 * @private
 *
 * @param {string} tag Language tag to check, e.g. `de-DE`.
 * @return {boolean} `true` if the browser accepts the tag, otherwise `false`.
 */
const isValidLanguageTag = memize( ( tag: string ): boolean => {
	try {
		// Throws a `RangeError` for an invalid language tag.
		new Intl.NumberFormat( tag );
		return true;
	} catch {
		return false;
	}
} );

/**
 * Gets the current locale for use with browser APIs.
 *
 * The WordPress locale is converted to a language tag, e.g. `haw_US` becomes
 * `haw-US`. Trailing parts the browser does not accept are removed, e.g.
 * `pt_PT_ao90` becomes `pt-PT`.
 *
 * @since 1.8.0
 * @since 1.192.0 Always returns a language tag the browser accepts.
 *
 * @param {Object} _global The global window object.
 * @return {string} Current Site Kit locale if set and valid, otherwise the current language set by the browser.
 *                  E.g. `en-US` or `de-DE`
 */
export function getLocale( _global: typeof globalThis = global ): string {
	const siteKitLocale = get( _global, [
		'_googlesitekitLegacyData',
		'locale',
	] );

	if ( siteKitLocale ) {
		const subtags = String( siteKitLocale )
			.replace( /_/g, '-' )
			.split( '-' );

		while ( subtags.length ) {
			const tag = subtags.join( '-' );

			if ( isValidLanguageTag( tag ) ) {
				return tag;
			}

			subtags.pop();
		}

		warnOnce(
			`Site Kit getLocale: invalid locale ${ JSON.stringify(
				siteKitLocale
			) }, falling back to the browser language.`
		);
	}

	return _global.navigator.language;
}

/**
 * Options for the display name formatters below.
 */
type DisplayNamesOptions = {
	locale?: string;
};

/**
 * Formats a language code for display.
 *
 * @since 1.187.0
 *
 * @param {string} languageCode     Language code to format.
 * @param {Object} [options]        Formatting options.
 * @param {string} [options.locale] Locale to use for formatting. Defaults to current locale used by Site Kit.
 * @return {string} Language name if it exists, otherwise the raw code.
 */
export function languageCodeFormat(
	languageCode: string,
	options: DisplayNamesOptions = {}
): string {
	const { locale = getLocale() } = options;

	try {
		const displayNames = new Intl.DisplayNames( [ locale ], {
			type: 'language',
		} );

		return displayNames.of( languageCode ) || languageCode;
	} catch {
		return languageCode;
	}
}

/**
 * Formats a region code for display.
 *
 * @since 1.187.0
 *
 * @param {string} regionCode       Region code to format.
 * @param {Object} [options]        Formatting options.
 * @param {string} [options.locale] Locale to use for formatting. Defaults to current locale used by Site Kit.
 * @return {string} Region name if it exists, otherwise the raw code.
 */
export function regionCodeFormat(
	regionCode: string,
	options: DisplayNamesOptions = {}
): string {
	const { locale = getLocale() } = options;

	try {
		const displayNames = new Intl.DisplayNames( [ locale ], {
			type: 'region',
		} );

		return displayNames.of( regionCode ) || regionCode;
	} catch {
		return regionCode;
	}
}

/**
 * Gets a date formatter for a single date part, reusing one per locale and format.
 *
 * Creating an `Intl.DateTimeFormat` is far slower than formatting with one, and
 * the calendar formats every day it shows on each render.
 *
 * @since n.e.x.t
 *
 * @param {string} locale Locale to format in.
 * @param {string} part   Date part to format: `day` or `weekday`.
 * @param {string} format The `Intl.DateTimeFormat` option for that part.
 * @return {Intl.DateTimeFormat} The date formatter.
 */
const getDateTimeFormat = memize(
	(
		locale: string,
		part: 'day' | 'weekday',
		format: string | undefined
	): Intl.DateTimeFormat =>
		new Intl.DateTimeFormat( locale, {
			[ part ]: format,
		} as Intl.DateTimeFormatOptions )
);

/**
 * Formats the day of the month of a date in the current locale used by Site Kit.
 *
 * @since n.e.x.t
 *
 * @param {Date}   date     Date to format the day of the month of.
 * @param {string} [format] The `Intl.DateTimeFormat` `day` option.
 * @return {string} The formatted day of the month.
 */
export function dayFormat(
	date: Date,
	format: Intl.DateTimeFormatOptions[ 'day' ] = 'numeric'
): string {
	return getDateTimeFormat( getLocale(), 'day', format ).format( date );
}

/**
 * Formats the weekday of a date in the current locale used by Site Kit.
 *
 * @since n.e.x.t
 *
 * @param {Date}   date     Date to format the weekday of.
 * @param {string} [format] The `Intl.DateTimeFormat` `weekday` option.
 * @return {string} The formatted weekday.
 */
export function weekdayFormat(
	date: Date,
	format: Intl.DateTimeFormatOptions[ 'weekday' ] = 'long'
): string {
	return getDateTimeFormat( getLocale(), 'weekday', format ).format( date );
}

/**
 * ISO 639-1 language codes.
 *
 * Can be used with `languageCodeFormat()` to build a list of language options
 * with formatted display names.
 *
 * @since 1.188.0
 *
 * @type {string[]}
 */
export const languageCodes = [
	'aa',
	'ab',
	'ae',
	'af',
	'ak',
	'am',
	'an',
	'ar',
	'as',
	'av',
	'ay',
	'az',
	'ba',
	'be',
	'bg',
	'bi',
	'bm',
	'bn',
	'bo',
	'br',
	'bs',
	'ca',
	'ce',
	'ch',
	'co',
	'cr',
	'cs',
	'cu',
	'cv',
	'cy',
	'da',
	'de',
	'dv',
	'dz',
	'ee',
	'el',
	'en',
	'eo',
	'es',
	'et',
	'eu',
	'fa',
	'ff',
	'fi',
	'fj',
	'fo',
	'fr',
	'fy',
	'ga',
	'gd',
	'gl',
	'gn',
	'gu',
	'gv',
	'ha',
	'he',
	'hi',
	'ho',
	'hr',
	'ht',
	'hu',
	'hy',
	'hz',
	'ia',
	'id',
	'ie',
	'ig',
	'ii',
	'ik',
	'io',
	'is',
	'it',
	'iu',
	'ja',
	'jv',
	'ka',
	'kg',
	'ki',
	'kj',
	'kk',
	'kl',
	'km',
	'kn',
	'ko',
	'kr',
	'ks',
	'ku',
	'kv',
	'kw',
	'ky',
	'la',
	'lb',
	'lg',
	'li',
	'ln',
	'lo',
	'lt',
	'lu',
	'lv',
	'mg',
	'mh',
	'mi',
	'mk',
	'ml',
	'mn',
	'mr',
	'ms',
	'mt',
	'my',
	'na',
	'nb',
	'nd',
	'ne',
	'ng',
	'nl',
	'nn',
	'no',
	'nr',
	'nv',
	'ny',
	'oc',
	'oj',
	'om',
	'or',
	'os',
	'pa',
	'pi',
	'pl',
	'ps',
	'pt',
	'qu',
	'rm',
	'rn',
	'ro',
	'ru',
	'rw',
	'sa',
	'sc',
	'sd',
	'se',
	'sg',
	'si',
	'sk',
	'sl',
	'sm',
	'sn',
	'so',
	'sq',
	'sr',
	'ss',
	'st',
	'su',
	'sv',
	'sw',
	'ta',
	'te',
	'tg',
	'th',
	'ti',
	'tk',
	'tl',
	'tn',
	'to',
	'tr',
	'ts',
	'tt',
	'tw',
	'ty',
	'ug',
	'uk',
	'ur',
	'uz',
	've',
	'vi',
	'vo',
	'wa',
	'wo',
	'xh',
	'yi',
	'yo',
	'za',
	'zh',
	'zu',
];
