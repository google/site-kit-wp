/**
 * Reader Revenue Manager ExpressSetupStepErrorNotices component tests.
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
import { Registry } from 'googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import { publications } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	MODULES_READER_REVENUE_MANAGER,
	READER_REVENUE_MANAGER_SETUP_FORM,
	SHOW_PUBLICATION_CREATE,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { providePublications } from '@/js/modules/reader-revenue-manager/utils/test-utils';
import { ERROR_CODE_MISSING_REQUIRED_SCOPE } from '@/js/util/errors';
import {
	mockBrowserScrolling,
	mockLocation,
} from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	fireEvent,
	freezeFetch,
	provideModules,
	render,
} from '@tests/js/test-utils';
import ExpressSetupStepErrorNotices from './ExpressSetupStepErrorNotices';

const mockTrackEvent = jest.fn();

jest.mock(
	'@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks/useExpressSetupTrackEvent',
	() => ( {
		__esModule: true,
		default: () => mockTrackEvent,
	} )
);

const errorA = {
	code: 'internal_server_error',
	message: 'Internal server error',
	data: { status: 500, reason: '' },
};

const errorB = {
	code: 'bad_request',
	message: 'Bad request',
	data: { status: 400, reason: '' },
};

describe( 'ExpressSetupStepErrorNotices', () => {
	let registry: Registry;

	mockLocation();
	mockBrowserScrolling();

	function setStep( step: string ) {
		global.location.href = `http://example.com/?cta=survey&step=${ step }`;
	}

	function setSelectorError(
		error: Record< string, unknown >,
		selectorName = 'getPublications'
	) {
		act( () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setErrorForSelector( error, selectorName );
		} );
	}

	function clearSelectorError( selectorName = 'getPublications' ) {
		act( () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.clearSelectorError( selectorName );
		} );
	}

	beforeEach( () => {
		mockTrackEvent.mockClear();

		registry = createTestRegistry();
		provideModules( registry, [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active: true,
				connected: true,
			},
		] );

		setStep( 'terms-of-service' );
	} );

	it( 'should not track an event while there are no errors', () => {
		render( <ExpressSetupStepErrorNotices />, { registry } );

		expect( mockTrackEvent ).not.toHaveBeenCalled();
	} );

	it( 'should track `step_error` once with the step label when errors appear', () => {
		render( <ExpressSetupStepErrorNotices />, { registry } );

		setSelectorError( errorA );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'step_error',
			'terms-of-service'
		);
	} );

	it( 'should track `step_error` once for several errors that appear together', () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setErrorForSelector( errorA, 'getPublications' );
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setErrorForSelector( errorB, 'getSettings' );

		const { getByText } = render( <ExpressSetupStepErrorNotices />, {
			registry,
		} );

		expect( getByText( /Internal server error/ ) ).toBeInTheDocument();
		expect( getByText( /Bad request/ ) ).toBeInTheDocument();

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'step_error',
			'terms-of-service'
		);
	} );

	it( 'should not track `step_error` again for errors that stay on screen', () => {
		render( <ExpressSetupStepErrorNotices />, { registry } );

		setSelectorError( errorA );
		setSelectorError( errorB, 'getSettings' );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should track `step_error` again when errors clear and then appear again', () => {
		render( <ExpressSetupStepErrorNotices />, { registry } );

		setSelectorError( errorA );
		clearSelectorError();
		setSelectorError( errorA );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 2 );
		expect( mockTrackEvent ).toHaveBeenNthCalledWith(
			2,
			'step_error',
			'terms-of-service'
		);
	} );

	it( 'should use the `create-publication` label while the create form is shown', () => {
		setStep( 'connect-publication' );
		providePublications( registry, publications );
		registry
			.dispatch( CORE_FORMS )
			.setValues( READER_REVENUE_MANAGER_SETUP_FORM, {
				[ SHOW_PUBLICATION_CREATE ]: true,
			} );

		render( <ExpressSetupStepErrorNotices />, { registry } );

		act( () => {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.setErrorForAction( errorA, 'createPublication' );
		} );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'step_error',
			'create-publication'
		);
	} );

	it( 'should wait for the step label before tracking `step_error`', () => {
		setStep( 'connect-publication' );
		freezeFetch(
			new RegExp(
				'^/google-site-kit/v1/modules/reader-revenue-manager/data/publications'
			)
		);

		render( <ExpressSetupStepErrorNotices />, { registry } );

		setSelectorError( errorA, 'getSettings' );

		expect( mockTrackEvent ).not.toHaveBeenCalled();

		act( () => {
			providePublications( registry, publications );
		} );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'step_error',
			'connect-publication'
		);
	} );

	it( 'should not track an event for an error without a message', () => {
		render( <ExpressSetupStepErrorNotices />, { registry } );

		setSelectorError( { ...errorA, message: '' } );

		expect( mockTrackEvent ).not.toHaveBeenCalled();
	} );

	it( 'should not track an event for a permission scope error', () => {
		render( <ExpressSetupStepErrorNotices />, { registry } );

		setSelectorError( {
			code: ERROR_CODE_MISSING_REQUIRED_SCOPE,
			message: 'Missing required scopes',
			data: { status: 403, reason: '', scopes: [] },
		} );

		expect( mockTrackEvent ).not.toHaveBeenCalled();
	} );

	it( 'should track `retry_step` with the step label when "Retry" is clicked', () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setErrorForSelector( errorA, 'getPublications' );

		const { getByRole } = render(
			<ExpressSetupStepErrorNotices hasButton />,
			{ registry }
		);

		mockTrackEvent.mockClear();

		fireEvent.click( getByRole( 'button', { name: /retry/i } ) );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'retry_step',
			'terms-of-service'
		);
	} );

	it( 'should call the given `onRetry` after tracking `retry_step`', () => {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setErrorForSelector( errorA, 'getPublications' );

		const onRetry = jest.fn();

		const { getByRole } = render(
			<ExpressSetupStepErrorNotices onRetry={ onRetry } hasButton />,
			{ registry }
		);

		mockTrackEvent.mockClear();

		fireEvent.click( getByRole( 'button', { name: /retry/i } ) );

		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'retry_step',
			'terms-of-service'
		);
		expect( onRetry ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent.mock.invocationCallOrder[ 0 ] ).toBeLessThan(
			onRetry.mock.invocationCallOrder[ 0 ]
		);
	} );
} );
