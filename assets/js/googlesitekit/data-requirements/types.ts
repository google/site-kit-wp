/**
 * Data requirement types.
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
import { Registry } from 'googlesitekit-data';

/**
 * Defines a data requirement check.
 *
 * A data requirement factory (a `require*` function) returns a check of this
 * type. Notifications pass the current view context as the second argument;
 * other callers do not pass it.
 *
 * @since n.e.x.t
 */
export type DataRequirement = (
	registry: Registry,
	viewContext?: string
) => boolean | Promise< boolean >;
