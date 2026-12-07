/**
 * Google Apps Script: links mentions of one tab to another in a Google Doc.
 *
 * Pasting Markdown into a Google Doc can't create links between its tabs, so a
 * doc split across tabs mentions the other tabs by name. This turns each
 * mention into a link to that tab, or, where the mention names one of the
 * tab's headings, such as "the Reference tab's Copy section", to that heading.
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
		inTab: 'Phase 1',
		text: 'Reference tab',
		toTab: 'Phase 1 Reference',
		sections: true,
	},
	{ inTab: 'Phase 1 Reference', text: 'design doc', toTab: 'Phase 1' },
];

/** Links every mention LINKS lists. */
function linkTabs() {
	const doc = DocumentApp.getActiveDocument();
	const tabs = getAllTabs( doc.getTabs() );
	const findTab = ( title ) => {
		const tab = tabs.find( ( candidate ) => candidate.getTitle() === title );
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

	const { tabs } = Docs.Documents.get( documentId, { includeTabsContent: true } );
	const tab = findApiTab( tabs, tabId );
	if ( ! tab ) {
		throw new Error( `No tab with ID "${ tabId }" in the Docs API response.` );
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
	return tabs.flatMap( ( tab ) => [ tab, ...getAllTabs( tab.getChildTabs() ) ] );
}
