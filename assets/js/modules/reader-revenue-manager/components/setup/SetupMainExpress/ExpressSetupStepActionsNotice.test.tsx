/**
 * ExpressSetupStepActionsNotice component tests.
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
import { act, fireEvent, render } from '@tests/js/test-utils';
import ExpressSetupStepActionsNotice from './ExpressSetupStepActionsNotice';

describe( 'ExpressSetupStepActionsNotice', () => {
	beforeEach( () => {
		jest.useFakeTimers();
	} );

	afterEach( () => {
		jest.useRealTimers();
	} );

	it( 'should render a side panel notice with an icon close action', () => {
		const onDismiss = jest.fn();

		const { container, getByRole, getByText } = render(
			<ExpressSetupStepActionsNotice
				title="Your draft was saved"
				dismissButton={ { onClick: onDismiss } }
			/>
		);

		expect(
			container.querySelector( '.googlesitekit-notice' )
		).toHaveClass( 'googlesitekit-notice--side-panel' );
		expect( getByText( 'Your draft was saved' ) ).toBeInTheDocument();

		fireEvent.click( getByRole( 'button', { name: 'Close' } ) );

		expect( onDismiss ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should dismiss itself after autoDismissAfter milliseconds', () => {
		const onDismiss = jest.fn();

		render(
			<ExpressSetupStepActionsNotice
				title="Your draft was saved"
				dismissButton={ { onClick: onDismiss } }
				autoDismissAfter={ 5000 }
			/>
		);

		act( () => {
			jest.advanceTimersByTime( 4999 );
		} );

		expect( onDismiss ).not.toHaveBeenCalled();

		act( () => {
			jest.advanceTimersByTime( 1 );
		} );

		expect( onDismiss ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should not dismiss itself without autoDismissAfter', () => {
		const onDismiss = jest.fn();

		render(
			<ExpressSetupStepActionsNotice
				title="Your draft was saved"
				dismissButton={ { onClick: onDismiss } }
			/>
		);

		act( () => {
			jest.runAllTimers();
		} );

		expect( onDismiss ).not.toHaveBeenCalled();
	} );

	it( 'should not dismiss itself once it is unmounted', () => {
		const onDismiss = jest.fn();

		const { unmount } = render(
			<ExpressSetupStepActionsNotice
				title="Your draft was saved"
				dismissButton={ { onClick: onDismiss } }
				autoDismissAfter={ 5000 }
			/>
		);

		unmount();

		act( () => {
			jest.runAllTimers();
		} );

		expect( onDismiss ).not.toHaveBeenCalled();
	} );
} );
