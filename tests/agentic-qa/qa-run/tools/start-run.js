/**
 * External dependencies
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Internal dependencies
 */
import { findChrome, sweepProfiles } from '../lib/chrome.js';
import { checkRequirements } from '../lib/config.js';
import { sweepSessions } from '../lib/session.js';
import {
	WORKSPACE,
	fail,
	requireText,
	runPath,
	save,
	state,
	text,
	timestamp,
} from './utils.js';

/**
 * Returns a run's slug, or fails if it is missing or malformed.
 *
 * @since n.e.x.t
 *
 * @param {*} value The slug input.
 * @return {string} The slug.
 */
function requireSlug( value ) {
	const slug = requireText( value, 'slug' );
	if ( ! /^[a-z0-9]+(-[a-z0-9]+)*$/.test( slug ) || slug.length > 30 ) {
		fail(
			'slug must be up to 30 lowercase letters, numbers and single hyphens, for example rrm-newsletter.'
		);
	}
	return slug;
}

/**
 * Creates a new run folder, adding a counter to its ID if the folder exists.
 *
 * @since n.e.x.t
 *
 * @param {Date}   startedAt When the run started.
 * @param {string} slug      The run's slug.
 * @return {string} The run ID, which is also the folder's name.
 */
function claimRunFolder( startedAt, slug ) {
	mkdirSync( join( WORKSPACE, 'runs' ), { recursive: true } );
	let id;
	for ( let attempt = 1; ; attempt++ ) {
		id = `${ timestamp( startedAt ) }-${ slug }${
			attempt > 1 ? `-${ attempt }` : ''
		}`;
		try {
			mkdirSync( join( WORKSPACE, 'runs', id ) );
			break;
		} catch ( error ) {
			if ( error.code !== 'EEXIST' || attempt >= 50 ) {
				throw error;
			}
		}
	}
	return id;
}

/**
 * Starts a QA run: checks the requirements and creates its ID and folder.
 *
 * @since n.e.x.t
 *
 * @param {Object} input The tool input.
 * @return {Promise<string>} The run ID, folder, and what to do next.
 */
async function run( input ) {
	if ( state.run && ! state.run.finished ) {
		fail(
			`Run ${ state.run.id } has not finished. Call finish_run first.`
		);
	}

	const name = requireText( input.name, 'name' );
	const slug = requireSlug( input.slug );

	checkRequirements();
	if ( ! findChrome() ) {
		fail(
			'Could not find Google Chrome (https://www.google.com/chrome/). Install it, or set SITE_KIT_QA_CHROME_PATH to the Chrome executable.'
		);
	}
	sweepSessions();
	// Profiles left by a server that crashed or was killed.
	await sweepProfiles();
	// Claim the run folder, so runs started in the same second (side by side,
	// on other ports) get different IDs, folders and Chrome profiles.
	const startedAt = new Date();
	const id = claimRunFolder( startedAt, slug );

	const current = {
		id,
		name,
		slug,
		flags: [],
		flagChanges: [],
		profiles: {},
		sessions: [],
		chrome: null,
		videos: [],
		port: null,
		dir: join( WORKSPACE, 'runs', id ),
		startedAt: startedAt.toISOString(),
		site: null,
		screenshots: 0,
		screenshotTimes: {},
		steps: [],
		findings: [],
		console: [],
		entries: [],
		finished: false,
	};
	state.run = current;

	mkdirSync( runPath( current, 'screenshots' ) );
	save( current );

	return [
		`Run ID: ${ id }`,
		`Run folder: ${ current.dir }`,
		'Next: prepare the Google profiles the journey needs (ask the person first), then create_site.',
	].join( '\n' );
}

export default {
	name: 'start_run',
	description:
		'Start a QA run: check the requirements and create the run ID and folder. Call first, before any other run or browser tool.',
	inputSchema: {
		type: 'object',
		properties: {
			name: text(
				'A short name for the run, for the report, chosen from the journey.'
			),
			slug: text(
				'A few lowercase words joined by hyphens, for the run ID, for example rrm-newsletter.'
			),
		},
		required: [ 'name', 'slug' ],
		additionalProperties: false,
	},
	run,
};
