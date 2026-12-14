/**
 * The run video: its length, and short clips around findings, with ffmpeg.
 * Playwright records WebM, so the clips are WebM too.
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
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Internal dependencies
 */
import { runProgram } from './process.js';

const CLIP_BEFORE = 10;
const CLIP_AFTER = 5;

/**
 * Reads the video's length from its header, with ffprobe.
 *
 * @since n.e.x.t
 *
 * @param {string} file The video.
 * @return {Promise<number|null>} The length in seconds, or null if unknown.
 */
async function duration( file ) {
	const { code, stdout } = await runProgram( 'ffprobe', [
		'-v',
		'error',
		'-show_entries',
		'format=duration',
		'-of',
		'csv=p=0',
		file,
	] );

	const seconds = Number( stdout );
	const isLength = code === 0 && Number.isFinite( seconds ) && seconds > 0;

	return isLength ? seconds : null;
}

/**
 * Gets the video's length in seconds. Playwright writes WebM as a stream
 * without a length in its header, so if ffprobe cannot tell, decode it to find
 * out.
 *
 * @since n.e.x.t
 *
 * @param {string} file The video.
 * @return {Promise<number|null>} The length in seconds, or null if unknown.
 */
export async function videoLength( file ) {
	const fromHeader = await duration( file );

	if ( fromHeader ) {
		return fromHeader;
	}

	const { stderr } = await runProgram( 'ffmpeg', [
		'-nostdin',
		'-i',
		file,
		'-map',
		'0:v:0',
		'-c',
		'copy',
		'-f',
		'null',
		'-',
	] );

	const times = [ ...stderr.matchAll( /time=(\d+):(\d+):(\d+(?:\.\d+)?)/g ) ];

	if ( ! times.length ) {
		return null;
	}

	const [ , hours, minutes, seconds ] = times[ times.length - 1 ];

	return Number( hours ) * 3600 + Number( minutes ) * 60 + Number( seconds );
}

/**
 * Cuts a clip around each time. Each clip is re-encoded, so it starts exactly at
 * its time rather than at the nearest keyframe.
 *
 * @since n.e.x.t
 *
 * @param {string}                            video The full video.
 * @param {string}                            dir   Where the clips go.
 * @param {{seconds: number, slug: string}[]} clips One per clip.
 * @return {Promise<{made: Set<string>, errors: string[]}>} The slugs of the clips made, and any errors.
 */
export async function cutClips( video, dir, clips ) {
	const errors = [];
	const made = new Set();

	if ( ! clips.length ) {
		return { made, errors };
	}

	mkdirSync( dir, { recursive: true } );

	for ( const { seconds, slug } of clips ) {
		const clipLength = String( CLIP_BEFORE + CLIP_AFTER );
		const clipStart = Math.max( 0, seconds - CLIP_BEFORE );
		const out = join( dir, `${ slug }.webm` );
		const startTime = String( clipStart );

		const { code, stderr } = await runProgram( 'ffmpeg', [
			'-nostdin',
			'-loglevel',
			'error',
			'-y',
			'-ss',
			startTime,
			'-i',
			video,
			'-t',
			clipLength,
			'-c:v',
			'libvpx',
			'-deadline',
			'realtime',
			'-cpu-used',
			'8',
			'-crf',
			'10',
			'-b:v',
			'2M',
			'-an',
			out,
		] );

		// A time past the end of the video gives an empty clip; drop it.
		const clipExists = existsSync( out );
		const length = clipExists ? await duration( out ) : null;

		if ( code === 0 && length && length >= 0.5 ) {
			made.add( slug );
		} else {
			rmSync( out, { force: true } );

			if ( code !== 0 ) {
				errors.push(
					`Cutting ${ slug } failed: ${
						stderr || `ffmpeg exited with ${ code }`
					}`
				);
			}
		}
	}

	return { made, errors };
}
