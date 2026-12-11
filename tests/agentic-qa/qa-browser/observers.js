/**
 * Passive page observers for agentic QA runs.
 *
 * Loaded into every page by Playwright MCP (`--init-script`). It never
 * interacts with the page: it only reports layout shifts and uncaught errors
 * to the console, where the agent reads them with `browser_console_messages`.
 * Every message starts with `[site-kit-qa]` so the agent can tell them apart
 * from the page's own messages.
 */
( () => {
	if ( window.__siteKitQaObservers ) {
		return;
	}
	window.__siteKitQaObservers = true;

	const PREFIX = '[site-kit-qa]';
	// Shifts smaller than this are invisible in practice and only add noise.
	const MIN_SHIFT = 0.005;

	function describeNode( node ) {
		if ( ! node || node.nodeType !== 1 ) {
			return '(non-element)';
		}
		let description = node.tagName.toLowerCase();
		if ( node.id ) {
			description += `#${ node.id }`;
		}
		if ( node.classList && node.classList.length ) {
			description += `.${ Array.from( node.classList )
				.slice( 0, 3 )
				.join( '.' ) }`;
		}
		return description;
	}

	function where() {
		return `${ location.host }${ location.pathname }${ location.search }`;
	}

	try {
		new PerformanceObserver( ( list ) => {
			for ( const entry of list.getEntries() ) {
				// Shifts straight after user input are expected (for example,
				// a section expanding after a click), so CLS ignores them too.
				if ( entry.hadRecentInput || entry.value < MIN_SHIFT ) {
					continue;
				}
				const sources = ( entry.sources || [] )
					.map( ( source ) => describeNode( source.node ) )
					.join( ', ' );
				// eslint-disable-next-line no-console
				console.warn(
					`${ PREFIX } layout-shift value=${ entry.value.toFixed(
						3
					) } sources=${ sources || '(unknown)' } page=${ where() }`
				);
			}
		} ).observe( { type: 'layout-shift', buffered: true } );
	} catch ( error ) {
		// The Layout Instability API is Chromium-only; skip silently elsewhere.
	}

	window.addEventListener( 'error', ( event ) => {
		// eslint-disable-next-line no-console
		console.error(
			`${ PREFIX } uncaught-error ${ event.message } at ${
				event.filename
			}:${ event.lineno } page=${ where() }`
		);
	} );

	window.addEventListener( 'unhandledrejection', ( event ) => {
		const reason = event.reason;
		// eslint-disable-next-line no-console
		console.error(
			`${ PREFIX } unhandled-rejection ${
				( reason && ( reason.message || reason ) ) || 'unknown'
			} page=${ where() }`
		);
	} );
} )();
