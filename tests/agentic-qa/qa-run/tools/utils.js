/**
 * Shared state and helpers for the qa-run tools. Each run's state lives in
 * memory and in <workspace>/runs/<run-id>/run.json; log.md, report.html and result.json
 * are written from it, so the agent never writes files itself.
 *
 * Helpers take the run they act on, rather than reading the current one, so a
 * tool that waits (create_site) keeps writing to its own run even if another
 * run has started since.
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
 * External dependencies
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Internal dependencies
 */
import { describeAgent } from '../lib/agent.js';
import { WORKSPACE, fail } from '../lib/config.js';

export { fail, WORKSPACE };

export const STEP_RESULTS = [ 'Passed', 'Failed', 'Skipped', 'Blocked' ];
export const LABELS = [
	'Blocked',
	'Bug',
	'Visual UI',
	'Language',
	'Question',
	'Enhancement',
];
export const RUN_RESULTS = [
	'Passed',
	'Passed with findings',
	'Failed',
	'Blocked',
];

/**
 * The current run, shared by every tool (start_run replaces it), and the site
 * creation in progress, if any: { run, controller, done }.
 */
export const state = {
	client: null,
	run: null,
	siteCreation: null,
	preparation: null,
	chromeBusy: null,
};

/**
 * Returns the current run, or fails if there is none or it has finished.
 *
 * @since n.e.x.t
 *
 * @return {Object} The current run.
 */
export function requireRun() {
	const { run } = state;

	if ( ! run ) {
		fail( 'No run has started. Call start_run first.' );
	}

	if ( run.finished ) {
		fail( `Run ${ run.id } has finished. Call start_run for a new run.` );
	}

	if ( run.finishing ) {
		fail( `Run ${ run.id } is finishing. Wait for finish_run to return.` );
	}

	return run;
}

/**
 * Returns an absolute path inside a run's folder.
 *
 * @since n.e.x.t
 *
 * @param {Object}    run   The run.
 * @param {...string} parts Path segments inside the run's folder.
 * @return {string} The absolute path.
 */
export function runPath( run, ...parts ) {
	return join( run.dir, ...parts );
}

/**
 * Returns a required text input, trimmed, or fails if it is missing or empty.
 *
 * @since n.e.x.t
 *
 * @param {*}      value The input value.
 * @param {string} field The input's name, for the error.
 * @return {string} The trimmed text.
 */
export function requireText( value, field ) {
	const isMissing = typeof value !== 'string' || ! value.trim();

	if ( isMissing ) {
		fail( `${ field } is required.` );
	}

	return value.trim();
}

/**
 * Returns an input value, or fails if it is not one of the allowed values.
 *
 * @since n.e.x.t
 *
 * @param {*}      value   The input value.
 * @param {Array}  allowed The allowed values.
 * @param {string} field   The input's name, for the error.
 * @return {*} The value.
 */
export function requireOneOf( value, allowed, field ) {
	const isAllowed = allowed.includes( value );

	if ( ! isAllowed ) {
		const allowedList = allowed.join( ', ' );

		fail( `${ field } must be one of: ${ allowedList }.` );
	}

	return value;
}

/**
 * Formats a date as YYYYMMDD-HHMMSS in local time, for run IDs.
 *
 * @since n.e.x.t
 *
 * @param {Date} date The date.
 * @return {string} The formatted date.
 */
export function timestamp( date ) {
	/**
	 * Pads a number to two digits.
	 *
	 * @since n.e.x.t
	 *
	 * @param {number} number The number.
	 * @return {string} The number, padded with a leading zero.
	 */
	function pad( number ) {
		return String( number ).padStart( 2, '0' );
	}

	const day = date.getDate();
	const hours = date.getHours();
	const minutes = date.getMinutes();
	const month = date.getMonth() + 1;
	const seconds = date.getSeconds();
	const year = date.getFullYear();

	return (
		`${ year }${ pad( month ) }${ pad( day ) }-` +
		`${ pad( hours ) }${ pad( minutes ) }${ pad( seconds ) }`
	);
}

/**
 * Converts text to a lowercase, hyphenated slug.
 *
 * @since n.e.x.t
 *
 * @param {string} value     The text.
 * @param {number} maxLength The slug's maximum length.
 * @return {string} The slug, or `item` if nothing is left.
 */
export function slugify( value, maxLength = 40 ) {
	return (
		String( value )
			.toLowerCase()
			.replace( /[^a-z0-9]+/g, '-' )
			.replace( /^-+|-+$/g, '' )
			.slice( 0, maxLength )
			.replace( /-+$/, '' ) || 'item'
	);
}

/**
 * Returns the video being recorded: the last one started, as long as the
 * Chrome it records is still the one open.
 *
 * @since n.e.x.t
 *
 * @param {Object} run The run.
 * @return {?{index: number, video: Object}} The video and its index, or null.
 */
export function currentVideo( run ) {
	const index = run.videos.length - 1;
	const video = run.videos[ index ];

	return video && video.profile === run.chrome ? { index, video } : null;
}

/**
 * Returns the seconds since the current video started, or null if no video
 * is being recorded.
 *
 * @since n.e.x.t
 *
 * @param {Object} run The run.
 * @return {number|null} The seconds, or null.
 */
export function videoSeconds( run ) {
	const current = currentVideo( run );

	if ( ! current ) {
		return null;
	}

	const elapsed = Date.now() - current.video.startedAt;
	const seconds = Math.round( elapsed / 1000 );

	return Math.max( 0, seconds );
}

/**
 * Writes a run's run.json and log.md.
 *
 * @since n.e.x.t
 *
 * @param {Object} run The run.
 */
export function save( run ) {
	const runData = JSON.stringify( run, null, '\t' ) + '\n';
	const runDataPath = runPath( run, 'run.json' );

	writeFileSync( runDataPath, runData );

	const log = renderLog( run );
	const logPath = runPath( run, 'log.md' );

	writeFileSync( logPath, log );
}

/**
 * Renders a run's log.md.
 *
 * @since n.e.x.t
 *
 * @param {Object} run The run.
 * @return {string} The Markdown log.
 */
function renderLog( run ) {
	const lines = [
		`# Run ${ run.id }`,
		'',
		`-   **Journey:** ${ run.name }`,
		`-   **Agent:** ${ describeAgent( run.agent ) }`,
		`-   **Site:** ${ run.site?.url || 'not created yet' }`,
		`-   **Feature flags:** ${
			run.flags.length ? run.flags.join( ', ' ) : 'none'
		}`,
		`-   **Profiles:** ${
			Object.keys( run.profiles ).join( ', ' ) || 'none yet'
		}`,
		`-   **Open Chrome:** ${ run.chrome || 'none' }`,
		`-   **Videos:** ${ run.videos.length }`,
		'',
	];

	lines.push( '## Log', '' );

	for ( const entry of run.entries ) {
		if ( entry.type === 'step' ) {
			lines.push(
				`- **${ entry.name }:** ${ entry.result } - ${ entry.note }`
			);
		} else if ( entry.type === 'console' ) {
			lines.push( `- Console (${ entry.step }): ${ entry.message }` );
		} else {
			const finding = run.findings.find(
				( item ) => item.id === entry.id
			);

			lines.push(
				'',
				`### ${ finding.id }: ${ finding.title }`,
				'',
				`-   **Label:** ${ finding.label }`,
				`-   **Step:** ${ finding.step }`,
				`-   **Expected:** ${ finding.expected }`,
				`-   **Actual:** ${ finding.actual }`,
				`-   **Screenshot:** ${ finding.screenshot || 'none' }`,
				`-   **Video:** ${
					finding.videoSeconds === null
						? 'none'
						: `${ finding.videoSeconds } s`
				}`,
				''
			);
		}
	}

	return lines.join( '\n' ) + '\n';
}

/**
 * Records a step's result on a run (call save() afterwards).
 *
 * @since n.e.x.t
 *
 * @param {Object} run    The run.
 * @param {string} name   The step name.
 * @param {string} result The step result, one of STEP_RESULTS.
 * @param {string} note   One line on what happened.
 */
export function addStep( run, name, result, note ) {
	run.steps.push( { name, result, note } );
	run.entries.push( { type: 'step', name, result, note } );
}

/**
 * Returns a string property for a tool's input schema.
 *
 * @since n.e.x.t
 *
 * @param {string} description The property's description.
 * @return {Object} The schema property.
 */
export function text( description ) {
	return { type: 'string', description };
}

/**
 * The input schema of a tool that takes no input.
 */
export const NO_INPUT = {
	type: 'object',
	properties: {},
	additionalProperties: false,
};
