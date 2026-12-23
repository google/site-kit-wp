/**
 * Analytics 4 tools.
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
import { type ToolsAPI } from '@/js/googlesitekit/tools/types';
import { selectVisitorGroupsTool } from './select-visitor-groups';

/**
 * Registers the Analytics 4 tools.
 *
 * @since n.e.x.t
 *
 * @param {ToolsAPI} tools Tools registry.
 * @return {void}
 */
export function registerTools( tools: ToolsAPI ): void {
	tools.registerTool( 'select_visitor_groups', selectVisitorGroupsTool );
}
