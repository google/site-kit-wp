/**
 * Google Apps Script: formats the tables pasted into a Google Doc from Markdown.
 *
 * Tables pasted from Markdown come out centered, with narrow columns and cramped
 * cells. This sizes each table's columns to fit their text, up to the text width
 * (or MAX_TABLE_WIDTH), and adds padding to every cell. Apps Script can't set a
 * table's alignment, so set that by hand in each table's Table options.
 *
 * Usage: in the Google Doc, open Extensions > Apps Script, paste this file, set
 * TAB_TITLES, save, choose formatTables in the toolbar and press Run. The first
 * run asks for permission to edit the document.
 */

/** The tabs to format, by title. Leave empty to format every tab. */
const TAB_TITLES = [ 'Phase 1', 'Phase 1 Reference' ];

/**
 * The widest a table can be, in points. Leave it null to use the page's text width.
 *
 * A pageless document still has a page size, which Apps Script reports, but its
 * text fills the window instead. Set a width here for a pageless document, such
 * as 720 for a wide window. A table wider than the window scrolls sideways.
 */
const MAX_TABLE_WIDTH = null;

/** Cell padding, in points. */
const PADDING_HORIZONTAL = 6;
const PADDING_VERTICAL = 4;

/**
 * The average width of a character, in points, used to estimate how wide each
 * column's text is. About half the font size suits 11 pt body text.
 */
const CHARACTER_WIDTH = 6;

/** Formats every table in the chosen tabs. */
function formatTables() {
	const doc = DocumentApp.getActiveDocument();
	let count = 0;

	getAllTabs( doc.getTabs() ).forEach( ( tab ) => {
		if ( TAB_TITLES.length && ! TAB_TITLES.includes( tab.getTitle() ) ) {
			return;
		}

		const body = tab.asDocumentTab().getBody();
		const maxWidth =
			MAX_TABLE_WIDTH ||
			body.getPageWidth() - body.getMarginLeft() - body.getMarginRight();

		body.getTables().forEach( ( table ) => {
			formatTable( table, maxWidth );
			count++;
		} );
	} );

	Logger.log( `Formatted ${ count } tables.` );
}

/** Returns the tabs and all their child tabs, in order. */
function getAllTabs( tabs ) {
	return tabs.flatMap( ( tab ) => [
		tab,
		...getAllTabs( tab.getChildTabs() ),
	] );
}

/**
 * Pads a table's cells, and sizes its columns to fit their text, up to the
 * maximum width. A table with smart chips keeps its column widths.
 *
 * Each column has a minimum width, its longest word, and a preferred width, its
 * longest cell on one line. If every column fits at its preferred width, the
 * table is only as wide as that. Otherwise each column gets its minimum, and
 * the rest of the maximum width is shared out by how much more each would like.
 */
function formatTable( table, maxWidth ) {
	padCells( table );

	// Smart chips, such as people, dates and dropdowns, have no text to measure,
	// so a table with any keeps its column widths.
	if ( hasChips( table ) ) {
		return;
	}

	const numRows = table.getNumRows();
	const numColumns = table.getRow( 0 ).getNumCells();
	const padding = 2 * PADDING_HORIZONTAL;

	const minWidths = new Array( numColumns ).fill( 0 );
	const preferredWidths = new Array( numColumns ).fill( 0 );

	for ( let r = 0; r < numRows; r++ ) {
		const row = table.getRow( r );
		for ( let c = 0; c < Math.min( numColumns, row.getNumCells() ); c++ ) {
			row.getCell( c )
				.getText()
				.split( '\n' )
				.forEach( ( line ) => {
					const longestWord = Math.max(
						0,
						...line.split( /\s+/ ).map( ( word ) => word.length )
					);
					minWidths[ c ] = Math.max(
						minWidths[ c ],
						longestWord * CHARACTER_WIDTH + padding
					);
					preferredWidths[ c ] = Math.max(
						preferredWidths[ c ],
						line.length * CHARACTER_WIDTH + padding
					);
				} );
		}
	}

	const sum = ( values ) =>
		values.reduce( ( total, value ) => total + value, 0 );
	let widths;

	if ( sum( preferredWidths ) <= maxWidth ) {
		widths = preferredWidths;
	} else {
		const spare = Math.max( 0, maxWidth - sum( minWidths ) );
		const wants = preferredWidths.map(
			( width, c ) => width - minWidths[ c ]
		);
		const totalWant = sum( wants ) || 1;
		widths = minWidths.map(
			( width, c ) => width + ( spare * wants[ c ] ) / totalWant
		);
	}

	widths.forEach( ( width, c ) => {
		table.setColumnWidth( c, Math.floor( width ) );
	} );
}

/** Pads every cell of a table. */
function padCells( table ) {
	for ( let r = 0; r < table.getNumRows(); r++ ) {
		const row = table.getRow( r );
		for ( let c = 0; c < row.getNumCells(); c++ ) {
			row.getCell( c )
				.setPaddingLeft( PADDING_HORIZONTAL )
				.setPaddingRight( PADDING_HORIZONTAL )
				.setPaddingTop( PADDING_VERTICAL )
				.setPaddingBottom( PADDING_VERTICAL );
		}
	}
}

/** The element types that hold measurable text, or contain elements that might. */
const TEXT_TYPES = [
	DocumentApp.ElementType.TABLE,
	DocumentApp.ElementType.TABLE_ROW,
	DocumentApp.ElementType.TABLE_CELL,
	DocumentApp.ElementType.PARAGRAPH,
	DocumentApp.ElementType.LIST_ITEM,
	DocumentApp.ElementType.TEXT,
];

/** Whether an element, or anything inside it, is something other than text, such as a smart chip. */
function hasChips( element ) {
	if ( ! TEXT_TYPES.includes( element.getType() ) ) {
		return true;
	}
	if ( typeof element.getNumChildren !== 'function' ) {
		return false;
	}
	for ( let i = 0; i < element.getNumChildren(); i++ ) {
		if ( hasChips( element.getChild( i ) ) ) {
			return true;
		}
	}
	return false;
}
