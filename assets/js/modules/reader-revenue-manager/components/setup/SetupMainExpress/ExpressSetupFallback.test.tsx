/**
 * Reader Revenue Manager `ExpressSetupFallback` component tests.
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
 * Internal dependencies
 */
import { Registry } from '@/js/googlesitekit-data';
import { VIEW_CONTEXT_MODULE_SETUP } from '@/js/googlesitekit/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import * as tracking from '@/js/util/tracking';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	provideModules,
	render,
} from '@tests/js/test-utils';
import ExpressSetupFallback from './ExpressSetupFallback';

const ERROR_TITLE = 'We couldn’t set up your sign-up form';

const EVENT_CATEGORY = `${ VIEW_CONTEXT_MODULE_SETUP }_rrm-express-setup_newsletter-signup`;

const storeError = {
	code: 'internal_server_error',
	message: 'Store error message',
	data: { status: 500 },
};

describe( 'ExpressSetupFallback', () => {
	mockLocation();

	let registry: Registry;
	let mockTrackEvent: jest.SpyInstance;

	beforeEach( () => {
		global.location.href = 'http://example.com/?cta=newsletter-signup';

		intersectionObserver.mock();
		mockTrackEvent = jest
			.spyOn( tracking, 'trackEvent' )
			.mockImplementation( () => Promise.resolve() );

		registry = createTestRegistry() as Registry;
		provideModules( registry, [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active: true,
				connected: true,
			},
		] );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setErrorForAction( storeError, 'createPublication', [] );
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

	it( 'should render the progress bar when there are no children and errors are not shown', () => {
		const { container, queryByText } = render(
			<ExpressSetupFallback
				showErrors={ false }
				errorTitle={ ERROR_TITLE }
			/>,
			{ registry }
		);

		expect(
			container.querySelector( '.mdc-linear-progress' )
		).toBeInTheDocument();
		expect( queryByText( ERROR_TITLE ) ).not.toBeInTheDocument();
	} );

	it( 'should render the store errors when there are no children and errors are shown', () => {
		const { container, getByText } = render(
			<ExpressSetupFallback errorTitle={ ERROR_TITLE } showErrors />,
			{ registry }
		);

		expect( getByText( ERROR_TITLE ) ).toBeInTheDocument();
		expect( getByText( /Store error message/ ) ).toBeInTheDocument();
		expect(
			container.querySelector( '.mdc-linear-progress' )
		).not.toBeInTheDocument();
	} );

	it.each( [
		[ 'errors are not shown', false ],
		[ 'errors are shown', true ],
	] )(
		'should render the title and children in place of the store errors and the progress bar when %s',
		( _, showErrors ) => {
			const { container, getByText, queryByText } = render(
				<ExpressSetupFallback
					showErrors={ showErrors }
					errorTitle={ ERROR_TITLE }
				>
					<p>Custom error content</p>
				</ExpressSetupFallback>,
				{ registry }
			);

			expect( getByText( ERROR_TITLE ) ).toBeInTheDocument();
			expect( getByText( 'Custom error content' ) ).toBeInTheDocument();
			expect(
				queryByText( /Store error message/ )
			).not.toBeInTheDocument();
			expect(
				container.querySelector( '.mdc-linear-progress' )
			).not.toBeInTheDocument();
		}
	);

	it( 'should send `setup_error` once when the store errors come into view', () => {
		render(
			<ExpressSetupFallback errorTitle={ ERROR_TITLE } showErrors />,
			{ registry, viewContext: VIEW_CONTEXT_MODULE_SETUP }
		);

		expect( mockTrackEvent ).not.toHaveBeenCalled();

		simulateInView();
		simulateInView();

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			EVENT_CATEGORY,
			'setup_error',
			'generic'
		);
	} );

	it( 'should label `setup_error` from the first store error that has a message', () => {
		const quotaError = {
			code: 'rate_limit_exceeded',
			message: 'Quota exceeded',
			data: { status: 429 },
		};

		// Errors in the order the store returns them. `StoreErrorNotices`
		// does not show the first, as it has no message, so it does not set
		// the label.
		registry = createTestRegistry() as Registry;

		provideModules( registry, [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active: true,
				connected: true,
			},
		] );

		registry.dispatch( MODULES_READER_REVENUE_MANAGER ).setErrorForAction(
			{
				code: 'no_message',
				data: { status: 403, reason: 'insufficientPermissions' },
			},
			'aFirstAction',
			[]
		);

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setErrorForAction( quotaError, 'aSecondAction', [] );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.setErrorForAction( storeError, 'aThirdAction', [] );

		render(
			<ExpressSetupFallback errorTitle={ ERROR_TITLE } showErrors />,
			{ registry, viewContext: VIEW_CONTEXT_MODULE_SETUP }
		);

		simulateInView();

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );

		expect( mockTrackEvent ).toHaveBeenCalledWith(
			EVENT_CATEGORY,
			'setup_error',
			'quota-exceeded'
		);
	} );

	it( 'should not send `setup_error` for the progress bar', () => {
		render(
			<ExpressSetupFallback
				showErrors={ false }
				errorTitle={ ERROR_TITLE }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MODULE_SETUP }
		);

		simulateInView();

		expect( mockTrackEvent ).not.toHaveBeenCalled();
	} );

	it( 'should not send `setup_error` for children', () => {
		render(
			<ExpressSetupFallback errorTitle={ ERROR_TITLE } showErrors>
				<p>Custom error content</p>
			</ExpressSetupFallback>,
			{ registry, viewContext: VIEW_CONTEXT_MODULE_SETUP }
		);

		simulateInView();

		expect( mockTrackEvent ).not.toHaveBeenCalled();
	} );
} );
