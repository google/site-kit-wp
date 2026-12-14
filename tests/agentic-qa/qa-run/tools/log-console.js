/**
 * The `log_console` tool.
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
import { requireRun, requireText, save, text } from './utils.js';

/**
 * Records a console message on the current run.
 *
 * @since n.e.x.t
 *
 * @param {Object} input The tool input.
 * @return {string} The confirmation message.
 */
function run( input ) {
	const current = requireRun();

	const entry = {
		step: requireText( input.step, 'step' ),
		message: requireText( input.message, 'message' ),
	};

	current.console.push( entry );
	current.entries.push( { type: 'console', ...entry } );
	save( current );

	return 'Logged.';
}

export default {
	name: 'log_console',
	description:
		'Record a console error or warning, or a layout shift, worth reporting.',
	inputSchema: {
		type: 'object',
		properties: {
			step: text( 'The step it happened in.' ),
			message: text( 'The message, or the layout shift and what moved.' ),
		},
		required: [ 'step', 'message' ],
		additionalProperties: false,
	},
	run,
};
