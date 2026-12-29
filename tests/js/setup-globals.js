/**
 * External dependencies
 */
import intl from 'intl';
import intlLocalesSupported from 'intl-locales-supported';

/**
 * WordPress dependencies
 */
import React from '@wordpress/element';

if ( global.Intl ) {
	// Check for locales other than American English.
	if ( ! intlLocalesSupported( [ 'en-US', 'de-DE' ] ) ) {
		global.Intl.NumberFormat = intl.NumberFormat;
		global.Intl.DateTimeFormat = intl.DateTimeFormat;
	}
} else {
	throw new Error(
		'Your version of node is very old and does not support `Intl`. Please use at least node 10.'
	);
}

// The rest of our code relies on a global, external React being available.
global.React = React;

global._googlesitekitLegacyData = {
	admin: {
		connectURL:
			'http://example.com/wp-admin/index.php?action=googlesitekit_connect&nonce=abc123',
	},
	setup: {},
};

global._googlesitekitUserData = {
	user: {},
	connectURL:
		'http://example.com/wp-admin/index.php?action=googlesitekit_connect&nonce=abc123',
	disconnectURL:
		'http://example.com/wp-admin/index.php?action=googlesitekit_disconnect&nonce=abc123',
};

global._googlesitekitBaseData = {
	storagePrefix: 'abc123',
};
global._googlesitekitEntityData = {};

global.GOOGLESITEKIT_VERSION = '1.23.0';

// eslint-disable-next-line no-undef
global.gtag = function ( type, name, sendto, category, label, value ) {
	return {
		type,
		name,
		sendto,
		category,
		label,
		value,
	};
};

global._googlesitekitBaseData = global._googlesitekitBaseData || {};
global._googlesitekitAPIFetchData = global._googlesitekitAPIFetchData || {};

global._googlesitekitAPIFetchData.rootURL = 'http://sitekit.test/';
global._googlesitekitAPIFetchData.nonceMiddleware = '6af976d56d';
global._googlesitekitAPIFetchData.nonceEndpoint =
	'http://sitekit.test/wp-admin/admin-ajax.php?action=rest-nonce';

// Instantiate global to which we'll assign to the value imported from fetch-mock-jest during Jest's setupFilesAfterEnv execution.
global.fetchMock = undefined;

if ( global.document ) {
	// Provide a stub for createRange (needed for rendering Joyride components)
	global.document.createRange = () => ( {
		setStart: () => {},
		setEnd: () => {},
		commonAncestorContainer: {
			nodeName: 'BODY',
			ownerDocument: document,
		},
	} );
}

// Provide stubs for scrollTo and scrollBy, as they're not implemented by JSDOM. See https://github.com/jsdom/jsdom/pull/2626.
global.scrollTo = () => {};
global.scrollBy = () => {};

// Provide a stub for ResizeObserver, as it's not implemented by JSDOM.
global.ResizeObserver = class ResizeObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
};

// JSDOM has no layout, so `offsetParent` is always `null`. `@material/react-dialog`
// bundles its own copy of focus-trap and tabbable, which the `tabbable` mock in
// `jest.config.js` can't reach, and that copy treats an element with a `null`
// `offsetParent` as hidden. An open dialog then has no focusable element, so the
// dialog's delayed `trapFocus()` call throws whenever a test keeps it open for
// longer than its opening animation, which happens on slow CI runners.
Object.defineProperty( global.HTMLElement.prototype, 'offsetParent', {
	configurable: true,
	get() {
		return this.isConnected ? this.parentElement : null;
	},
} );

// Provide the desktop viewport as default because SK is not mobile-first app. Global dimensions are used in the useWindowSize hook.
global.innerWidth = 1024;
global.innerHeight = 768;
