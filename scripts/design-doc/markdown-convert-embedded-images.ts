#!/usr/bin/env node
/* eslint-disable no-console */

/**
 * Converts between Markdown images linked as files and images embedded as
 * base64 data URIs.
 *
 * Usage: `node markdown-convert-embedded-images.ts <extract|embed> <input.md>`.
 */

/**
 * External dependencies
 */
import fs from 'fs';
import path from 'path';

interface ImageEntry {
	label: string;
	dataURI: string | null;
}

const MIME_TYPES: Record< string, string > = {
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	gif: 'image/gif',
	png: 'image/png',
	svg: 'image/svg+xml',
	webp: 'image/webp',
};

/**
 * Returns the file extension for an image's MIME subtype: the first extension
 * MIME_TYPES lists for it, so `jpeg` gets `jpg` and `svg+xml` gets `svg`.
 *
 * @since n.e.x.t
 *
 * @param  subtype MIME subtype, as in `image/<subtype>`.
 * @return {string} The file extension, without a dot.
 */
function extensionFor( subtype: string ): string {
	const mime = `image/${ subtype.toLowerCase() }`;
	const ext = Object.keys( MIME_TYPES ).find(
		( key ) => MIME_TYPES[ key ] === mime
	);
	return ext || subtype.toLowerCase().replace( /[^a-z0-9]/g, '' );
}

function ensureDir( dirPath: string ): void {
	fs.mkdirSync( dirPath, { recursive: true } );
}

/**
 * Checks whether an image path refers to a local file. Data URIs are already embedded,
 * and remote URLs (any `scheme:`) are left as links.
 *
 * @since n.e.x.t
 *
 * @param  imgPath Image path or URL from the Markdown.
 * @return {boolean} True if the path is a local file.
 */
function isLocal( imgPath: string ): boolean {
	return ! /^[a-z][a-z0-9+.-]*:/i.test( imgPath );
}

function errorMessage( err: unknown ): string {
	return err instanceof Error ? err.message : String( err );
}

/**
 * Extracts embedded base64 images to image files.
 *
 * Input:  ![alt text][label]  (body)
 * [label]: <data:image/TYPE;base64,DATA>  (definitions)
 * Output: ![alt text](<inputBase>/label.png)  +  <inputBase>/ folder containing
 * the image files (named after the input file to avoid collisions when
 * extracting multiple files into the same directory). Each file is named after
 * its label, with any character other than a letter, digit, `-` or `_`
 * replaced, so a label can't write outside that folder.
 *
 * @since n.e.x.t
 *
 * @param  inputPath Path of the Markdown file to extract images from.
 * @return {void}
 */
function extractImages( inputPath: string ): void {
	const inputDir = path.dirname( inputPath );
	const inputBase = path.basename( inputPath, '.md' );
	const imagesDir = path.join( inputDir, inputBase );
	const outputPath = path.join( inputDir, `${ inputBase }-extracted.md` );

	const src = fs.readFileSync( inputPath, 'utf8' );

	// Matches: [label]: <data:image/TYPE;base64,DATA>
	// The angle brackets are the standard markdown URL-wrapping syntax.
	const DEF_RE = /^\[([^\]]+)\]:\s*<data:image\/([^;>]+);base64,([^>]+)>/gm;

	// Matches reference-style image usage in the body: ![alt text][label]
	const REF_USAGE_RE = /!\[([^\]]*)\]\[([^\]]+)\]/g;

	let count = 0;
	const errors: string[] = [];
	const labelToPath = new Map< string, string >();
	const definitionsToRemove: string[] = [];
	const usedStems = new Set< string >();

	for ( const match of src.matchAll( DEF_RE ) ) {
		const [ fullMatch, label, subtype, b64 ] = match;
		const stem = label.replace( /[^\w-]/g, '-' );
		let unique = stem;
		let index = 2;
		while ( usedStems.has( unique ) ) {
			unique = `${ stem }-${ index++ }`;
		}
		usedStems.add( unique );
		const filename = `${ unique }.${ extensionFor( subtype ) }`;
		const outPath = path.join( imagesDir, filename );
		const relativePath = `${ inputBase }/${ filename }`;

		try {
			const buffer = Buffer.from( b64.replace( /\s/g, '' ), 'base64' );
			ensureDir( imagesDir );
			fs.writeFileSync( outPath, buffer );
			// Only once the file is saved, so a failed write keeps the image embedded.
			labelToPath.set( label, relativePath );
			definitionsToRemove.push( fullMatch );
			console.log( `  [${ label }] → ${ relativePath }` );
			count++;
		} catch ( err ) {
			errors.push( errorMessage( err ) );
			console.error(
				`  Error writing ${ filename }: ${ errorMessage( err ) }`
			);
		}
	}

	if ( count === 0 && errors.length === 0 ) {
		console.error(
			'No embedded base64 images found. Expected format: [label]: <data:image/TYPE;base64,...>'
		);
		process.exit( 1 );
	}

	let output = src;

	for ( const definition of definitionsToRemove ) {
		output = output.replace( definition, '' );
	}

	output = output.replace(
		REF_USAGE_RE,
		( fullMatch: string, alt: string, label: string ) => {
			const imgPath = labelToPath.get( label );
			return imgPath ? `![${ alt }](${ imgPath })` : fullMatch;
		}
	);

	output = output.replace( /\n{3,}/g, '\n\n' ).trimEnd() + '\n';

	fs.writeFileSync( outputPath, output, 'utf8' );
	console.log(
		`\nDone. ${ count }/${ count + errors.length } images extracted.`
	);
	console.log( `Output: ${ outputPath }` );

	if ( errors.length > 0 ) {
		process.exit( 1 );
	}
}

/**
 * Embeds external image files as base64 data URIs using reference-style links.
 *
 * Input:  ![alt text](path/to/image.png). Remote images (http: etc.) are left
 * as links.
 * Output: ![alt text][label] in the body, plus
 * [label]: <data:image/png;base64,BASE64DATA> appended at the end of the file.
 *
 * @since n.e.x.t
 *
 * @param  inputPath Path of the Markdown file to embed images in.
 * @return {void}
 */
function embedImages( inputPath: string ): void {
	const inputDir = path.dirname( inputPath );
	const src = fs.readFileSync( inputPath, 'utf8' );

	// Matches inline image references, with an optional title: ![alt](path "title").
	const REF_RE = /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;

	// Build a cache of unique file paths to { label, dataURI }, assigning each
	// a unique label derived from the image filename stem.
	const imageCache = new Map< string, ImageEntry >();
	const usedLabels = new Set< string >();

	for ( const match of src.matchAll( REF_RE ) ) {
		const imgPath = match[ 2 ];
		if ( ! isLocal( imgPath ) || imageCache.has( imgPath ) ) {
			continue;
		}
		const label = path.basename( imgPath, path.extname( imgPath ) );
		let unique = label;
		let index = 2;
		while ( usedLabels.has( unique ) ) {
			unique = `${ label }-${ index++ }`;
		}
		usedLabels.add( unique );
		imageCache.set( imgPath, { label: unique, dataURI: null } );
	}

	let count = 0;
	const errors: string[] = [];
	const definitions: string[] = [];

	for ( const [ imgPath, entry ] of imageCache ) {
		const absPath = path.resolve( inputDir, imgPath );
		try {
			const buffer = fs.readFileSync( absPath );
			const ext = path.extname( imgPath ).slice( 1 ).toLowerCase();
			const mime = MIME_TYPES[ ext ] || 'image/png';
			entry.dataURI = `data:${ mime };base64,${ buffer.toString(
				'base64'
			) }`;
			definitions.push( `[${ entry.label }]: <${ entry.dataURI }>` );
			console.log( `  ${ imgPath } (${ buffer.length } bytes)` );
			count++;
		} catch ( err ) {
			errors.push( errorMessage( err ) );
			console.error(
				`  Error reading ${ imgPath }: ${ errorMessage( err ) }`
			);
		}
	}

	// A doc with no images is normal: there's nothing to embed, so write no file.
	if ( count === 0 && errors.length === 0 ) {
		console.log( 'No local images to embed, so no file was written.' );
		return;
	}

	const inputBase = path.basename( inputPath, '.md' );
	const outputPath = path.join( inputDir, `${ inputBase }-embedded.md` );

	// Replace inline references with reference-style links.
	let output = src.replace(
		REF_RE,
		( fullMatch: string, alt: string, imgPath: string ) => {
			if ( ! isLocal( imgPath ) ) {
				return fullMatch;
			}
			const entry = imageCache.get( imgPath );
			return entry && entry.dataURI
				? `![${ alt }][${ entry.label }]`
				: fullMatch;
		}
	);

	// Append all image definitions at the end of the file.
	if ( definitions.length > 0 ) {
		output = output.trimEnd() + '\n\n' + definitions.join( '\n' ) + '\n';
	}

	fs.writeFileSync( outputPath, output, 'utf8' );
	console.log(
		`\nDone. ${ count }/${ count + errors.length } images embedded.`
	);
	console.log( `Output: ${ outputPath }` );

	if ( errors.length > 0 ) {
		process.exit( 1 );
	}
}

function main(): void {
	const args = process.argv.slice( 2 );
	if ( args.length < 2 ) {
		console.error(
			'Usage: node markdown-convert-embedded-images.ts <extract|embed> <input.md>'
		);
		process.exit( 1 );
	}

	const [ command, inputArg ] = args;
	const inputPath = path.resolve( inputArg );

	if ( ! fs.existsSync( inputPath ) ) {
		console.error( `File not found: ${ inputPath }` );
		process.exit( 1 );
	}

	if ( command === 'extract' ) {
		extractImages( inputPath );
	} else if ( command === 'embed' ) {
		embedImages( inputPath );
	} else {
		console.error(
			`Unknown command: ${ command }. Use 'extract' or 'embed'.`
		);
		process.exit( 1 );
	}
}

main();
