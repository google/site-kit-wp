/**
 * The `finish_run` tool.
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
import {
	existsSync,
	readdirSync,
	renameSync,
	statSync,
	writeFileSync,
} from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Internal dependencies
 */
import { profileSession, stopChrome } from '../lib/chrome.js';
import { openInBrowser } from '../lib/open-in-browser.js';
import { publishChrome } from '../lib/session.js';
import { cutClips, videoLength } from '../lib/video.js';
import { renderReport } from '../report.js';
import {
	LABELS,
	RUN_RESULTS,
	WORKSPACE,
	requireOneOf,
	requireRun,
	requireText,
	runPath,
	save,
	slugify,
	state,
	text,
} from './utils.js';

/**
 * Moves a video Playwright saved under its own default name (when it was
 * started without the filename next_video gave) to where the run expects it:
 * the largest video in the output folder made while that video was recording.
 *
 * @since n.e.x.t
 *
 * @param {Object} current The run.
 * @return {Array<string>} Notes on the videos moved.
 */
function adoptDefaultVideos( current ) {
	const output = join( WORKSPACE, 'runs', '_mcp-output' );
	const outputExists = existsSync( output );

	if ( ! outputExists ) {
		return [];
	}

	const notes = [];

	current.videos.forEach( ( video, index ) => {
		const saved = existsSync( video.file );

		if ( saved ) {
			return;
		}

		const until = current.videos[ index + 1 ]?.startedAt ?? Date.now();

		const candidates = readdirSync( output )
			.filter( ( name ) => name.endsWith( '.webm' ) )
			.map( ( name ) => {
				const path = join( output, name );
				const stats = statSync( path );

				return {
					path,
					size: stats.size,
					// Not every file system records when a file was created.
					created: stats.birthtimeMs || stats.mtimeMs,
					modified: stats.mtimeMs,
				};
			} )
			.filter(
				( file ) =>
					file.size > 0 &&
					file.created >= video.startedAt - 5000 &&
					file.created <= until
			)
			.sort( ( a, b ) => b.size - a.size );

		if ( candidates.length ) {
			renameSync( candidates[ 0 ].path, video.file );

			notes.push(
				`Video ${
					index + 1
				} was saved under Playwright's default name; it was moved into the run folder.`
			);
		}
	} );

	return notes;
}

/**
 * Checks which of the run's videos were recorded, and how long each is.
 *
 * @since n.e.x.t
 *
 * @param {Object} current The run.
 * @return {Promise<Array<Object>>} For each video: { recorded, length }.
 */
function checkVideos( current ) {
	const checks = current.videos.map( async ( { file } ) => {
		const recorded = existsSync( file ) && statSync( file ).size > 0;

		return {
			recorded,
			length: recorded ? await videoLength( file ) : null,
		};
	} );

	return Promise.all( checks );
}

/**
 * Marks the findings that have no place in their video (recorded after it
 * stopped, or in a video that was never saved), and clears their clips.
 *
 * @since n.e.x.t
 *
 * @param {Object}        current The run.
 * @param {Array<Object>} videos  What checkVideos() found.
 */
function markFindingsAfterVideo( current, videos ) {
	for ( const finding of current.findings ) {
		finding.clip = null;

		const video =
			finding.video === null || finding.video === undefined
				? null
				: videos[ finding.video ];

		finding.afterVideo = Boolean(
			video &&
				finding.videoSeconds !== null &&
				( ! video.recorded ||
					( video.length !== null &&
						finding.videoSeconds > video.length ) )
		);
	}
}

/**
 * Cuts a clip from each finding's own video, for each finding with a time in
 * it.
 *
 * @since n.e.x.t
 *
 * @param {Object}        current The run.
 * @param {Array<Object>} videos  What checkVideos() found.
 * @return {Promise<Array<string>>} Problems cutting the clips, if any.
 */
async function cutFindingClips( current, videos ) {
	const clipFindings = current.findings.filter(
		( finding ) =>
			finding.video !== null &&
			finding.video !== undefined &&
			videos[ finding.video ]?.recorded &&
			finding.videoSeconds !== null &&
			! finding.afterVideo
	);

	const slugEntries = clipFindings.map( ( finding ) => [
		finding,
		`${ finding.id.toLowerCase() }-${ slugify( finding.title, 30 ) }`,
	] );

	const clipsFile = runPath( current, 'clips.tsv' );
	const slugs = new Map( slugEntries );

	const clipList = clipFindings
		.map(
			( finding ) =>
				`${ finding.video + 1 }\t${
					finding.videoSeconds
				}\t${ slugs.get( finding ) }\n`
		)
		.join( '' );

	writeFileSync( clipsFile, clipList );

	const errors = [];

	for ( const [ index, { file } ] of current.videos.entries() ) {
		const findings = clipFindings.filter(
			( finding ) => finding.video === index
		);

		if ( ! findings.length ) {
			continue;
		}

		const clipsFolder = runPath( current, 'clips' );

		const requests = findings.map( ( finding ) => ( {
			seconds: finding.videoSeconds,
			slug: slugs.get( finding ),
		} ) );

		const cut = await cutClips( file, clipsFolder, requests );

		errors.push( ...cut.errors );

		for ( const finding of findings ) {
			const slug = slugs.get( finding );
			const made = cut.made.has( slug );

			if ( made ) {
				finding.clip = slug;
			}
		}
	}

	return errors;
}

/**
 * Stops a prepare_profile still waiting, signs the run's Google profiles out
 * of Google, quits the run's Chrome and deletes every profile the run made.
 *
 * @since n.e.x.t
 *
 * @param {Object} current The run.
 * @return {Promise<Array<string>>} Problems closing Chrome, if any.
 */
async function closeProfiles( current ) {
	if ( state.preparation ) {
		state.preparation.controller.abort();
		await state.preparation.done;
	}

	// Let an open_chrome in progress finish, so its Chrome is closed too.
	await state.chromeBusy?.done;

	const notes = [];

	const googleSessions = Object.entries( current.profiles )
		.filter( ( [ , profile ] ) => profile.google )
		.map( ( [ name ] ) => profileSession( current.id, name ) );

	const google = new Set( googleSessions );

	// Only the profiles this run made: another run's can share its prefix.
	for ( const session of current.sessions ) {
		try {
			const signOut = google.has( session );

			const { signedOut } = await stopChrome( session, { signOut } );

			if ( signedOut === false ) {
				notes.push(
					`The ${ session } profile could not be signed out of Google before it was deleted. Sign the test account out of its other sessions in its Google Account settings.`
				);
			}
		} catch ( error ) {
			notes.push( `Closing Chrome failed: ${ error.message }` );
		}
	}

	current.chrome = null;
	current.port = null;

	publishChrome( null );

	return notes;
}

/**
 * Writes a finished run's result.json.
 *
 * @since n.e.x.t
 *
 * @param {Object} current The run.
 */
function writeResult( current ) {
	const profileEntries = Object.entries( current.profiles ).map(
		( [ name, { account, google } ] ) => [ name, { account, google } ]
	);

	const profiles = Object.fromEntries( profileEntries );

	const videos = current.videos
		.filter( ( video ) => video.recorded )
		.map( ( video ) => ( {
			file: relative( current.dir, video.file ),
			profile: video.profile,
		} ) );

	const findings = current.findings.map( ( { id, label, title, step } ) => ( {
		id,
		label,
		title,
		step,
	} ) );

	const result = {
		// eslint-disable-next-line sitekit/acronym-case -- result.json key read by scripts.
		runId: current.id,
		journey: current.name,
		agent: current.agent || null,
		result: current.result,
		site: current.site?.url || null,
		flags: current.flags,
		flagChanges: current.flagChanges,
		profiles,
		videos,
		startedAt: current.startedAt,
		finishedAt: current.finishedAt,
		steps: current.steps,
		findings,
	};

	const json = JSON.stringify( result, null, '\t' );
	const resultFile = runPath( current, 'result.json' );

	writeFileSync( resultFile, json + '\n' );
}

/**
 * Opens a run's report, unless SITE_KIT_QA_OPEN_REPORT is 0.
 *
 * @since n.e.x.t
 *
 * @param {Object} current The run.
 * @return {Promise<Array<string>>} Messages about a report that failed to open.
 */
async function openReport( current ) {
	const messages = [];

	if ( process.env.SITE_KIT_QA_OPEN_REPORT !== '0' ) {
		const reportFile = runPath( current, 'report.html' );

		try {
			await openInBrowser( reportFile );
		} catch ( error ) {
			messages.push(
				`Opening the report failed (${ error.message }). Open ${ reportFile } yourself.`
			);
		}
	}

	return messages;
}

/**
 * Counts a run's findings by label.
 *
 * @since n.e.x.t
 *
 * @param {Object} current The run.
 * @return {Array<string>} A count per label with findings, for example `2 Bug`.
 */
function countFindings( current ) {
	return LABELS.map( ( label ) => [
		label,
		current.findings.filter( ( finding ) => finding.label === label )
			.length,
	] )
		.filter( ( [ , count ] ) => count )
		.map( ( [ label, count ] ) => `${ count } ${ label }` );
}

/**
 * Finishes the current run: closes Chrome, cuts clips, and writes and opens
 * the report.
 *
 * @since n.e.x.t
 *
 * @param {Object} input The tool input.
 * @return {Promise<string>} The result, finding counts, and report path.
 */
async function run( input ) {
	const current = requireRun();

	const result = requireOneOf( input.result, RUN_RESULTS, 'result' );
	const summary = requireText( input.summary, 'summary' );
	const notes = [];

	// From here on, other calls (including a retry of this one) are refused.
	current.finishing = true;

	// Stop a site creation still in progress for this run before finishing it.
	if ( state.siteCreation?.run === current ) {
		state.siteCreation.controller.abort();
		await state.siteCreation.done;
	}

	const profileNotes = await closeProfiles( current );
	const videoNotes = adoptDefaultVideos( current );
	const videos = await checkVideos( current );

	current.videos.forEach( ( video, index ) => {
		video.recorded = videos[ index ].recorded;
	} );

	const hasVideo = videos.some( ( video ) => video.recorded );

	markFindingsAfterVideo( current, videos );

	const clipErrors = await cutFindingClips( current, videos );

	notes.push( ...profileNotes, ...videoNotes, ...clipErrors );

	current.finished = true;
	current.result = result;
	current.summary = summary;

	current.notTested =
		typeof input.not_tested === 'string' ? input.not_tested.trim() : '';

	current.finishedAt = new Date().toISOString();
	current.hasVideo = hasVideo;
	current.notes = notes;

	delete current.finishing;

	save( current );

	const html = renderReport( current );
	const reportFile = runPath( current, 'report.html' );

	writeFileSync( reportFile, html );
	writeResult( current );

	const messages = await openReport( current );
	const counts = countFindings( current );

	return [
		`Result: ${ result }`,
		`Findings: ${ counts.length ? counts.join( ', ' ) : 'none' }`,
		`Report: ${ reportFile }`,
		...notes,
		...messages,
	].join( '\n' );
}

export default {
	name: 'finish_run',
	description:
		"Finish the run: sign the run's profiles out of Google, close Chrome, delete the profiles, cut a clip for each finding, write report.html and result.json, and open the report. Call browser_stop_video first.",
	inputSchema: {
		type: 'object',
		properties: {
			result: { type: 'string', enum: RUN_RESULTS },
			summary: text(
				'Two or three sentences: how far the journey got, the most important problems, and anything the person running the tests must fix before the next run.'
			),
			not_tested: text(
				'Anything in the journey you could not test. Leave out if you tested it all.'
			),
		},
		required: [ 'result', 'summary' ],
		additionalProperties: false,
	},
	run,
};
