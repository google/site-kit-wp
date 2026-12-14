/**
 * The `log_finding` tool.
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
import { existsSync } from 'node:fs';

/**
 * Internal dependencies
 */
import {
	LABELS,
	currentVideo,
	fail,
	requireOneOf,
	requireRun,
	requireText,
	save,
	text,
	videoSeconds,
} from './utils.js';

/**
 * Finds the screenshot a finding points to: the path the screenshot tool
 * gave, or any shorter form of it, such as runs/<run-id>/screenshots/03-name.png
 * or 03-name.png.
 *
 * @since n.e.x.t
 *
 * @param {Object} current The current run.
 * @param {*}      value   The screenshot input.
 * @return {string} The screenshot's full path, or an empty string for none.
 */
function findScreenshot( current, value ) {
	const given =
		typeof value === 'string' ? value.trim().replace( /^\.\//, '' ) : '';

	if ( ! given ) {
		return '';
	}

	const screenshot = Object.keys( current.screenshotTimes ).find(
		( path ) => path === given || path.endsWith( `/${ given }` )
	);

	if ( ! screenshot ) {
		fail(
			'screenshot must be a path that the screenshot tool gave you in this run.'
		);
	}

	return screenshot;
}

/**
 * Returns when a finding happened: when its screenshot was taken, or else
 * now, in the video that was recording then.
 *
 * @since n.e.x.t
 *
 * @param {Object} current    The current run.
 * @param {string} screenshot The finding's screenshot, or an empty string.
 * @return {{video: ?number, seconds: ?number}} The video index and seconds.
 */
function whenTaken( current, screenshot ) {
	if ( screenshot ) {
		return current.screenshotTimes[ screenshot ];
	}

	return {
		video: currentVideo( current )?.index ?? null,
		seconds: videoSeconds( current ),
	};
}

/**
 * Records a finding on the current run.
 *
 * @since n.e.x.t
 *
 * @param {Object} input The tool input.
 * @return {string} The confirmation message.
 */
function run( input ) {
	const current = requireRun();

	const screenshot = findScreenshot( current, input.screenshot );
	const taken = whenTaken( current, screenshot );

	let seconds = input.video_seconds;

	const wholeSeconds = Number.isInteger( seconds );

	if ( seconds === undefined || seconds === null ) {
		seconds = taken.seconds;
	} else if ( ! wholeSeconds || seconds < 0 ) {
		fail( 'video_seconds must be a whole number of seconds, or left out.' );
	}

	const finding = {
		id: `F${ String( current.findings.length + 1 ).padStart( 2, '0' ) }`,
		label: requireOneOf( input.label, LABELS, 'label' ),
		title: requireText( input.title, 'title' ),
		step: requireText( input.step, 'step' ),
		expected: requireText( input.expected, 'expected' ),
		actual: requireText( input.actual, 'actual' ),
		screenshot: screenshot || null,
		video: seconds === null ? null : taken.video,
		videoSeconds: seconds,
	};

	current.findings.push( finding );
	current.entries.push( { type: 'finding', id: finding.id } );
	save( current );

	const missing = screenshot && ! existsSync( screenshot );

	const warning = missing
		? ` Note: ${ screenshot } does not exist yet; take the screenshot with that filename.`
		: '';

	return `Logged ${ finding.id }${
		seconds === null ? '' : ` at ${ seconds } s`
	}.${ warning }`;
}

export default {
	name: 'log_finding',
	description:
		'Record a finding as soon as you find it. Its video time is when its screenshot was taken (or now, with no screenshot) unless you give video_seconds.',
	inputSchema: {
		type: 'object',
		properties: {
			label: { type: 'string', enum: LABELS },
			title: text( 'A short title that names the problem.' ),
			step: text( 'The step it happened in.' ),
			expected: text(
				'What the journey says, or what a user would expect.'
			),
			actual: text( 'What you saw.' ),
			screenshot: text(
				'The screenshot showing it: a path the screenshot tool gave you.'
			),
			video_seconds: {
				type: 'integer',
				description:
					'Seconds into the video, only if neither the screenshot time nor now is right. Usually leave out.',
			},
		},
		required: [ 'label', 'title', 'step', 'expected', 'actual' ],
		additionalProperties: false,
	},
	run,
};
