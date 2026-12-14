/**
 * The agent running a QA run: the app, from the MCP client's own name, and
 * the model and effort, as the agent reports them.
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
 * Display names for the MCP client names the agent apps send.
 */
const APP_NAMES = {
	antigravity: 'Google Antigravity',
	'claude-code': 'Claude Code',
	codex: 'Codex',
	'codex-mcp-client': 'Codex',
};

/**
 * Describes the agent in one line, for example
 * "Claude Code 2.1.341, Claude Opus 5.5, high effort".
 *
 * @since n.e.x.t
 *
 * @param {?Object} agent         The run's agent.
 * @param {string}  agent.app     The MCP client's name.
 * @param {string}  agent.version The MCP client's version.
 * @param {string}  agent.model   The model, as the agent reports it.
 * @param {string}  agent.effort  The effort, as the agent reports it.
 * @return {string} The description, or "Unknown".
 */
export function describeAgent( agent ) {
	if ( ! agent ) {
		return 'Unknown';
	}

	const { app, effort, model, version } = agent;

	const appName = APP_NAMES[ app?.toLowerCase() ] || app;
	const appLabel = [ appName, version ].filter( Boolean ).join( ' ' );
	const effortLabel = effort ? `${ effort } effort` : '';

	const parts = [ appLabel, model, effortLabel ].filter( Boolean );

	return parts.length ? parts.join( ', ' ) : 'Unknown';
}
