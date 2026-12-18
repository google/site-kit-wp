/**
 * Tests for Error Utilities.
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
 * Internal dependencies
 */
import {
	ERROR_CODE_MISSING_REQUIRED_SCOPE,
	ERROR_INTERNAL_SERVER_ERROR,
	ERROR_INVALID_JSON,
	ERROR_REASON_FORBIDDEN,
	ERROR_REASON_INSUFFICIENT_PERMISSIONS,
	getErrorNoticeMessage,
	getInvalidJSONResponseError,
	getReportErrorMessage,
	isAuthError,
	isErrorRetryable,
	isInsufficientPermissionsError,
	isPermissionScopeError,
	isRateLimitError,
	isRetryableErrorType,
	isWPError,
} from './errors';

describe( 'Error Utilities', () => {
	describe( 'isWPError', () => {
		const code = '';
		const message = '';
		const data = {};

		it( 'should return TRUE if a correct error is passed', () => {
			expect( isWPError( { code, message, data } ) ).toBe( true );
		} );

		it( 'should return TRUE even if an error with numeric code is passed', () => {
			expect( isWPError( { code: 401, message, data } ) ).toBe( true );
		} );

		it( 'should return TRUE even if an error with non-object data is passed', () => {
			expect( isWPError( { code, message, data: '' } ) ).toBe( true );
		} );

		it( 'should return FALSE if the passed object does not have needed properties', () => {
			expect( isWPError( { code, message } ) ).toBe( false );
		} );

		it( 'should return FALSE if the provided object has wrong property types', () => {
			expect( isWPError( { code, message: [], data } ) ).toBe( false );
		} );
	} );

	describe( 'isPermissionScopeError', () => {
		it( 'should return TRUE if a correct error is passed', () => {
			expect(
				isPermissionScopeError( {
					code: ERROR_CODE_MISSING_REQUIRED_SCOPE,
				} )
			).toBe( true );
		} );

		it( 'should return FALSE if the provided object has wrong code', () => {
			expect( isPermissionScopeError( { code: 'not_found' } ) ).toBe(
				false
			);
		} );

		it( 'should return FALSE if the passed object does not have the code property', () => {
			expect( isPermissionScopeError( { message: 'Not Found' } ) ).toBe(
				false
			);
		} );
	} );

	describe( 'isInsufficientPermissionsError', () => {
		it( 'should return TRUE if an insufficient permissions error is passed', () => {
			const error = {
				data: {
					reason: ERROR_REASON_INSUFFICIENT_PERMISSIONS,
				},
			};

			expect( isInsufficientPermissionsError( error ) ).toBe( true );
		} );

		it( 'should return TRUE if a forbidden permissions error is passed', () => {
			const error = {
				data: {
					reason: ERROR_REASON_FORBIDDEN,
				},
			};

			expect( isInsufficientPermissionsError( error ) ).toBe( true );
		} );

		it( 'should return FALSE if the provided object has wrong reason', () => {
			const error = {
				data: {
					reason: 'dailyLimitExceeded',
				},
			};

			expect( isInsufficientPermissionsError( error ) ).toBe( false );
		} );

		it( 'should return FALSE if the passed object does not have the code property', () => {
			expect(
				isInsufficientPermissionsError( { message: 'Not Found' } )
			).toBe( false );
		} );
	} );

	describe( 'isAuthError', () => {
		it( 'should return TRUE if the error object has the `reconnectURL` property', () => {
			const error = {
				data: {
					reconnectURL: 'example.com',
				},
			};

			expect( isAuthError( error ) ).toBe( true );
		} );

		it( 'should return FALSE if the error object does not have `reconnectURL` property', () => {
			const error = {
				data: {
					reason: 'dailyLimitExceeded',
				},
			};

			expect( isAuthError( error ) ).toBe( false );
		} );

		it( 'should return FALSE if the passed object does not have the `data` property', () => {
			const error = {
				message: 'Not Found',
			};

			expect( isAuthError( error ) ).toBe( false );
		} );
	} );

	describe.each( [
		[ 'isWPError', isWPError ],
		[ 'isPermissionScopeError', isPermissionScopeError ],
		[ 'isInsufficientPermissionsError', isInsufficientPermissionsError ],
		[ 'isAuthError', isAuthError ],
	] )( '%s', ( fnName, fn ) => {
		it( 'should return FALSE for non-plain objects', () => {
			expect( fn( new Error() ) ).toBe( false );
			expect( fn( new Date() ) ).toBe( false );
			expect( fn( [] ) ).toBe( false );
			expect( fn( null ) ).toBe( false );
		} );

		it( 'should return FALSE for non-object values', () => {
			expect( fn( undefined ) ).toBe( false );
			expect( fn( true ) ).toBe( false );
			expect( fn( 'error' ) ).toBe( false );
			expect( fn( 123 ) ).toBe( false );
		} );
	} );

	describe( 'isRateLimitError', () => {
		it.each( [
			[ 'rateLimitExceeded' ],
			[ 'userRateLimitExceeded' ],
			[ 'quotaExceeded' ],
		] )( 'should return TRUE for the %s reason', ( reason ) => {
			expect( isRateLimitError( { data: { reason } } ) ).toBe( true );
		} );

		it( 'should return TRUE for a 429 status with no reason', () => {
			// What the Analytics Data API sends: the status is all there is.
			expect( isRateLimitError( { data: { status: 429 } } ) ).toBe(
				true
			);
		} );

		it( 'should return TRUE for a rate limit reason on another status', () => {
			expect(
				isRateLimitError( {
					data: { status: 403, reason: 'rateLimitExceeded' },
				} )
			).toBe( true );
		} );

		it( 'should return FALSE for another reason', () => {
			expect(
				isRateLimitError( { data: { reason: 'backendError' } } )
			).toBe( false );
		} );

		it( 'should return FALSE for another status', () => {
			expect( isRateLimitError( { data: { status: 500 } } ) ).toBe(
				false
			);
		} );

		it( 'should return FALSE when there is no error', () => {
			expect( isRateLimitError( undefined ) ).toBe( false );
		} );
	} );

	describe( 'isErrorRetryable', () => {
		it( 'should return FALSE when there is no selectorData', () => {
			expect( isErrorRetryable( { code: 'some-error' } ) ).toBe( false );
		} );

		it( 'should return FALSE when there is no storeName in the selectorData', () => {
			expect(
				isErrorRetryable(
					{ code: 'some-error' },
					{ name: 'some-selector' }
				)
			).toBe( false );
		} );

		it( 'should return FALSE when passed an insufficient permissions error', () => {
			expect(
				isErrorRetryable(
					{
						data: {
							reason: ERROR_REASON_INSUFFICIENT_PERMISSIONS,
						},
					},
					{ name: 'some-selector', storeName: 'some-store' }
				)
			).toBe( false );
		} );

		it( 'should return FALSE when passed a permission scope error', () => {
			expect(
				isErrorRetryable(
					{
						code: ERROR_CODE_MISSING_REQUIRED_SCOPE,
					},
					{ name: 'some-selector', storeName: 'some-store' }
				)
			).toBe( false );
		} );

		it( 'should return FALSE when passed an auth error', () => {
			expect(
				isErrorRetryable(
					{
						data: {
							reconnectURL: 'example.com',
						},
					},
					{ name: 'some-selector', storeName: 'some-store' }
				)
			).toBe( false );
		} );

		it.each( [
			[ 'rateLimitExceeded' ],
			[ 'userRateLimitExceeded' ],
			[ 'quotaExceeded' ],
		] )( 'should return FALSE when passed a %s error', ( reason ) => {
			expect(
				isErrorRetryable(
					{ data: { reason } },
					{ name: 'some-selector', storeName: 'some-store' }
				)
			).toBe( false );
		} );

		it( 'should return FALSE when passed a 429 with no reason', () => {
			expect(
				isErrorRetryable(
					{ data: { status: 429 } },
					{ name: 'some-selector', storeName: 'some-store' }
				)
			).toBe( false );
		} );

		it( 'should return TRUE when passed a retryable error', () => {
			expect(
				isErrorRetryable(
					{
						code: 'some-error',
					},
					{ name: 'some-selector', storeName: 'some-store' }
				)
			).toBe( true );
		} );
	} );

	describe( 'isRetryableErrorType', () => {
		it( 'should return FALSE for insufficient permissions errors', () => {
			expect(
				isRetryableErrorType( {
					data: {
						reason: ERROR_REASON_INSUFFICIENT_PERMISSIONS,
					},
				} )
			).toBe( false );
		} );

		it( 'should return FALSE for permission scope errors', () => {
			expect(
				isRetryableErrorType( {
					code: ERROR_CODE_MISSING_REQUIRED_SCOPE,
				} )
			).toBe( false );
		} );

		it( 'should return FALSE for auth errors', () => {
			expect(
				isRetryableErrorType( {
					data: {
						reconnectURL: 'https://example.com/reconnect',
					},
				} )
			).toBe( false );
		} );

		it( 'should return FALSE for rate limit errors', () => {
			expect(
				isRetryableErrorType( {
					data: { status: 429 },
				} )
			).toBe( false );
		} );

		it( 'should return TRUE for generic errors', () => {
			expect( isRetryableErrorType( { code: 'generic_error' } ) ).toBe(
				true
			);
		} );
	} );

	describe( 'getErrorNoticeMessage', () => {
		it( 'should add retry suffix and prefix by default', () => {
			expect( getErrorNoticeMessage( 'Request failed.', {} ) ).toBe(
				'Error: Request failed. (Please try again.)'
			);
		} );

		it( 'should omit prefix when noPrefix is true', () => {
			expect(
				getErrorNoticeMessage(
					'Request failed.',
					{},
					{ noPrefix: true }
				)
			).toBe( 'Request failed. (Please try again.)' );
		} );

		it( 'should omit retry suffix when skipRetryMessage is true', () => {
			expect(
				getErrorNoticeMessage(
					'Request failed.',
					{},
					{
						skipRetryMessage: true,
					}
				)
			).toBe( 'Error: Request failed.' );
		} );

		it( 'should include redo setup link when reconnectURL is present', () => {
			expect(
				getErrorNoticeMessage(
					'Request failed.',
					{
						data: {
							reconnectURL: 'https://example.com/reconnect',
						},
					},
					{ noPrefix: true, skipRetryMessage: true }
				)
			).toContain(
				'To fix this, <a href="https://example.com/reconnect">redo the plugin setup</a>.'
			);
		} );
	} );

	describe( 'getReportErrorMessage', () => {
		describe.each( [
			[
				'return the same error message when error code is not internal_server_error or invalid_json',
				{ code: 'some-error', message: 'Not found' },
				'Not found',
			],
			[
				'return the appropriate error message when error code is internal_server_error',
				{
					code: ERROR_INTERNAL_SERVER_ERROR,
					message: 'Internal server error',
				},
				'There was a critical error on this website while fetching data',
			],
			[
				'return the appropriate error message when error code is invalid_json',
				{ code: ERROR_INVALID_JSON, message: 'Invalid JSON' },
				'The server provided an invalid response',
			],
		] )( '%s', ( label, error, message ) => {
			it( `should ${ label }`, () => {
				expect( getReportErrorMessage( error ) ).toEqual( message );
			} );
		} );
	} );

	describe( 'getInvalidJSONResponseError', () => {
		it( 'should read the detail from the page title', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 503, statusText: 'Service Unavailable' },
					'<title>Access denied</title><h1>Request blocked</h1>'
				)
			).toEqual( {
				code: 'invalid_json',
				message: 'The server provided an invalid response',
				data: { responseStatus: 503, responseDetail: 'Access denied' },
			} );
		} );

		it( 'should read the detail from the first heading, without extra whitespace, when the page has no title', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 503, statusText: 'Service Unavailable' },
					'<h1>\n\tRequest\n\tblocked\n</h1><h1>Second heading</h1>'
				).data
			).toEqual( {
				responseStatus: 503,
				responseDetail: 'Request blocked',
			} );
		} );

		it( 'should read the detail from the text of a body that has no title or heading, such as a PHP warning printed before the JSON', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 200, statusText: 'OK' },
					'<br />\n<b>Warning</b>:  Undefined variable $example in <b>/var/www/example.php</b> on line <b>12</b><br />\n{"success":true}'
				).data
			).toEqual( {
				responseStatus: 200,
				responseDetail:
					'Warning: Undefined variable $example in /var/www/example.php on line 12 {"success":true}',
			} );
		} );

		it( 'should read the detail from the status text when the body is empty', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 503, statusText: 'Service Unavailable' },
					''
				).data
			).toEqual( {
				responseStatus: 503,
				responseDetail: 'Service Unavailable',
			} );
		} );

		it( 'should cut the page text to 200 characters and add the deactivation URL in full', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 503, statusText: 'Service Unavailable' },
					`<title>${ 'a'.repeat(
						250
					) }</title><a href="https://example.com/modsec/">deactivate</a>`
				).data?.responseDetail
			).toBe(
				`ModSecurity: ${ 'a'.repeat(
					200
				) } https://example.com/modsec/`
			);
		} );

		it( 'should name ModSecurity and include the deactivation URL without the line break inside it for a 510 ModSecurity block page', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 510, statusText: 'Not Extended' },
					`<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML 2.0//EN">
<html><head>
<title>Access denied by security policy</title>
</head><body>
<h1>Access denied by security policy</h1>
<p>Your request is blocked by a security policy rule.<br/>
Please contact the support team  and inform them of the time the error occurred, and anything you might have done that may have caused the error.</p>
<p>More information about this error may be available in the server error log.</p>
<hr>
<p><a href="https://example.com/
/modsec/?domain=example.com&ip=192.0.2.1">deactivate</a></p>
</body></html>`
				).data
			).toEqual( {
				responseStatus: 510,
				responseDetail:
					'ModSecurity: Access denied by security policy https://example.com//modsec/?domain=example.com&ip=192.0.2.1',
			} );
		} );

		it( 'should keep a relative deactivation URL as the block page wrote it', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 403, statusText: 'Forbidden' },
					'<title>Access denied</title><a href="/ModSec/?domain=example.com">deactivate</a>'
				).data?.responseDetail
			).toBe( 'ModSecurity: Access denied /ModSec/?domain=example.com' );
		} );

		it( 'should name ModSecurity without a URL when the block page has no deactivation link', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 510, statusText: 'Not Extended' },
					'<title>Access denied by security policy</title><p><a href="https://example.com/support">Contact support</a></p>'
				).data?.responseDetail
			).toBe( 'ModSecurity: Access denied by security policy' );
		} );

		it( 'should name ModSecurity for the default Apache block page that has no title or heading', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 406, statusText: '' },
					'<p>This error was generated by Mod_Security.</p>'
				).data?.responseDetail
			).toBe( 'ModSecurity: This error was generated by Mod_Security.' );
		} );

		it( 'should name ModSecurity when the block page has no text to read', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 403, statusText: '' },
					'<html><body><div id="challenge"></div><script>window.location = "https://example.com/modsec/challenge/";</script></body></html>'
				).data?.responseDetail
			).toBe( 'ModSecurity' );
		} );

		it( 'should leave the style rules out of the text of a page that has no title or heading', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 403, statusText: 'Forbidden' },
					'<html><body><p>Blocked by the firewall.</p><style>p { color: red; }</style></body></html>'
				).data
			).toEqual( {
				responseStatus: 403,
				responseDetail: 'Blocked by the firewall.',
			} );
		} );

		it( 'should leave `responseDetail` unset when the body and the status text are empty', () => {
			expect(
				getInvalidJSONResponseError(
					{ status: 200, statusText: '' },
					''
				).data
			).toEqual( { responseStatus: 200 } );
		} );

		it( 'should keep the error for an HTML 429 response retryable', () => {
			expect(
				isRetryableErrorType(
					getInvalidJSONResponseError(
						{ status: 429, statusText: 'Too Many Requests' },
						'<title>Too Many Requests</title>'
					)
				)
			).toBe( true );
		} );
	} );
} );
