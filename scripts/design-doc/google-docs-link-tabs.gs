/**
 * Google Apps Script: links mentions of one tab to another in a Google Doc.
 *
 * Pasting Markdown into a Google Doc can't create links between its tabs, so a
 * doc split across tabs mentions the other tabs by name. This turns each
 * mention into a link to that tab, or, where the mention names one of the
 * tab's headings, such as "the Reference tab's Copy section", to that heading.
 *
 * Its fixAnchorLinks function, run on its own, repairs `#anchor` links, which only
 * work in Google Docs when their heading was pasted at the same time, by pointing
 * each at its heading. It's slower, so run it only after pasting part of a tab,
 * such as a revised section.
 *
 * Usage: in the Google Doc, open Extensions > Apps Script and paste this file.
 * Linking to headings needs the Docs API: under Services, add Google Docs API
 * (it keeps the identifier Docs). Set LINKS, save, choose linkTabs in the
 * toolbar and press Run. The first run asks for permission to edit the
 * document. Running it again is safe.
 */

/**
 * The mentions to link. In the tab titled `inTab`, every match of `text`
 * becomes a link to the tab titled `toTab`. With `sections`, a possessive match
 * followed by one of that tab's headings, as in "Reference tab's Copy", links
 * to the heading instead, from the mention to the end of the heading's name.
 */
const LINKS = [
	{
		inTab: 'Design doc',
		text: 'Reference tab',
		toTab: 'Reference',
		sections: true,
	},
	{ inTab: 'Reference', text: 'design doc', toTab: 'Design doc' },
];

/**
 * Anchors whose heading's name doesn't turn into them, by tab title. Other
 * `#anchor` links resolve by turning each heading's name into an anchor, as
 * "Open questions" becomes `open-questions`.
 */
const ANCHOR_HEADINGS = {
	'Design doc': {
		'example-anchor': 'Example heading',
	},
};

/** The tabs whose `#anchor` links to repair, by title. */
const ANCHOR_TABS = [ 'Design doc', 'Reference' ];

/** Links every mention LINKS lists. */
function linkTabs() {
	const doc = DocumentApp.getActiveDocument();
	const tabs = getAllTabs( doc.getTabs() );
	const findTab = ( title ) => {
		const tab = tabs.find(
			( candidate ) => candidate.getTitle() === title
		);
		if ( ! tab ) {
			throw new Error( `No tab titled "${ title }".` );
		}
		return tab;
	};
	const tabURL = ( tab ) =>
		`https://docs.google.com/document/d/${ doc.getId() }/edit?tab=${ tab.getId() }`;

	LINKS.forEach( ( { inTab, text, toTab, sections } ) => {
		const body = findTab( inTab ).asDocumentTab().getBody();
		const target = findTab( toTab );
		let sectionCount = 0;

		if ( sections ) {
			// Longest first, so "Site goals breakdown" wins over "Site goals".
			const headings = getHeadings( doc.getId(), target.getId() ).sort(
				( a, b ) => b.text.length - a.text.length
			);

			headings.forEach( ( heading ) => {
				// `findText()` doesn't support groups, so this matches the possessive only.
				const pattern = `${ escapeRegExp( text ) }['’]s ${ escapeRegExp(
					heading.text
				) }`;
				sectionCount += linkMatches(
					body,
					pattern,
					`${ tabURL( target ) }#heading=${ heading.id }`,
					true
				);
			} );
		}

		const tabCount = linkMatches(
			body,
			escapeRegExp( text ),
			tabURL( target )
		);

		Logger.log(
			`${ inTab }: linked ${ sectionCount } mentions to ${ toTab }'s headings, and ${ tabCount } to the tab.`
		);
	} );
}

/**
 * Repairs `#anchor` links in the tabs ANCHOR_TABS lists. A Markdown link to a heading's anchor
 * only works in Google Docs when the heading is pasted at the same time, so a
 * line pasted on its own keeps a bare `#anchor` that goes nowhere. This points
 * each one at the heading in the same tab.
 */
function fixAnchorLinks() {
	const doc = DocumentApp.getActiveDocument();

	getAllTabs( doc.getTabs() ).forEach( ( tab ) => {
		if ( ! ANCHOR_TABS.includes( tab.getTitle() ) ) {
			return;
		}

		const headings = getHeadings( doc.getId(), tab.getId() );
		const named = ANCHOR_HEADINGS[ tab.getTitle() ] || {};
		const baseURL = `https://docs.google.com/document/d/${ doc.getId() }/edit?tab=${ tab.getId() }`;
		const unresolved = new Set();
		let count = 0;

		const findHeading = ( anchor ) =>
			matchHeading( anchor, headings, named[ anchor ] );

		forEachText( tab.asDocumentTab().getBody(), ( text ) => {
			const length = text.getText().length;
			const starts = text.getTextAttributeIndices();

			starts.forEach( ( start, i ) => {
				const url = text.getLinkUrl( start );
				const match =
					url &&
					url.match( /^(?:[^#]*docs\.google\.com[^#]*)?#([\w-]+)$/ );
				if ( ! match || match[ 1 ].startsWith( 'heading=' ) ) {
					return;
				}

				const heading = findHeading( match[ 1 ] );
				if ( ! heading ) {
					unresolved.add( match[ 1 ] );
					return;
				}

				const end =
					( i + 1 < starts.length ? starts[ i + 1 ] : length ) - 1;
				text.setLinkUrl(
					start,
					end,
					`${ baseURL }#heading=${ heading.id }`
				);
				count++;
			} );
		} );

		Logger.log( `${ tab.getTitle() }: repaired ${ count } anchor links.` );
		if ( unresolved.size ) {
			Logger.log(
				`${ tab.getTitle() }: no heading for ${ [ ...unresolved ].join(
					', '
				) }. Add them to ANCHOR_HEADINGS.`
			);
		}
	} );
}

/**
 * Finds the heading an anchor points to, or returns null: the heading named in
 * ANCHOR_HEADINGS if there is one, and otherwise the heading whose name turns
 * into the anchor, as "Open questions" becomes `open-questions`.
 */
function matchHeading( anchor, headings, name ) {
	if ( name ) {
		return headings.find( ( heading ) => heading.text === name ) || null;
	}
	return (
		headings.find( ( heading ) => toAnchor( heading.text ) === anchor ) ||
		null
	);
}

/** Calls a function for every text element inside an element. */
function forEachText( element, callback ) {
	if ( element.getType() === DocumentApp.ElementType.TEXT ) {
		callback( element.asText() );
		return;
	}
	if ( typeof element.getNumChildren !== 'function' ) {
		return;
	}
	for ( let i = 0; i < element.getNumChildren(); i++ ) {
		forEachText( element.getChild( i ), callback );
	}
}

/** Turns a heading's name into an anchor, as "Step 2: Set-up" becomes `step-2-set-up`. */
function toAnchor( text ) {
	return text
		.toLowerCase()
		.replace( /[^a-z0-9 -]/g, '' )
		.trim()
		.replace( /\s+/g, '-' );
}

/**
 * Links every match of a pattern, and returns how many links it added or
 * changed. A match already linked to the URL is left alone. Without `overwrite`,
 * so is a match linked anywhere else.
 */
function linkMatches( body, pattern, url, overwrite = false ) {
	let count = 0;
	let range = body.findText( pattern );

	while ( range ) {
		const element = range.getElement().asText();
		const start = range.getStartOffset();

		const existing = element.getLinkUrl( start );

		if ( existing !== url && ( overwrite || ! existing ) ) {
			element.setLinkUrl( start, range.getEndOffsetInclusive(), url );
			count++;
		}

		range = body.findText( pattern, range );
	}

	return count;
}

/** Returns a tab's headings, as their text and heading ID, from the Docs API. */
function getHeadings( documentId, tabId ) {
	if ( typeof Docs === 'undefined' ) {
		throw new Error(
			'Linking to headings needs the Google Docs API: click + next to Services, add Google Docs API, and run again.'
		);
	}

	const { tabs } = Docs.Documents.get( documentId, {
		includeTabsContent: true,
	} );
	const tab = findApiTab( tabs, tabId );
	if ( ! tab ) {
		throw new Error(
			`No tab with ID "${ tabId }" in the Docs API response.`
		);
	}
	const headings = [];

	( tab.documentTab.body.content || [] ).forEach( ( { paragraph } ) => {
		const id = paragraph?.paragraphStyle?.headingId;
		if ( ! id ) {
			return;
		}

		const text = ( paragraph.elements || [] )
			.map( ( element ) => element.textRun?.content || '' )
			.join( '' )
			.trim();

		if ( text ) {
			headings.push( { text, id } );
		}
	} );

	return headings;
}

/** Finds a tab, or one of its child tabs, in the Docs API's tab list, or returns null. */
function findApiTab( tabs, tabId ) {
	for ( const tab of tabs || [] ) {
		if ( tab.tabProperties.tabId === tabId ) {
			return tab;
		}
		const child = findApiTab( tab.childTabs, tabId );
		if ( child ) {
			return child;
		}
	}
	return null;
}

/** Escapes a string for use in a regular expression. */
function escapeRegExp( string ) {
	return string.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );
}

/** Returns the tabs and all their child tabs, in order. */
function getAllTabs( tabs ) {
	return tabs.flatMap( ( tab ) => [
		tab,
		...getAllTabs( tab.getChildTabs() ),
	] );
}
