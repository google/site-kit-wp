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
	addStep(
		current,
		requireText( input.name, 'name' ),
		requireOneOf( input.result, STEP_RESULTS, 'result' ),
		typeof input.note === 'string' ? input.note.trim() : ''
	);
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
