/**
 * Dashboard date range helper.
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
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';

/**
 * Sets the date range of the dashboard.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry Data registry.
 * @param {string} slug     Date range slug, e.g. `last-28-days`.
 * @return {void}
 */
export function setDashboardDateRange(
	registry: Registry,
	slug: string
): void {
	registry.dispatch( CORE_UI ).resetInViewHook();
	registry.dispatch( CORE_USER ).setDateRange( slug );
}
