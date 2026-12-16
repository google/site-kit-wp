/**
 * API Fetch Shim.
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
 * WordPress dependencies
 */
import apiFetch, {
	type APIFetchMiddleware,
} from '@wordpress/api-fetch__non-shim';

/**
 * Internal dependencies
 */
import createDedupeMiddleware, {
	logDuplicate,
} from '@/js/googlesitekit/api/middleware/deduplication';
import errorResponseMiddleware from '@/js/googlesitekit/api/middleware/error-response';
import createPreloadingMiddleware from './googlesitekit/api/middleware/preloading.js';

declare module '@wordpress/api-fetch' {
	interface ApiFetch {
		rootURLMiddleware: APIFetchMiddleware;
		dedupeMiddleware: APIFetchMiddleware;
		preloadingMiddleware: APIFetchMiddleware;
	}
}

const { nonce, nonceEndpoint, preloadedData, rootURL } =
	global._googlesitekitAPIFetchData || {};

apiFetch.nonceEndpoint = nonceEndpoint;
apiFetch.nonceMiddleware = apiFetch.createNonceMiddleware( nonce );
apiFetch.rootURLMiddleware = apiFetch.createRootURLMiddleware( rootURL );
apiFetch.dedupeMiddleware = createDedupeMiddleware( {
	onDuplicate: logDuplicate,
} );
apiFetch.preloadingMiddleware = createPreloadingMiddleware(
	preloadedData
) as APIFetchMiddleware; // @TODO Remove this when `createPreloadingMiddleware` is properly typed.

// `use()` puts each middleware in front of the ones added before it, so the
// middlewares added below run first and this one runs after all of them. It
// sends every request on with `parse` set to `false` and reads the body itself,
// so its place matters in three ways:
// - It runs after the preloading middleware, which answers from preloaded data
//   only when `parse` isn't `false`, so preloaded requests aren't sent again.
// - It runs after the deduplication middleware, which gives one promise to
//   identical requests sent at the same time. A body can only be read once, so
//   each of those requests would otherwise try to read the same body.
// - The fetch-all middleware of WordPress, which runs after this one, doesn't
//   split a request with `per_page=-1` into pages when `parse` is `false`. No
//   Site Kit request uses `per_page=-1`.
apiFetch.use( errorResponseMiddleware );
apiFetch.use( apiFetch.nonceMiddleware );
apiFetch.use( apiFetch.mediaUploadMiddleware );
apiFetch.use( apiFetch.rootURLMiddleware );
apiFetch.use( apiFetch.dedupeMiddleware );
apiFetch.use( apiFetch.preloadingMiddleware );

export * from '@wordpress/api-fetch__non-shim';

export default apiFetch;
