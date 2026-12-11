/**
 * External dependencies
 */
import { writeFileSync } from 'node:fs';

/**
 * Internal dependencies
 */
import { screenshotFrontTab } from '../lib/chrome.js';
import { requireNoPreparation } from './profiles.js';
import {
	currentVideo,
	fail,
	requireRun,
	requireText,
	runPath,
	save,
	slugify,
	text,
	videoSeconds,
} from './utils.js';

const DETAIL_SCALE = { normal: 0.5, full: 1 };

/**
 * Screenshots the front tab of the QA Chrome and saves it in the run folder.
 *
 * @since n.e.x.t
 *
 * @param {Object} input The tool input.
 * @return {Promise<Array>} The tool result: a text message and the preview image.
 */
async function run( input ) {
	const current = requireRun();
	requireNoPreparation();
	if ( ! current.port ) {
		fail( 'No QA Chrome is open. Call open_chrome first.' );
	}
	const name = requireText( input.name, 'name' );
	const detail = input.detail ?? 'normal';
	if ( ! ( detail in DETAIL_SCALE ) ) {
		fail( 'detail must be normal or full.' );
	}

	// Take it first, so the video time is when the page looked like this.
	const video = currentVideo( current );
	const seconds = videoSeconds( current );
	const shot = await screenshotFrontTab( current.port, {
		fullPage: input.full_page === true,
		previewScale: DETAIL_SCALE[ detail ],
	} );

	current.screenshots += 1;
	const number = String( current.screenshots ).padStart( 2, '0' );
	const path = runPath(
		current,
		'screenshots',
		`${ number }-${ slugify( name ) }.png`
	);
	writeFileSync( path, Buffer.from( shot.png, 'base64' ) );
	// Remember when it was taken, so a finding logged later can point to it.
	current.screenshotTimes[ path ] = {
		video: video ? video.index : null,
		seconds,
	};
	save( current );

	return [
		{
			type: 'text',
			text: `Saved ${ path } (${ shot.width }x${ shot.height }) of ${
				shot.url
			}${ seconds === null ? '' : ` at ${ seconds } s` }.`,
		},
		{ type: 'image', data: shot.preview, mimeType: 'image/jpeg' },
	];
}

export default {
	name: 'screenshot',
	description:
		'Screenshot the tab in front of the QA Chrome, save it in the run folder for the report, and show it to you. The image you get is half size unless detail is full; the saved file is always full size. Use the saved path for log_finding.',
	inputSchema: {
		type: 'object',
		properties: {
			name: text(
				'A few words for what it shows, for example policies filled.'
			),
			full_page: {
				type: 'boolean',
				description:
					'The whole page rather than what is in view. Usually leave out.',
			},
			detail: {
				type: 'string',
				enum: [ 'normal', 'full' ],
				description:
					'full shows you the image at full size, to read small text. Usually leave out.',
			},
		},
		required: [ 'name' ],
		additionalProperties: false,
	},
	run,
};
