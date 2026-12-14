/**
 * The `log_step` tool.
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
import {
	STEP_RESULTS,
	addStep,
	requireOneOf,
	requireRun,
	requireText,
	save,
	text,
} from './utils.js';

/**
 * Records a journey step's result on the current run.
 *
 * @since n.e.x.t
 *
 * @param {Object} input The tool input.
 * @return {string} The confirmation message.
 */
function run( input ) {
	const current = requireRun();
	const name = requireText( input.name, 'name' );
	const result = requireOneOf( input.result, STEP_RESULTS, 'result' );
	const note = typeof input.note === 'string' ? input.note.trim() : '';

	addStep( current, name, result, note );
	save( current );

	return `Logged step ${ current.steps.length }.`;
}

export default {
	name: 'log_step',
	description: 'Record the result of a journey step, at its checkpoint.',
	inputSchema: {
		type: 'object',
		properties: {
			name: text( 'The step name.' ),
			result: { type: 'string', enum: STEP_RESULTS },
			note: text( 'One line on what happened.' ),
		},
		required: [ 'name', 'result', 'note' ],
		additionalProperties: false,
	},
	run,
};
