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
