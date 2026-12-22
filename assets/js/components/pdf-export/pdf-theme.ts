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
 * dashboard's CSS. So each color lives here as a copy: the key is a Sass
 * token name from `assets/sass/config/_variables-mui3.scss`, and the value
 * is that token's hex.
 *
 * @since 1.183.0
 */
export const PDF_COLORS = {
	SURFACES_ON_SURFACE: '#161b18', // $c-surfaces-on-surface
	SURFACES_ON_SURFACE_VARIANT: '#6c726e', // $c-surfaces-on-surface-variant
	CONTENT_SECONDARY: '#108080', // $c-content-secondary
	SURFACES_SURFACE_1: '#ebeef0', // $c-surfaces-surface-1
	SURFACES_BACKGROUND: '#f3f5f7', // $c-surfaces-background
	SURFACES_SURFACE: '#ffffff', // $c-surfaces-surface
	GREEN_G_10: '#f5ffef', // $c-green-g-10
	GREEN_G_50: '#d8ffc0', // $c-green-g-50
	UTILITY_ON_SUCCESS_CONTAINER: '#1f4c04', // $c-utility-on-success-container
	UTILITY_ERROR_CONTAINER: '#ffded3', // $c-utility-error-container
	UTILITY_ON_ERROR_CONTAINER: '#7a1e00', // $c-utility-on-error-container
	RED_R_10: '#fff8f6', // $c-red-r-10
	SURFACES_INVERSE_ON_SURFACE: '#ebeef0', // $c-surfaces-inverse-on-surface
	NEUTRAL_N_10: '#f3f5f7', // $c-neutral-n-10
	NEUTRAL_N_400: '#7b807d', // $c-neutral-n-400
	NEUTRAL_N_700: '#333935', // $c-neutral-n-700
	VIOLET_V_50: '#e3d1ff', // $c-violet-v-50
	VIOLET_V_500: '#573195', // $c-violet-v-500
	VIOLET_V_600: '#462083', // $c-violet-v-600
	YELLOW_Y_50: '#ffe4b1', // $c-yellow-y-50
	YELLOW_Y_500: '#895a00', // $c-yellow-y-500
	YELLOW_Y_600: '#684500', // $c-yellow-y-600
	YELLOW_Y_700: '#4e3300', // $c-yellow-y-700
	UTILITY_WARNING_CONTAINER: '#ffe4b1', // $c-utility-warning-container
	BLUE_B_400: '#6380b8', // $c-blue-b-400
	TEAL_T_300: '#4bbbbb', // $c-teal-t-300
	SITE_KIT_SK_500: '#3c7251', // $c-site-kit-sk-500
	VIOLET_V_300: '#8e68cb', // $c-violet-v-300
	BLUE_B_50: '#dce8ff', // $c-blue-b-50
	BLUE_B_100: '#bed4ff', // $c-blue-b-100
	BLUE_B_500: '#446199', // $c-blue-b-500
	BLUE_B_700: '#1b3870', // $c-blue-b-700
	VIOLET_V_200: '#a983e6', // $c-violet-v-200
} as const;
