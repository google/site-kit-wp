/**
 * `errorResponseMiddleware` API fetch middleware.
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
 * WordPress dependencies
 */
import { APIFetchOptions, FetchHandler } from '@wordpress/api-fetch';

/**
 * Internal dependencies
 */
import { parseJSONResponse } from '@/js/util/errors';

/**
 * Parses the responses of requests in place of the fetch handler.
 *
 * When a body isn't JSON, the fetch handler of `apiFetch` throws a fixed
 * `invalid_json` error that has neither the status nor the body of the
 * response. This middleware asks the fetch handler for the response itself
 * instead, by setting `parse` to `false`, and parses the body here, so that the
 * error can say what the server sent.
 *
 * @since n.e.x.t
 *
 * @param {Object}   options API fetch options of the request.
 * @param {Function} next    The next middleware or the fetch handler.
 * @return {Promise<*>} Promise resolving to the parsed body, `null` for a 204 response, or the response itself when the request asked not to parse it.
 */
async function errorResponseMiddleware(
	options: APIFetchOptions,
	next: FetchHandler
): Promise< unknown > {
	if ( options.parse === false ) {
		return next( options );
	}

	let response: Response;

	try {
		response = await next( { ...options, parse: false } );
	} catch ( error ) {
		// With `parse: false`, the fetch handler rejects with the response
		// itself for a status other than 2xx, and with an error object when
		// the request didn't reach the server or was aborted.
		if ( typeof error?.text !== 'function' ) {
			throw error;
		}

		// The parsed body of the error response is thrown, as the fetch
		// handler does, so that `apiFetch` can still retry a request that
		// failed with the `rest_cookie_invalid_nonce` code.
		throw await parseJSONResponse( error );
	}

	if ( response.status === 204 ) {
		return null;
	}

	return parseJSONResponse( response );
}

export default errorResponseMiddleware;
