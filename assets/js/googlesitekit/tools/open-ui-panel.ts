/**
 * Panel opening helper for tools.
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
import { type Registry } from 'googlesitekit-data';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';

/**
 * Opens a panel or dialog that is controlled by a `CORE_UI` value.
 *
 * @since n.e.x.t
 *
 * @param {Registry} registry Data registry.
 * @param {string}   key      `CORE_UI` key that holds whether the panel is open.
 * @return {Object} `{ opened: true }`.
 */
export function openUIPanel(
	registry: Registry,
	key: string
): { opened: true } {
	registry.dispatch( CORE_UI ).setValue( key, true );

	return { opened: true };
}
