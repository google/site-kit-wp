/**
 * `errorResponseMiddleware` tests.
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
 * Internal dependencies
 */
import errorResponseMiddleware from './error-response';

describe( 'api > middleware > error-response', () => {
	it( 'should call `next` with `parse` set to `false` and return the parsed body of a 2xx JSON response', async () => {
		const next = jest.fn().mockResolvedValue( {
			status: 200,
			statusText: 'OK',
			ok: true,
			text: () => Promise.resolve( '{"propertyID":"12345"}' ),
		} );

		await expect(
			errorResponseMiddleware( { path: '/test' }, next )
		).resolves.toEqual( { propertyID: '12345' } );
		expect( next ).toHaveBeenCalledTimes( 1 );
		expect( next ).toHaveBeenCalledWith( { path: '/test', parse: false } );
	} );

	it( 'should return `null` for a 204 response without reading its body', async () => {
		const text = jest.fn();
		const next = jest.fn().mockResolvedValue( {
			status: 204,
			statusText: 'No Content',
			ok: true,
			text,
		} );

		await expect(
			errorResponseMiddleware( { path: '/test' }, next )
		).resolves.toBeNull();
		expect( text ).not.toHaveBeenCalled();
	} );

	it( 'should throw the parsed body of a failing response with a JSON body, keeping its `rest_cookie_invalid_nonce` code', async () => {
		const next = jest.fn().mockRejectedValue( {
			status: 403,
			statusText: 'Forbidden',
			ok: false,
			text: () =>
				Promise.resolve(
					'{"code":"rest_cookie_invalid_nonce","message":"Cookie check failed","data":{"status":403}}'
				),
		} );

		await expect(
			errorResponseMiddleware( { path: '/test' }, next )
		).rejects.toEqual( {
			code: 'rest_cookie_invalid_nonce',
			message: 'Cookie check failed',
			data: { status: 403 },
		} );
	} );

	it( 'should throw an `invalid_json` error with the status and the ModSecurity detail for a 510 ModSecurity block page', async () => {
		const next = jest.fn().mockRejectedValue( {
			status: 510,
			statusText: 'Not Extended',
			ok: false,
			text: () =>
				Promise.resolve(
					'<html><head><title>Access denied by security policy</title></head><body><h1>Access denied by security policy</h1><p>Your request is blocked by a security policy rule.</p><p><a href="https://example.com/modsec/?domain=example.com">deactivate</a></p></body></html>'
				),
		} );

		await expect(
			errorResponseMiddleware( { path: '/test' }, next )
		).rejects.toEqual( {
			code: 'invalid_json',
			message: 'The server provided an invalid response',
			data: {
				responseStatus: 510,
				responseDetail:
					'ModSecurity: Access denied by security policy https://example.com/modsec/?domain=example.com',
			},
		} );
	} );

	it( 'should throw an `invalid_json` error for a 2xx response whose body is not JSON', async () => {
		const next = jest.fn().mockResolvedValue( {
			status: 200,
			statusText: 'OK',
			ok: true,
			text: () =>
				Promise.resolve(
					'<html><head><title>Maintenance</title></head></html>'
				),
		} );

		await expect(
			errorResponseMiddleware( { path: '/test' }, next )
		).rejects.toEqual( {
			code: 'invalid_json',
			message: 'The server provided an invalid response',
			data: { responseStatus: 200, responseDetail: 'Maintenance' },
		} );
	} );

	it( 'should throw an `invalid_json` error when the body of the response cannot be read', async () => {
		const next = jest.fn().mockResolvedValue( {
			status: 200,
			statusText: 'OK',
			ok: true,
			text: () => Promise.reject( new TypeError( 'network error' ) ),
		} );

		await expect(
			errorResponseMiddleware( { path: '/test' }, next )
		).rejects.toEqual( {
			code: 'invalid_json',
			message: 'The server provided an invalid response',
			data: { responseStatus: 200, responseDetail: 'OK' },
		} );
	} );

	it( 'should return the response without reading its body when the request sets `parse` to `false`', async () => {
		const text = jest.fn();
		const response = {
			status: 200,
			statusText: 'OK',
			ok: true,
			text,
		};
		const next = jest.fn().mockResolvedValue( response );

		await expect(
			errorResponseMiddleware( { path: '/test', parse: false }, next )
		).resolves.toBe( response );
		expect( next ).toHaveBeenCalledTimes( 1 );
		expect( next ).toHaveBeenCalledWith( { path: '/test', parse: false } );
		expect( text ).not.toHaveBeenCalled();
	} );

	it( 'should rethrow an `AbortError` unchanged', async () => {
		const error = new DOMException( 'Aborted', 'AbortError' );
		const next = jest.fn().mockRejectedValue( error );

		await expect(
			errorResponseMiddleware( { path: '/test' }, next )
		).rejects.toBe( error );
	} );

	it( 'should rethrow a `fetch_error` unchanged', async () => {
		const error = {
			code: 'fetch_error',
			message: 'Could not get a valid response from the server.',
		};
		const next = jest.fn().mockRejectedValue( error );

		await expect(
			errorResponseMiddleware( { path: '/test' }, next )
		).rejects.toBe( error );
	} );
} );
