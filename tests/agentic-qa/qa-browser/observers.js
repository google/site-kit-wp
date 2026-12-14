/**
 * Passive page observers for agentic QA runs.
 *
 * Loaded into every page by Playwright MCP (`--init-script`). It never
 * interacts with the page: it only reports layout shifts and uncaught errors
 * to the console, where the agent reads them with `browser_console_messages`.
 * Every message starts with `[site-kit-qa]` so the agent can tell them apart
 * from the page's own messages.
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
( () => {
	if ( window.__siteKitQaObservers ) {
		return;
	}

	window.__siteKitQaObservers = true;

	// Shifts smaller than this are invisible in practice and only add noise.
	const MIN_SHIFT = 0.005;
	const PREFIX = '[site-kit-qa]';

	function describeNode( node ) {
		if ( ! node || node.nodeType !== 1 ) {
			return '(non-element)';
		}

		let description = node.tagName.toLowerCase();

		if ( node.id ) {
			description += `#${ node.id }`;
		}

		if ( node.classList && node.classList.length ) {
			const classes = Array.from( node.classList )
				.slice( 0, 3 )
				.join( '.' );

			description += `.${ classes }`;
		}

		return description;
	}

	function where() {
		return `${ location.host }${ location.pathname }${ location.search }`;
	}

	try {
		new PerformanceObserver( ( list ) => {
			const entries = list.getEntries();

			for ( const entry of entries ) {
				// Shifts straight after user input are expected (for example,
				// a section expanding after a click), so CLS ignores them too.
				if ( entry.hadRecentInput || entry.value < MIN_SHIFT ) {
					continue;
				}

				const sources = ( entry.sources || [] )
					.map( ( source ) => describeNode( source.node ) )
					.join( ', ' );

				const page = where();
				const value = entry.value.toFixed( 3 );

				// eslint-disable-next-line no-console
				console.warn(
					`${ PREFIX } layout-shift value=${ value } sources=${
						sources || '(unknown)'
					} page=${ page }`
				);
			}
		} ).observe( { type: 'layout-shift', buffered: true } );
	} catch ( error ) {
		// The Layout Instability API is Chromium-only; skip silently elsewhere.
	}

	window.addEventListener( 'error', ( event ) => {
		const page = where();

		// eslint-disable-next-line no-console
		console.error(
			`${ PREFIX } uncaught-error ${ event.message } at ${ event.filename }:${ event.lineno } page=${ page }`
		);
	} );

	window.addEventListener( 'unhandledrejection', ( event ) => {
		const page = where();
		const reason = event.reason;

		// eslint-disable-next-line no-console
		console.error(
			`${ PREFIX } unhandled-rejection ${
				( reason && ( reason.message || reason ) ) || 'unknown'
			} page=${ page }`
		);
	} );
} )();
