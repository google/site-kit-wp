/**
 * The `next_video` tool.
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

	const startedAt = Date.now();

	current.videos.push( {
		file,
		profile: current.chrome,
		startedAt,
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
