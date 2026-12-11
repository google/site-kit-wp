/**
 * Internal dependencies
 */
import { NO_INPUT, fail, requireRun, videoSeconds } from './utils.js';

/**
 * Returns how many seconds the current run's video has been running.
 *
 * @since n.e.x.t
 *
 * @return {string} The seconds.
 */
function run() {
	const seconds = videoSeconds( requireRun() );
	if ( seconds === null ) {
		fail(
			'No video is being recorded. Call next_video, then browser_start_video with the path it gives.'
		);
	}
	return String( seconds );
}

export default {
	name: 'video_time',
	description: 'How many seconds the video has been running.',
	inputSchema: NO_INPUT,
	run,
};
