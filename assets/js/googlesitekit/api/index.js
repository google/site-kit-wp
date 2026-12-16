/**
 * API request functions for interacting with WordPress's REST API.
 *
 * Site Kit by Google, Copyright 2021 Google LLC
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
 * External dependencies
 */
import invariant from 'invariant';

/**
 * WordPress dependencies
 */
import apiFetch from '@wordpress/api-fetch';
import { __ } from '@wordpress/i18n';
import { addQueryArgs } from '@wordpress/url';

/**
 * Internal dependencies
 */
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { HOUR_IN_SECONDS, stringifyObject } from '@/js/util';
import { trackAPIError } from '@/js/util/api';
import { isAuthError, isPermissionScopeError } from '@/js/util/errors';
import {
	STORAGE_KEY_PREFIX_ROOT,
	deleteItem,
	getItem,
	getKeys,
	setItem,
} from './cache';

// Caching is enabled by default.
let cachingEnabled = true;

const KEY_SEPARATOR = '::';

/**
 * Creates a cache key for a set of type/identifier/datapoint values.
 *
 * @since 1.5.0
 * @private
 *
 * @param {string} type        The data to access. One of 'core' or 'modules'.
 * @param {string} identifier  The data identifier, eg. a module slug like `search-console`.
 * @param {string} datapoint   The endpoint to request data from.
 * @param {Object} queryParams Query params to send with the request.
 * @return {string} The cache key to use for this set of values.
 */
export function createCacheKey(
	type,
	identifier,
	datapoint,
	queryParams = {}
) {
	const keySections = [ type, identifier, datapoint ].filter(
		( keySection ) => {
			return !! keySection && keySection.length;
		}
	);

	if (
		keySections.length === 3 &&
		!! queryParams &&
		queryParams.constructor === Object &&
		Object.keys( queryParams ).length
	) {
		keySections.push( stringifyObject( queryParams ) );
	}

	return keySections.join( KEY_SEPARATOR );
}

/**
 * Dispatches an error to the store, whether it's a permission or auth error.
 *
 * @since 1.25.0
 *
 * @param {Object} error Error object to dispatch.
 */
export function dispatchAPIError( error ) {
	// Check to see if this error was a `ERROR_CODE_MISSING_REQUIRED_SCOPE` error;
	// if so and there is a data store available to dispatch on, dispatch a
	// `setPermissionScopeError()` action.
	// Kind of a hack, but scales to all components.
	const dispatch = global.googlesitekit?.data?.dispatch?.( CORE_USER );
	if ( dispatch ) {
		if ( isPermissionScopeError( error ) ) {
			dispatch.setPermissionScopeError( error );
		} else if ( isAuthError( error ) ) {
			dispatch.setAuthError( error );
		}
	}
}

/**
 * Makes a request to a WP REST API Site Kit endpoint.
 *
 * @since 1.5.0
 * @since 1.187.0 Normalizes falsy errors returned by the API fetch implementation.
 * @since 1.194.0 Added the `shared` option.
 * @since n.e.x.t Logs the status and the details read from a response that isn't valid JSON.
 * @private
 *
 * @param {string}  type                The data to access. One of 'core' or 'modules'.
 * @param {string}  identifier          The data identifier, eg. a module slug like `search-console`.
 * @param {string}  datapoint           The endpoint to request data from.
 * @param {Object}  options             Optional. Options to pass to the request.
 * @param {number}  options.cacheTTL    The oldest cache data to use, in seconds.
 * @param {Object}  options.bodyParams  Request body data to send. Used for `POST`/`PUT` request variables.
 * @param {number}  options.method      HTTP method to use for this request.
 * @param {Object}  options.queryParams Query params to send with the request.
 * @param {boolean} options.useCache    Enable or disable caching for this request only. Caching is only used for `GET` requests.
 * @param {boolean} options.shared      Whether every tab of the login session shares the cached response, rather than only the current tab. Default is `false`.
 * @param {Object}  options.signal      Abort the fetch request.
 * @return {Promise} Response of HTTP request.
 */
export async function siteKitRequest(
	type,
	identifier,
	datapoint,
	{
		bodyParams,
		cacheTTL = HOUR_IN_SECONDS,
		method = 'GET',
		queryParams,
		useCache = undefined,
		shared = false,
		signal,
	} = {}
) {
	invariant( type, '`type` argument for requests is required.' );
	invariant( identifier, '`identifier` argument for requests is required.' );
	invariant( datapoint, '`datapoint` argument for requests is required.' );

	// Don't check for a `false`-y `useCache` value to ensure we don't fallback
	// to the `usingCache()` behavior when caching is manually disabled on a
	// per-request basis.
	const useCacheForRequest =
		method === 'GET' &&
		( useCache !== undefined ? useCache : usingCache() );
	const cacheKey = createCacheKey( type, identifier, datapoint, queryParams );

	if ( useCacheForRequest ) {
		const { cacheHit, value, isError } = await getItem( cacheKey, {
			shared,
		} );

		if ( isError ) {
			dispatchAPIError( value );
			throw value;
		}

		if ( cacheHit ) {
			return value;
		}
	}

	// Make an API request to retrieve the results.
	try {
		const response = await apiFetch( {
			data: bodyParams,
			method,
			signal,
			path: addQueryArgs(
				`/google-site-kit/v1/${ type }/${ identifier }/data/${ datapoint }`,
				queryParams
			),
		} );

		if ( useCacheForRequest ) {
			await setItem( cacheKey, response, { ttl: cacheTTL, shared } );
		}

		return response;
	} catch ( error ) {
		if ( signal?.aborted ) {
			// If the request was canceled, don't do any
			// error handling and just re-throw the error.
			throw error;
		}

		// A failed request can reject with a falsy value, e.g. when an error
		// response has a body that parses to `false` or `0`. Substitute a
		// generic error so that the error is always set and reported.
		error = error || {
			code: 'unknown_error',
			message: __( 'An unknown error occurred.', 'google-site-kit' ),
		};

		if ( error?.data?.cacheTTL ) {
			await setItem( cacheKey, error, {
				ttl: error.data.cacheTTL,
				isError: true,
				shared,
			} );
		}

		trackAPIError( { method, datapoint, type, identifier, error } );
		dispatchAPIError( error );
		global.console.error(
			'Google Site Kit API Error',
			`method:${ method }`,
			`datapoint:${ datapoint }`,
			`type:${ type }`,
			`identifier:${ identifier }`,
			`error:"${ error.message }"`,
			...( error.data?.responseStatus
				? [ `status:${ error.data.responseStatus }` ]
				: [] ),
			...( error.data?.responseDetail
				? [ `detail:"${ error.data.responseDetail }"` ]
				: [] )
		);

		throw error;
	}
}

/**
 * Gets Google Site Kit data.
 *
 * Makes a request to this site's WordPress REST API, which will in
 * turn make GET requests to the relevant Google services' APIs.
 *
 * This method automatically handles authentication, so no credentials
 * are required to use this method.
 *
 * @since 1.5.0
 * @since 1.194.0 Added the `shared` option.
 *
 * @param {string}  type               The data to access. One of 'core' or 'modules'.
 * @param {string}  identifier         The data identifier, eg. a module slug like `search-console`.
 * @param {string}  datapoint          The endpoint to request data from.
 * @param {Object}  data               Data (query params) to send with the request.
 * @param {Object}  options            Extra options for this request.
 * @param {number}  [options.cacheTTL] Optional. The oldest cache data to use, in seconds.
 * @param {boolean} [options.useCache] Optional. Enable or disable caching for this request only.
 * @param {boolean} [options.shared]   Optional. Whether every tab of the login session shares the cached response, rather than only the current tab. Default is `false`.
 * @param {Object}  [options.signal]   Optional. Abort the fetch request.
 * @return {Promise} A promise for the `fetch` request.
 */
export function get(
	type,
	identifier,
	datapoint,
	data,
	{
		cacheTTL = HOUR_IN_SECONDS,
		useCache = undefined,
		shared = false,
		signal,
	} = {}
) {
	return siteKitRequest( type, identifier, datapoint, {
		cacheTTL,
		queryParams: data,
		useCache,
		shared,
		signal,
	} );
}

/**
 * Sets Google Site Kit data.
 *
 * Makes a request to this site's WordPress REST API, which will in
 * turn make requests to the relevant Google services' APIs to save
 * the data sent in the request.
 *
 * This method automatically handles authentication, so no credentials
 * are required to use this method.
 *
 * @since 1.5.0
 *
 * @param {string}  type                The data to access. One of 'core' or 'modules'.
 * @param {string}  identifier          The data identifier, eg. a module slug like `'adsense'`.
 * @param {string}  datapoint           The endpoint to send data to.
 * @param {Object}  data                Request body data (eg. post data) to send with the request.
 * @param {Object}  options             Extra options for this request.
 * @param {number}  options.method      HTTP method to use for this request.
 * @param {boolean} options.queryParams Query params to send with the request.
 * @param {Object}  options.signal      Abort the fetch request.
 * @return {Promise} A promise for the `fetch` request.
 */
export async function set(
	type,
	identifier,
	datapoint,
	data,
	{ method = 'POST', queryParams = {}, signal } = {}
) {
	const response = await siteKitRequest( type, identifier, datapoint, {
		bodyParams: { data },
		method,
		queryParams,
		useCache: false,
		signal,
	} );

	await invalidateCache( type, identifier, datapoint );

	return response;
}

/* eslint-disable-next-line sitekit/jsdoc-no-unnamed-boolean-params */
/**
 * Enables/disables caching.
 *
 * Set the caching to on/off for the entire API library.
 *
 * Individual requests can still be overridden to _disable_ caching,
 * but if caching is turned off it cannot be turned on for a specific request.
 *
 * @since 1.5.0
 *
 * @param {boolean} shouldUseCache Set to `true` to use this cache across requests; set to `false` to disable caching.
 * @return {boolean} The new caching state (`true` for on, `false` for off).
 */
export function setUsingCache( shouldUseCache ) {
	cachingEnabled = !! shouldUseCache;

	return cachingEnabled;
}

/**
 * Gets the current caching state for the API.
 *
 * @since 1.5.0
 *
 * @return {boolean} The current caching state (`true` for on, `false` for off).
 */
export function usingCache() {
	return cachingEnabled;
}

/**
 * Invalidates the cache for a specific datapoint or all data.
 *
 * Invalidate cache data for either a specific datapoint, identifier, type, or
 * all data. The more specificity supplied the more granularly cache data will
 * be invalidated.
 *
 * Calling `invalidateCache()` will invalidate _all_ cached data, while calling
 * `invalidateCache( 'modules', 'adsense' )` will invalidate all AdSense data only.
 * The items that every tab shares are invalidated too.
 *
 * @since 1.5.0
 * @since 1.194.0 Resolves once every item is deleted, and deletes the shared items too.
 *
 * @param {string} type       The data type to operate on. One of 'core' or 'modules'.
 * @param {string} identifier The data identifier, eg. a module slug like `'adsense'`.
 * @param {string} datapoint  The endpoint to invalidate cache data for.
 */
export async function invalidateCache( type, identifier, datapoint ) {
	const groupPrefix = createCacheKey( type, identifier, datapoint );

	const allKeys = await getKeys();

	// The returned promise resolves once every item is deleted, so a request
	// right after it never reads one of them.
	await Promise.all(
		allKeys
			.filter( ( key ) =>
				new RegExp(
					`^${ STORAGE_KEY_PREFIX_ROOT }([^_]+_){2}${ groupPrefix }`
				).test( key )
			)
			.map( ( key ) => deleteItem( key ) )
	);
}

const API = {
	invalidateCache,
	get,
	set,
	setUsingCache,
	usingCache,
};

export default API;
