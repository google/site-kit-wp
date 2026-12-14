/**
 * The `video_time` tool.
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
import { NO_INPUT, fail, requireRun, videoSeconds } from './utils.js';

/**
 * Returns how many seconds the current run's video has been running.
 *
 * @since n.e.x.t
 *
 * @return {string} The seconds.
 */
function run() {
	const current = requireRun();
	const seconds = videoSeconds( current );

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
