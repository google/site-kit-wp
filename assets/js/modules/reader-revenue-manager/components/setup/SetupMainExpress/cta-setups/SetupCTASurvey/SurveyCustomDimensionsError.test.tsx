/**
 * `SurveyCustomDimensionsError` component tests.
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
 * External dependencies
 */
import { intersectionObserver } from '@shopify/jest-dom-mocks';

/**
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { VIEW_CONTEXT_MODULE_SETUP } from '@/js/googlesitekit/constants';
import * as tracking from '@/js/util/tracking';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	provideSiteInfo,
	render,
} from '@tests/js/test-utils';
import SurveyCustomDimensionsError from './SurveyCustomDimensionsError';

const EVENT_CATEGORY = `${ VIEW_CONTEXT_MODULE_SETUP }_rrm-express-setup_survey`;

const serverError = {
	code: 'internal_server_error',
	message: 'Internal server error',
	data: { status: 500 },
};

const quotaError = {
	code: 'rate_limit_exceeded',
	message: 'Quota exceeded',
	data: { status: 429, reason: 'quotaExceeded' },
};

const insufficientPermissionsError = {
	code: 'test_error',
	message: 'Insufficient permissions',
	data: { status: 403, reason: 'insufficientPermissions' },
};

describe( 'SurveyCustomDimensionsError', () => {
	mockLocation();

	let registry: WPDataRegistry;
	let mockTrackEvent: jest.SpyInstance;

	beforeEach( () => {
		global.location.href = 'http://example.com/?cta=survey';

		registry = createTestRegistry();

		provideSiteInfo( registry );

		intersectionObserver.mock();

		mockTrackEvent = jest
			.spyOn( tracking, 'trackEvent' )
			.mockImplementation( () => Promise.resolve() );
	} );

	afterEach( () => {
		intersectionObserver.restore();
		mockTrackEvent.mockRestore();
	} );

	function simulateInView() {
		act( () => {
			intersectionObserver.simulate( { isIntersecting: true } );
		} );
	}

	it( 'renders the error message and the "Return to dashboard" button', () => {
		const { getByRole, getByText } = render(
			<SurveyCustomDimensionsError error={ serverError } />,
			{ registry }
		);

		expect( getByText( /Internal server error/ ) ).toBeInTheDocument();

		expect(
			getByRole( 'button', { name: 'Return to dashboard' } )
		).toBeInTheDocument();
	} );

	it.each( [
		[ 'quota-exceeded', 'a quota error', quotaError ],
		[ 'generic', 'any other error', serverError ],
	] )(
		'sends `setup_error` once with the label `%s` for %s when the notice is in view',
		( label, _, error ) => {
			render( <SurveyCustomDimensionsError error={ error } />, {
				registry,
				viewContext: VIEW_CONTEXT_MODULE_SETUP,
			} );

			expect( mockTrackEvent ).not.toHaveBeenCalled();

			simulateInView();
			simulateInView();

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				EVENT_CATEGORY,
				'setup_error',
				label
			);
		}
	);

	it( 'shows the insufficient permissions notice, and sends `setup_error` only once, for an insufficient permissions error', () => {
		const { getByText } = render(
			<SurveyCustomDimensionsError
				error={ insufficientPermissionsError }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MODULE_SETUP }
		);

		expect(
			getByText(
				/We were unable to configure your Google Analytics account settings/
			)
		).toBeInTheDocument();

		simulateInView();

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );

		expect( mockTrackEvent ).toHaveBeenCalledWith(
			EVENT_CATEGORY,
			'setup_error',
			'insufficient-permissions'
		);
	} );
} );
