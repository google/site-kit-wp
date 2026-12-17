/**
 * Shared theme constants for the PDF export (@react-pdf/renderer).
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
 * The `@react-pdf` family name for display and headline text.
 *
 * `registerPDFFonts()` registers Google Sans Display under it, at regular
 * 400 and medium 500.
 *
 * @since 1.182.0
 */
export const PDF_FONT_FAMILY_DISPLAY = 'GoogleSansDisplay';

/**
 * The `@react-pdf` family name for title, body, and label text.
 *
 * `registerPDFFonts()` registers Google Sans Text under it, at regular 400
 * and medium 500.
 *
 * @since 1.182.0
 */
export const PDF_FONT_FAMILY_TEXT = 'GoogleSansText';

/**
 * The page height, in points, for the measurement render pass.
 *
 * Tall enough to hold any report on one page without pagination, while
 * staying under the PDF specification's hard page-size limit.
 *
 * @since 1.185.0
 */
export const PDF_MEASURE_PAGE_HEIGHT = 14400;

/**
 * Shared colors for the PDF report.
 *
 * `@react-pdf` builds the PDF from JavaScript values and can't read the
 * dashboard's CSS. So each color lives here as a copy: the key is a color
 * token name from `assets/css/tailwind/theme.css` (`--color-<key>`), and the
 * value is that token's hex.
 *
 * @since 1.183.0
 */
export const PDF_COLORS = {
	SURFACES_ON_SURFACE: '#161b18', // --color-surfaces-on-surface
	SURFACES_ON_SURFACE_VARIANT: '#6c726e', // --color-surfaces-on-surface-variant
	CONTENT_SECONDARY: '#108080', // --color-content-secondary
	SURFACES_SURFACE_1: '#ebeef0', // --color-surfaces-surface-1
	SURFACES_BACKGROUND: '#f3f5f7', // --color-surfaces-background
	SURFACES_SURFACE: '#ffffff', // --color-surfaces-surface
	GREEN_G_10: '#f5ffef', // --color-green-g-10
	GREEN_G_50: '#d8ffc0', // --color-green-g-50
	UTILITY_ON_SUCCESS_CONTAINER: '#1f4c04', // --color-utility-on-success-container
	UTILITY_ERROR_CONTAINER: '#ffded3', // --color-utility-error-container
	UTILITY_ON_ERROR_CONTAINER: '#7a1e00', // --color-utility-on-error-container
	RED_R_10: '#fff8f6', // --color-red-r-10
	SURFACES_INVERSE_ON_SURFACE: '#ebeef0', // --color-surfaces-inverse-on-surface
	NEUTRAL_N_10: '#f3f5f7', // --color-neutral-n-10
	NEUTRAL_N_700: '#333935', // --color-neutral-n-700
	VIOLET_V_50: '#e3d1ff', // --color-violet-v-50
	VIOLET_V_600: '#462083', // --color-violet-v-600
	YELLOW_Y_50: '#ffe4b1', // --color-yellow-y-50
	YELLOW_Y_500: '#895a00', // --color-yellow-y-500
	YELLOW_Y_600: '#684500', // --color-yellow-y-600
	YELLOW_Y_700: '#4e3300', // --color-yellow-y-700
	UTILITY_WARNING_CONTAINER: '#ffe4b1', // --color-utility-warning-container
	BLUE_B_400: '#6380b8', // --color-blue-b-400
	TEAL_T_300: '#4bbbbb', // --color-teal-t-300
	SITE_KIT_SK_500: '#3c7251', // --color-site-kit-sk-500
	VIOLET_V_300: '#8e68cb', // --color-violet-v-300
	BLUE_B_50: '#dce8ff', // --color-blue-b-50
	BLUE_B_100: '#bed4ff', // --color-blue-b-100
	BLUE_B_500: '#446199', // --color-blue-b-500
	BLUE_B_700: '#1b3870', // --color-blue-b-700
	VIOLET_V_200: '#a983e6', // --color-violet-v-200
} as const;
