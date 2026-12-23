/**
 * Command palette icon.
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
import { type WPElementHooks } from '@/js/googlesitekit/tools/host';

const GOOGLE_ICON_PATH =
	'M17.6 8.5h-7.5v3h4.4c-.4 2.1-2.3 3.5-4.4 3.4-2.6-.1-4.6-2.1-4.7-4.7-.1-2.7 2-5 4.7-5.1 1.1 0 2.2.4 3.1 1.2l2.3-2.2C14.1 2.7 12.1 2 10.2 2c-4.4 0-8 3.6-8 8s3.6 8 8 8c4.6 0 7.7-3.2 7.7-7.8-.1-.6-.1-1.1-.3-1.7z';

/**
 * Creates the Google icon of Site Kit's commands.
 *
 * Core renders the icon in its own React tree, so it has to be built with
 * core's copy of React.
 *
 * @since n.e.x.t
 *
 * @param {Function} createElement Element factory of core's copy of React.
 * @return {*} Icon element.
 */
export function createCommandIcon(
	createElement: WPElementHooks[ 'createElement' ]
): unknown {
	return createElement(
		'svg',
		{
			xmlns: 'http://www.w3.org/2000/svg',
			viewBox: '0 0 20 20',
			'aria-hidden': true,
			focusable: false,
		},
		createElement( 'path', { d: GOOGLE_ICON_PATH } )
	);
}
