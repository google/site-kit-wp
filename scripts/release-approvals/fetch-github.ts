#!/usr/bin/env node
/* eslint-disable no-console */

/**
 * Fetches Site Kit issues or pull requests for the release approvals report,
 * batched into one aliased GraphQL query per 20 items.
 *
 * Usage:
 *   `node fetch-github.ts pulls <out-dir> <number>...`
 *   `node fetch-github.ts issues <out-dir> [--from-pulls] [<number>...]`
 *
 * For each item it writes `<out-dir>/<issues|pulls>/<number>.json` in the
 * flat shapes `PullFile` and `IssueFile` below. For issues it also writes
 * `<number>.txt`, the comments as `=== @login date ===` blocks.
 *
 * `--from-pulls` adds the `issues` of every PR already saved in
 * `<out-dir>/pulls/`.
 *
 * It prints one line per finding: `ERROR`, `MISSING` (not saved), `TRUNCATED`,
 * `UNLINKED` (GitHub links the PR to no issue), `MISMATCH` (GitHub's link
 * disagrees with the PR body and branch), then the query cost per batch. It
 * exits with 1 if anything is missing.
 */

/**
 * External dependencies
 */
import { spawnSync } from 'child_process';
import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	writeFileSync,
} from 'fs';
import { join } from 'path';

// Shapes written to disk. Keep the skill's description of them in sync.
interface PullFile {
	number: number;
	title: string;
	state: string;
	url: string;
	headRefName: string;
	baseRefName: string;
	merged: boolean;
	mergedAt: string | null;
	// Issues GitHub links the PR to.
	linkedIssues: number[];
	// Issues named in the PR body's `Resolves #n` / `Addresses issue:` lines.
	bodyIssues: number[];
	// Issue number in the branch name, e.g. `enhancement/13829-foo`.
	branchIssue: number | null;
	// The issues this PR maps to: `linkedIssues`, unless they disagree with
	// the body and branch, in which case the body and branch win.
	issues: number[];
	fileCount: number;
	files: string[];
	body: string;
}

interface Comment {
	author: string;
	createdAt: string;
	body: string;
}

interface IssueFile {
	number: number;
	title: string;
	state: string;
	url: string;
	labels: string[];
	linkedPulls: {
		number: number;
		merged: boolean;
		baseRefName: string;
		headRefName: string;
	}[];
	commentCount: number;
	// Up to the latest 100 comments, oldest first.
	comments: Comment[];
	body: string;
}

// Shapes returned by GraphQL.
interface Connection< T > {
	totalCount?: number;
	nodes: T[];
}

interface RawPull {
	number: number;
	title: string;
	state: string;
	url: string;
	headRefName: string;
	baseRefName: string;
	merged: boolean;
	mergedAt: string | null;
	body: string;
	closingIssuesReferences: Connection< { number: number } >;
	files: Connection< { path: string } >;
}

interface RawIssue {
	number: number;
	title: string;
	state: string;
	url: string;
	body: string;
	labels: Connection< { name: string } >;
	closedByPullRequestsReferences: Connection<
		IssueFile[ 'linkedPulls' ][ number ]
	>;
	comments: Connection< {
		author: { login: string } | null;
		createdAt: string;
		body: string;
	} >;
}

interface GraphQLResponse {
	data?: {
		repository?: Record< string, RawPull | RawIssue | null > | null;
		rateLimit?: { cost: number };
	};
	errors?: { message: string }[];
}

const BATCH_SIZE = 20;

// Some agent shells force colored output, which would corrupt `gh`'s JSON.
// `CLICOLOR_FORCE` and `GH_FORCE_TTY` both override `NO_COLOR`, so clear them.
const GH_ENV: NodeJS.ProcessEnv = {
	...process.env,
	NO_COLOR: '1',
	CLICOLOR_FORCE: '0',
};
delete GH_ENV.GH_FORCE_TTY;

const ISSUE_REF = String.raw`(?:#|https://github\.com/google/site-kit-wp/issues/)(\d+)`;

function unique( numbers: number[] ): number[] {
	return [ ...new Set( numbers ) ].sort( ( a, b ) => a - b );
}

function isSameIssues( first: number[], second: number[] ): boolean {
	const [ a, b ] = [ unique( first ), unique( second ) ];
	return (
		a.length === b.length &&
		a.every( ( number, index ) => number === b[ index ] )
	);
}

function getBodyIssues( body: string ): number[] {
	const numbers: number[] = [];

	// `Resolves #123`, `Fixes https://github.com/google/site-kit-wp/issues/123`,
	// `Addresses issue #123`.
	const keyword = new RegExp(
		String.raw`\b(?:resolves|fixes|closes|addresses(?:\s+issues?)?:?)\s+${ ISSUE_REF }`,
		'gi'
	);
	for ( const match of body.matchAll( keyword ) ) {
		numbers.push( Number( match[ 1 ] ) );
	}

	// Older template: `Addresses issue:` followed by a list of links.
	const addresses = body.match(
		/Addresses issues?:?[^\n]*\n((?:[ \t]*[-*][^\n]*\n?)+)/i
	);
	if ( addresses ) {
		for ( const match of addresses[ 1 ].matchAll(
			new RegExp( ISSUE_REF, 'g' )
		) ) {
			numbers.push( Number( match[ 1 ] ) );
		}
	}

	return unique( numbers );
}

function getBranchIssue( headRefName: string ): number | null {
	const match = headRefName.match( /(?:^|\/)#?(\d{3,})(?:-|$)/ );
	return match ? Number( match[ 1 ] ) : null;
}

function toPullFile( raw: RawPull ): PullFile {
	const linkedIssues = unique(
		raw.closingIssuesReferences.nodes.map( ( { number } ) => number )
	);
	const bodyIssues = getBodyIssues( raw.body );
	const branchIssue = getBranchIssue( raw.headRefName );
	// The body is more reliable than the branch, which is sometimes reused or
	// named after a different issue, so the branch only counts without one.
	const hints = bodyIssues.length
		? bodyIssues
		: unique( branchIssue ? [ branchIssue ] : [] );
	const agrees =
		! hints.length ||
		linkedIssues.some( ( number ) => hints.includes( number ) );

	return {
		number: raw.number,
		title: raw.title,
		state: raw.state,
		url: raw.url,
		headRefName: raw.headRefName,
		baseRefName: raw.baseRefName,
		merged: raw.merged,
		mergedAt: raw.mergedAt,
		linkedIssues,
		bodyIssues,
		branchIssue,
		issues: linkedIssues.length && agrees ? linkedIssues : hints,
		fileCount: raw.files.totalCount ?? raw.files.nodes.length,
		files: raw.files.nodes.map( ( { path } ) => path ),
		body: raw.body,
	};
}

function toIssueFile( raw: RawIssue ): IssueFile {
	return {
		number: raw.number,
		title: raw.title,
		state: raw.state,
		url: raw.url,
		labels: raw.labels.nodes.map( ( { name } ) => name ),
		linkedPulls: raw.closedByPullRequestsReferences.nodes,
		commentCount: raw.comments.totalCount ?? raw.comments.nodes.length,
		comments: raw.comments.nodes.map( ( { author, createdAt, body } ) => ( {
			author: author?.login ?? 'ghost',
			createdAt,
			body,
		} ) ),
		body: raw.body,
	};
}

function reportPull( pull: PullFile ) {
	if ( pull.fileCount > pull.files.length ) {
		console.log(
			`TRUNCATED: ${ pull.number } changed ${ pull.fileCount } files, listed ${ pull.files.length }`
		);
	}

	const hints = [
		pull.bodyIssues.length && `body: #${ pull.bodyIssues.join( ', #' ) }`,
		pull.branchIssue && `branch: #${ pull.branchIssue }`,
	]
		.filter( Boolean )
		.join( '; ' );

	if ( ! pull.linkedIssues.length ) {
		console.log(
			`UNLINKED: ${ pull.number } (${
				hints || 'no issue in body or branch'
			})`
		);
	} else if ( ! isSameIssues( pull.issues, pull.linkedIssues ) ) {
		console.log(
			`MISMATCH: ${ pull.number } is linked to #${ pull.linkedIssues.join(
				', #'
			) }, but ${ hints }. Using the body and branch.`
		);
	}
}

function reportIssue( issue: IssueFile ) {
	if ( issue.commentCount > issue.comments.length ) {
		console.log(
			`TRUNCATED: ${ issue.number } has ${ issue.commentCount } comments, fetched ${ issue.comments.length }`
		);
	}
}

function formatComments( comments: Comment[] ): string {
	return comments
		.map(
			( { author, createdAt, body } ) =>
				`=== @${ author } ${ createdAt } ===\n${ body }\n`
		)
		.join( '\n' );
}

// The aliasing follows `queryGitHubForIssues()` in the changelog tool
// (dev-web-ecosystem/wp-plugin-cli-tasks), but in batches, and one failed
// item doesn't discard the rest.
const QUERIES = {
	issues: {
		field: 'issue',
		fragment: `fragment itemFields on Issue {
			number title state body url
			labels(first: 20) { nodes { name } }
			closedByPullRequestsReferences(first: 10, includeClosedPrs: true) {
				nodes { number merged baseRefName headRefName }
			}
			comments(last: 100) { totalCount nodes { author { login } createdAt body } }
		}`,
	},
	pulls: {
		field: 'pullRequest',
		fragment: `fragment itemFields on PullRequest {
			number title state body url headRefName baseRefName merged mergedAt
			closingIssuesReferences(first: 10) { nodes { number } }
			files(first: 100) { totalCount nodes { path } }
		}`,
	},
};

type Kind = keyof typeof QUERIES;

function isKind( value: string ): value is Kind {
	return Object.keys( QUERIES ).includes( value );
}

function getIssuesFromPulls( outDir: string ): string[] {
	const pullsDir = join( outDir, 'pulls' );
	if ( ! existsSync( pullsDir ) ) {
		console.error(
			`--from-pulls: ${ pullsDir } doesn't exist. Fetch the PRs first.`
		);
		process.exit( 2 );
	}

	return readdirSync( pullsDir )
		.filter( ( file ) => file.endsWith( '.json' ) )
		.flatMap( ( file ) => {
			const pull: PullFile = JSON.parse(
				readFileSync( join( pullsDir, file ), 'utf8' )
			);
			return pull.issues.map( String );
		} );
}

const USAGE = `Usage:
  node fetch-github.ts pulls <out-dir> <number>...
  node fetch-github.ts issues <out-dir> [--from-pulls] [<number>...]`;

const [ kind, outDir, ...args ] = process.argv.slice( 2 );
const fromPulls = args.includes( '--from-pulls' );
const explicitNumbers = args.filter( ( arg ) => arg !== '--from-pulls' );

if (
	! kind ||
	! isKind( kind ) ||
	! outDir ||
	( fromPulls && kind !== 'issues' ) ||
	explicitNumbers.some( ( number ) => ! /^\d+$/.test( number ) )
) {
	console.error( USAGE );
	process.exit( 2 );
}

const numbers = [
	...new Set( [
		...explicitNumbers,
		...( fromPulls ? getIssuesFromPulls( outDir ) : [] ),
	] ),
].sort( ( a, b ) => Number( a ) - Number( b ) );

if ( ! numbers.length ) {
	console.error(
		fromPulls ? 'No linked issues found in the saved PRs.' : USAGE
	);
	process.exit( 2 );
}

const { field, fragment } = QUERIES[ kind ];
const dir = join( outDir, kind );
mkdirSync( dir, { recursive: true } );

let failed = false;

for ( let index = 0; index < numbers.length; index += BATCH_SIZE ) {
	const batch = numbers.slice( index, index + BATCH_SIZE );
	const aliases = batch
		.map(
			( number ) =>
				`_${ number }: ${ field }(number: ${ number }) { ...itemFields }`
		)
		.join( '\n' );
	const query = `query {
		repository(owner: "google", name: "site-kit-wp") { ${ aliases } }
		rateLimit { cost }
	} ${ fragment }`;

	// `gh` exits with 1 when any alias fails, but stdout still holds the
	// other items, so the exit code alone isn't used.
	const { stdout, stderr, error } = spawnSync(
		'gh',
		[ 'api', 'graphql', '-f', `query=${ query }` ],
		{ encoding: 'utf8', env: GH_ENV, maxBuffer: 64 * 1024 * 1024 }
	);

	// `gh` didn't run, or its output overflowed `maxBuffer`.
	if ( error ) {
		console.log(
			`ERROR: batch ${ batch.join( ' ' ) }: couldn't run gh: ${
				error.message
			}`
		);
		failed = true;
		continue;
	}

	let response: GraphQLResponse;
	try {
		response = JSON.parse( stdout );
	} catch {
		console.log(
			`ERROR: batch ${ batch.join( ' ' ) }: ${
				stderr?.trim() || 'no JSON output'
			}`
		);
		failed = true;
		continue;
	}

	for ( const { message } of response.errors ?? [] ) {
		console.log( `ERROR: ${ message }` );
	}

	for ( const number of batch ) {
		const raw = response.data?.repository?.[ `_${ number }` ];
		if ( ! raw ) {
			console.log( `MISSING: ${ number }` );
			failed = true;
			continue;
		}

		let file: PullFile | IssueFile;
		if ( kind === 'pulls' ) {
			file = toPullFile( raw as RawPull );
			reportPull( file );
		} else {
			file = toIssueFile( raw as RawIssue );
			reportIssue( file );
			writeFileSync(
				join( dir, `${ number }.txt` ),
				formatComments( file.comments )
			);
		}
		writeFileSync(
			join( dir, `${ number }.json` ),
			`${ JSON.stringify( file, null, '\t' ) }\n`
		);
	}

	// `remaining` is left out: it varies between responses, so it misleads.
	console.log(
		`cost: ${ response.data?.rateLimit?.cost } point(s) for ${ batch.length } item(s)`
	);
}

process.exit( failed ? 1 : 0 );
