/**
 * The sites the QA Chrome may reach. Everything else fails to load, so a page
 * cannot send data elsewhere and the agent cannot wander off.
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
 * Domains the QA Chrome may reach, with all their subdomains.
 */
export const ALLOWED_DOMAINS = [
	// The test sites, and InstaWP's one-time login links.
	'instawp.xyz',
	'instawp.io',
	'instawp.com',
	// Google sign-in, and the Google services Site Kit connects to. Google's
	// country sites, such as google.co.uk, are allowed too (see below).
	'google.com',
	'gstatic.com',
	'googleapis.com',
	'googleusercontent.com',
	'ggpht.com',
	'withgoogle.com',
	'googletagmanager.com',
	'google-analytics.com',
	'googlesyndication.com',
	'googleadservices.com',
	'doubleclick.net',
	'recaptcha.net',
	'youtube.com',
	// WordPress admin assets.
	'wordpress.org',
	'w.org',
	'wp.com',
	'gravatar.com',
];

/**
 * Returns the extra hosts allowed by SITE_KIT_QA_ALLOWED_HOSTS: domains,
 * separated by commas or spaces, each allowed with its subdomains.
 *
 * @since n.e.x.t
 *
 * @return {Array<string>} The extra domains.
 */
function extraDomains() {
	return ( process.env.SITE_KIT_QA_ALLOWED_HOSTS || '' )
		.split( /[\s,]+/ )
		.map( ( domain ) =>
			domain
				.trim()
				.toLowerCase()
				.replace( /^\*?\./, '' )
		)
		.filter( ( domain ) => /^[a-z0-9.-]+$/.test( domain ) );
}

/**
 * Returns the proxy auto-config script that lets the allowed domains through
 * and sends everything else to a proxy that does not exist, so it fails.
 * Chrome never sends its own computer's addresses (localhost) to it.
 *
 * @since n.e.x.t
 *
 * @return {string} The script.
 */
export function proxyScript() {
	const extra = extraDomains();
	const domains = JSON.stringify( [ ...ALLOWED_DOMAINS, ...extra ] );

	return `function FindProxyForURL(url, host) {
	var domains = ${ domains };
	host = host.toLowerCase();
	for (var i = 0; i < domains.length; i++) {
		if (host === domains[i] || dnsDomainIs(host, '.' + domains[i])) {
			return 'DIRECT';
		}
	}
	if (/(^|\\.)google\\.(com?\\.)?[a-z]{2,3}$/.test(host)) {
		return 'DIRECT';
	}
	return 'PROXY 127.0.0.1:9';
}`;
}

/**
 * Returns the Chrome flags that limit it to the allowed domains: the proxy
 * script, and no WebRTC traffic outside the proxy.
 *
 * @since n.e.x.t
 *
 * @return {Array<string>} The flags.
 */
export function allowlistFlags() {
	const script = proxyScript();
	const encoded = Buffer.from( script ).toString( 'base64' );

	return [
		`--proxy-pac-url=data:application/x-ns-proxy-autoconfig;base64,${ encoded }`,
		'--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
	];
}
