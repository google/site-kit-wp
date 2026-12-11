/**
 * Internal dependencies
 */
import { FLAG_PATTERN } from '../lib/config.js';
import { setFeatureFlags, siteContext } from '../lib/site.js';
import { fail, requireRun, save } from './utils.js';

/**
 * Checks the feature flags input: a list of flag names.
 *
 * @since n.e.x.t
 *
 * @param {*} value The flags input.
 * @return {Array<string>} The feature flags.
 */
function requireFlags( value ) {
	if (
		! Array.isArray( value ) ||
		value.some(
			( flag ) => typeof flag !== 'string' || ! FLAG_PATTERN.test( flag )
		)
	) {
		fail(
			'flags must be a list of feature flag names (letters, numbers and underscores), or an empty list.'
		);
	}
	return [ ...new Set( value ) ];
}

/**
 * Sets the Tester's feature flags on the run's site to exactly these.
 *
 * @since n.e.x.t
 *
 * @param {Object}      input                    The tool input.
 * @param {Object}      [options]                Options.
 * @param {Function}    [options.reportProgress] Reports progress to the client.
 * @param {AbortSignal} [options.signal]         Cancels the call.
 * @return {Promise<string>} Which flags are on, for the agent.
 */
async function run( input, { reportProgress = () => {}, signal } = {} ) {
	const current = requireRun();
	const flags = requireFlags( input.flags );
	if ( ! current.site ) {
		fail( 'This run has no site yet. Call create_site first.' );
	}

	await setFeatureFlags(
		siteContext( current, { signal, progress: reportProgress } ),
		flags
	);
	current.flags = flags;
	current.flagChanges.push( { at: new Date().toISOString(), flags } );
	save( current );

	return flags.length
		? `Feature flags on: ${ flags.join(
				', '
		  ) }. Reload the page to see the change.`
		: 'No feature flags on. Reload the page to see the change.';
}

export default {
	name: 'set_feature_flags',
	description:
		"Set the Site Kit Tester's feature flags on the run's site to exactly these, replacing any set before. Flags Site Kit turns on by itself stay on. An empty list turns the Tester's flags off. Can be called at any point after create_site.",
	inputSchema: {
		type: 'object',
		properties: {
			flags: {
				type: 'array',
				items: { type: 'string' },
				description:
					'The feature flag names, for example rrmExpressSetup.',
			},
		},
		required: [ 'flags' ],
		additionalProperties: false,
	},
	run,
};
