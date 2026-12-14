/**
 * Builds a run's report.html from the run data the qa-run tools collect. The
 * page is self-contained: inline styles and script, and paths relative to the
 * run folder, so the folder can be zipped or moved.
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
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Internal dependencies
 */
import { describeAgent } from './lib/agent.js';

const modulePath = fileURLToPath( import.meta.url );
const moduleDir = dirname( modulePath );
const stylesPath = join( moduleDir, 'report.css' );
const STYLES = readFileSync( stylesPath, 'utf8' );

const LABEL_ORDER = [
	'Blocked',
	'Bug',
	'Visual UI',
	'Language',
	'Question',
	'Enhancement',
];

// "Play from" buttons jump a finding's video to the finding's time.
const SCRIPT = `
document.addEventListener( 'click', ( event ) => {
	const button = event.target.closest( '.seek' );
	const video =
		button && document.getElementById( 'video-' + button.dataset.video );
	if ( ! button || ! video ) {
		return;
	}
	video.currentTime = Number( button.dataset.t ) || 0;
	video.scrollIntoView( { behavior: 'smooth', block: 'center' } );
	video.play();
} );
`;

/**
 * Escapes a value for use in HTML text or a double-quoted attribute.
 *
 * @since n.e.x.t
 *
 * @param {*} value The value; null and undefined become an empty string.
 * @return {string} The escaped value.
 */
function escape( value ) {
	return String( value ?? '' )
		.replace( /&/g, '&amp;' )
		.replace( /</g, '&lt;' )
		.replace( />/g, '&gt;' )
		.replace( /"/g, '&quot;' );
}

/**
 * Turns a label into an is-* class name.
 *
 * @since n.e.x.t
 *
 * @param {string} text The label.
 * @return {string} The class name.
 */
function cssClass( text ) {
	return `is-${ String( text )
		.toLowerCase()
		.replace( /[^a-z]+/g, '-' ) }`;
}

/**
 * Formats a number of seconds as minutes and seconds (m:ss).
 *
 * @since n.e.x.t
 *
 * @param {number} seconds The number of seconds.
 * @return {string} The formatted time.
 */
function minutesSeconds( seconds ) {
	const minutes = Math.floor( seconds / 60 );
	const paddedSeconds = String( seconds % 60 ).padStart( 2, '0' );

	return `${ minutes }:${ paddedSeconds }`;
}

/**
 * Makes a path relative to the run folder. Paths in the run data start with
 * the run folder; the report sits in that folder, so this drops that part.
 *
 * @since n.e.x.t
 *
 * @param {Object} run  The run data.
 * @param {string} path The path.
 * @return {string} The path relative to the run folder.
 */
function relative( run, path ) {
	const prefix = `${ run.dir }/`;
	const isInRunFolder = path.startsWith( prefix );

	return isInRunFolder ? path.slice( prefix.length ) : path;
}

/**
 * Renders one finding as HTML, with its video link and evidence.
 *
 * @since n.e.x.t
 *
 * @param {Object} run     The run data.
 * @param {Object} finding The finding.
 * @return {string} The finding's HTML.
 */
function renderFinding( run, finding ) {
	const rows = [
		[ 'Step', escape( finding.step ) ],
		[ 'Expected', escape( finding.expected ) ],
		[ 'Actual', escape( finding.actual ) ],
	];

	const video =
		finding.video === null || finding.video === undefined
			? null
			: run.videos[ finding.video ];

	const canPlayFromFinding =
		video?.recorded &&
		finding.videoSeconds !== null &&
		! finding.afterVideo;

	if ( canPlayFromFinding ) {
		const startTime = minutesSeconds( finding.videoSeconds );
		const videoNumber = finding.video + 1;

		rows.push( [
			'Video',
			`<md-filled-tonal-button class="seek" data-video="${ videoNumber }" data-t="${ finding.videoSeconds }"><md-icon slot="icon">play_arrow</md-icon>Play video ${ videoNumber } from ${ startTime }</md-filled-tonal-button>`,
		] );
	}

	const evidence = [];

	if ( finding.clip ) {
		const clip = escape( finding.clip );

		evidence.push(
			`<figure><video src="clips/${ clip }.webm" controls preload="metadata"></video><figcaption class="md-typescale-body-small">Clip around the finding</figcaption></figure>`
		);
	}

	if ( finding.screenshot ) {
		const alt = escape( finding.title );
		const screenshotPath = relative( run, finding.screenshot );
		const src = escape( screenshotPath );

		evidence.push(
			`<figure><a href="${ src }"><img src="${ src }" alt="${ alt }" loading="lazy" /></a><figcaption class="md-typescale-body-small">${ src }</figcaption></figure>`
		);
	}

	const details = rows
		.map( ( [ term, value ] ) => `<dt>${ term }</dt><dd>${ value }</dd>` )
		.join( '' );

	const evidenceSection = evidence.length
		? `<div class="evidence">${ evidence.join( '' ) }</div>`
		: '';

	return `
		<article class="finding card" id="${ finding.id.toLowerCase() }">
			<md-elevation></md-elevation>
			<header>
				<span class="tag md-typescale-label-large ${ cssClass(
					finding.label
				) }">${ escape( finding.label ) }</span>
				<h3 class="md-typescale-title-medium">${ finding.id }: ${ escape(
		finding.title
	) }</h3>
			</header>
			<dl class="md-typescale-body-medium">${ details }</dl>
			${ evidenceSection }
		</article>`;
}

/**
 * Renders the run's HTML report.
 *
 * @since n.e.x.t
 *
 * @param {Object} run The run data.
 * @return {string} The report's HTML.
 */
export function renderReport( run ) {
	const finished = new Date( run.finishedAt );
	const started = new Date( run.startedAt );
	const elapsedMinutes = Math.round( ( finished - started ) / 60000 );
	const minutes = Math.max( 1, elapsedMinutes );

	const findings = [ ...run.findings ].sort(
		( a, b ) =>
			LABEL_ORDER.indexOf( a.label ) - LABEL_ORDER.indexOf( b.label )
	);

	const summary = [
		run.summary,
		run.notTested ? `Not tested: ${ run.notTested }` : '',
		...run.notes,
	]
		.filter( Boolean )
		.map(
			( paragraph ) =>
				`<p class="md-typescale-body-large">${ escape(
					paragraph
				) }</p>`
		)
		.join( '' );

	const site = run.site?.url
		? `<a href="${ escape( run.site.url ) }">${ escape(
				run.site.url
		  ) }</a>`
		: 'Not created';

	const steps = run.steps
		.map(
			( step, index ) =>
				`<tr><td>${ index + 1 }</td><td>${ escape(
					step.name
				) }</td><td><span class="tag md-typescale-label-large ${ cssClass(
					step.result
				) }">${ escape( step.result ) }</span></td><td>${ escape(
					step.note
				) }</td></tr>`
		)
		.join( '' );

	const consoleItems = run.console.length
		? `<ul class="console md-typescale-body-medium">${ run.console
				.map(
					( entry ) =>
						`<li>${ escape( entry.step ) }: ${ escape(
							entry.message
						) }</li>`
				)
				.join( '' ) }</ul>`
		: '<p class="md-typescale-body-medium">None.</p>';

	const recorded = run.videos
		.map( ( video, index ) => ( { ...video, number: index + 1 } ) )
		.filter( ( video ) => video.recorded );

	const videos = recorded.length
		? `<section><h2 class="md-typescale-title-large">Video${
				recorded.length > 1 ? 's' : ''
		  }</h2><div class="videos">${ recorded
				.map( ( video ) => {
					const videoPath = relative( run, video.file );

					return `<div><h3 class="md-typescale-title-medium">Video ${
						video.number
					}: profile ${ escape(
						video.profile
					) }</h3><video id="video-${ video.number }" src="${ escape(
						videoPath
					) }" controls preload="metadata"></video></div>`;
				} )
				.join( '' ) }</div></section>`
		: '';

	const videoLinks = recorded
		.map( ( video ) => {
			const videoPath = relative( run, video.file );

			return `<md-list-item type="link" href="${ escape(
				videoPath
			) }"><md-icon slot="start">movie</md-icon>Video ${
				video.number
			} (${ escape( video.profile ) })</md-list-item>`;
		} )
		.join( '' );

	const profileNames = Object.keys( run.profiles );

	const profiles = profileNames.length
		? profileNames
				.map(
					( name ) =>
						`${ escape( name ) }: ${
							run.profiles[ name ].account
								? escape( run.profiles[ name ].account )
								: 'No Google account'
						}`
				)
				.join( '<br />' )
		: 'None';

	const flags = run.flagChanges.length
		? run.flagChanges
				.map( ( change ) => {
					const changedAt = new Date(
						change.at
					).toLocaleTimeString();
					const flagNames = change.flags.join( ', ' );

					return `${ escape( changedAt ) }: ${
						change.flags.length ? escape( flagNames ) : 'none'
					}`;
				} )
				.join( '<br />' )
		: 'None';

	const agent = describeAgent( run.agent );
	const startedAt = started.toLocaleString();

	return `<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>${ escape( run.name ) }: ${ escape( run.result ) }</title>
		<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap" />
		<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined" />
		<script type="importmap">
			{ "imports": { "@material/web/": "https://esm.run/@material/web/" } }
		</script>
		<script type="module">
			import '@material/web/all.js';
			import { styles as typescaleStyles } from '@material/web/typography/md-typescale-styles.js';
			document.adoptedStyleSheets.push( typescaleStyles.styleSheet );
		</script>
		<style>
${ STYLES }
		</style>
	</head>
	<body>
		<main>
			<div class="header">
				<h1 class="md-typescale-headline-medium">${ escape( run.name ) }</h1>
				<span class="tag md-typescale-label-large ${ cssClass(
					run.result
				) }">${ escape( run.result ) }</span>
			</div>

			<div class="card table-card">
				<md-elevation></md-elevation>
				<table class="meta md-typescale-body-medium">
					<tr><th>Run</th><td>${ escape( run.id ) }</td></tr>
					<tr><th>Agent</th><td>${ escape( agent ) }</td></tr>
					<tr><th>Site</th><td>${ site }</td></tr>
					<tr><th>Feature flags</th><td>${ flags }</td></tr>
					<tr><th>Profiles</th><td>${ profiles }</td></tr>
					<tr><th>Started</th><td>${ escape( startedAt ) }</td></tr>
					<tr><th>Duration</th><td>${ minutes } minute${
		minutes === 1 ? '' : 's'
	}</td></tr>
				</table>
			</div>

			<section class="summary">
				<h2 class="md-typescale-title-large">Summary</h2>
				${ summary }
			</section>

			${ videos }


			<section>
				<h2 class="md-typescale-title-large">Steps</h2>
				<div class="card table-card">
					<md-elevation></md-elevation>
					<table class="md-typescale-body-medium">
						<thead><tr><th>#</th><th>Step</th><th>Result</th><th>Notes</th></tr></thead>
						<tbody>${ steps }</tbody>
					</table>
				</div>
			</section>

			<section>
				<h2 class="md-typescale-title-large">Findings</h2>
				${
					findings.length
						? `<div class="findings">${ findings
								.map( ( finding ) =>
									renderFinding( run, finding )
								)
								.join( '' ) }</div>`
						: '<p class="md-typescale-body-medium">No findings.</p>'
				}
			</section>

			<section>
				<h2 class="md-typescale-title-large">Console and layout shifts</h2>
				${ consoleItems }
			</section>

			<section>
				<h2 class="md-typescale-title-large">Evidence</h2>
				<div class="card list-card">
					<md-elevation></md-elevation>
					<md-list>
						${ videoLinks }
						<md-list-item type="link" href="screenshots/"><md-icon slot="start">photo_library</md-icon>Screenshots</md-list-item>
						<md-list-item type="link" href="log.md"><md-icon slot="start">description</md-icon>Run log</md-list-item>
						<md-list-item type="link" href="result.json"><md-icon slot="start">data_object</md-icon>Result data</md-list-item>
					</md-list>
				</div>
			</section>
		</main>
		<script>${ SCRIPT }</script>
	</body>
</html>
`;
}
