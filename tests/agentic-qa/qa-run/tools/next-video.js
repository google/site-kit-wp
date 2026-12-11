/**
 * Internal dependencies
 */
import { NO_INPUT, fail, requireRun, runPath, save } from './utils.js';

/**
 * Records the start of a new video of the open Chrome and returns where to
 * save it.
 *
 * @since n.e.x.t
 *
 * @return {string} The video's path, for browser_start_video.
 */
function run() {
	const current = requireRun();
	if ( ! current.chrome ) {
		fail( 'No QA Chrome is open. Call open_chrome first.' );
	}
	const file = runPath(
		current,
		`journey-${ current.videos.length + 1 }.webm`
	);
	current.videos.push( {
		file,
		profile: current.chrome,
		startedAt: Date.now(),
	} );
	save( current );
	return `${ file }\nNow call browser_start_video with filename set to this path (the setting is called filename) and cursor: true.`;
}

export default {
	name: 'next_video',
	description:
		'Start timing a new video of the open Chrome and get the path to record it to. Call it, then browser_start_video with filename set to that path, straight away. Each Chrome window gets its own video.',
	inputSchema: NO_INPUT,
	run,
};
