/**
 * ExpressSetupStepActions component tests.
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
import ExpressSetupStepActions from './ExpressSetupStepActions';

describe( 'ExpressSetupStepActions', () => {
	const spinnerSelector = '.googlesitekit-button-icon--spinner__running';

	it( 'renders only the forward action without a back handler', () => {
		const { getByRole, queryByRole } = render(
			<ExpressSetupStepActions label="Next" />
		);

		expect( getByRole( 'button', { name: 'Next' } ) ).toHaveAttribute(
			'type',
			'submit'
		);
		expect(
			queryByRole( 'button', { name: 'Back' } )
		).not.toBeInTheDocument();
	} );

	it( 'renders a back action that calls the back handler without submitting', () => {
		const onGoBack = jest.fn();

		const { getByRole } = render(
			<ExpressSetupStepActions label="Next" onGoBack={ onGoBack } />
		);

		const backButton = getByRole( 'button', { name: 'Back' } );

		expect( backButton ).toHaveAttribute( 'type', 'button' );

		fireEvent.click( backButton );

		expect( onGoBack ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'disables only the forward action when it cannot go forward', () => {
		const { getByRole } = render(
			<ExpressSetupStepActions
				canGoForward={ false }
				label="Next"
				onGoBack={ () => {} }
			/>
		);

		expect( getByRole( 'button', { name: 'Back' } ) ).toBeEnabled();
		expect( getByRole( 'button', { name: 'Next' } ) ).toBeDisabled();
	} );

	it( 'adds the sticky modifier class only when sticky', () => {
		const { container, rerender } = render(
			<ExpressSetupStepActions label="Next" />
		);

		expect( container.firstElementChild ).not.toHaveClass(
			'googlesitekit-rrm-express-setup-step-actions--sticky'
		);

		rerender( <ExpressSetupStepActions label="Next" isSticky /> );

		expect( container.firstElementChild ).toHaveClass(
			'googlesitekit-rrm-express-setup-step-actions',
			'googlesitekit-rrm-express-setup-step-actions--sticky'
		);
	} );

	describe( 'save draft action', () => {
		it( 'is not rendered without onSaveDraft', () => {
			const { queryByRole } = render(
				<ExpressSetupStepActions label="Next" />
			);

			expect(
				queryByRole( 'button', { name: 'Save draft' } )
			).not.toBeInTheDocument();
		} );

		it( 'is rendered before the forward and back actions', () => {
			const { getAllByRole } = render(
				<ExpressSetupStepActions
					label="Next"
					onGoBack={ () => {} }
					onSaveDraft={ () => {} }
				/>
			);

			expect(
				getAllByRole( 'button' ).map( ( button ) => button.textContent )
			).toEqual( [ 'Save draft', 'Next', 'Back' ] );
		} );

		it( 'calls onSaveDraft without submitting', () => {
			const onSaveDraft = jest.fn();

			const { getByRole } = render(
				<ExpressSetupStepActions
					label="Next"
					onSaveDraft={ onSaveDraft }
				/>
			);

			const saveDraftButton = getByRole( 'button', {
				name: 'Save draft',
			} );

			expect( saveDraftButton ).toHaveAttribute( 'type', 'button' );

			fireEvent.click( saveDraftButton );

			expect( onSaveDraft ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'disables only the save draft action when it cannot save a draft', () => {
			const { getByRole } = render(
				<ExpressSetupStepActions
					canSaveDraft={ false }
					label="Next"
					onGoBack={ () => {} }
					onSaveDraft={ () => {} }
				/>
			);

			expect(
				getByRole( 'button', { name: 'Save draft' } )
			).toBeDisabled();
			expect( getByRole( 'button', { name: 'Next' } ) ).toBeEnabled();
			expect( getByRole( 'button', { name: 'Back' } ) ).toBeEnabled();
		} );
	} );

	it( 'disables every action, and shows the spinner on the forward action, while going forward', () => {
		const { container, getByRole } = render(
			<ExpressSetupStepActions
				label="Next"
				onGoBack={ () => {} }
				onSaveDraft={ () => {} }
				isGoingForward
			/>
		);

		[ 'Save draft', 'Next', 'Back' ].forEach( ( name ) => {
			expect( getByRole( 'button', { name } ) ).toBeDisabled();
		} );

		const spinners = container.querySelectorAll( spinnerSelector );

		expect( spinners ).toHaveLength( 1 );
		expect(
			getByRole( 'button', { name: 'Next' } ).contains( spinners[ 0 ] )
		).toBe( true );
		expect(
			getByRole( 'button', { name: 'Save draft' } ).querySelector(
				'[role="progressbar"]'
			)
		).not.toBeInTheDocument();
	} );

	it( 'disables every action, and shows the spinner on "Save draft" only, while saving a draft', () => {
		const { container, getByRole } = render(
			<ExpressSetupStepActions
				label="Next"
				onGoBack={ () => {} }
				onSaveDraft={ () => {} }
				isSavingDraft
			/>
		);

		[ 'Save draft', 'Next', 'Back' ].forEach( ( name ) => {
			expect( getByRole( 'button', { name } ) ).toBeDisabled();
		} );

		expect(
			container.querySelector( spinnerSelector )
		).not.toBeInTheDocument();
		expect(
			getByRole( 'button', { name: 'Save draft' } ).contains(
				getByRole( 'progressbar' )
			)
		).toBe( true );
	} );

	describe( 'notice', () => {
		it( 'is not rendered without noticeProps', () => {
			const { container } = render(
				<ExpressSetupStepActions label="Next" />
			);

			expect(
				container.querySelector( '.googlesitekit-notice' )
			).not.toBeInTheDocument();
		} );

		it( 'is rendered above the actions, with an icon close action', () => {
			const onDismiss = jest.fn();

			const { container, getByRole, getByText } = render(
				<ExpressSetupStepActions
					label="Next"
					noticeProps={ {
						title: 'Your draft was saved',
						description: 'You can continue the setup.',
						dismissButton: { onClick: onDismiss },
					} }
				/>
			);

			const notice = container.querySelector( '.googlesitekit-notice' );

			expect(
				container.firstElementChild?.firstElementChild?.contains(
					notice
				)
			).toBe( true );
			expect( notice ).toHaveClass( 'googlesitekit-notice--side-panel' );
			expect( getByText( 'Your draft was saved' ) ).toBeInTheDocument();
			expect(
				getByText( 'You can continue the setup.' )
			).toBeInTheDocument();

			fireEvent.click( getByRole( 'button', { name: 'Close' } ) );

			expect( onDismiss ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'restarts the auto-dismiss timeout when the notice id changes', () => {
			jest.useFakeTimers();

			const onDismiss = jest.fn();
			const noticeProps = {
				title: 'Your draft was saved',
				dismissButton: { onClick: onDismiss },
				autoDismissAfter: 5000,
			};

			const { rerender } = render(
				<ExpressSetupStepActions
					label="Next"
					noticeProps={ { ...noticeProps, id: 1 } }
				/>
			);

			act( () => {
				jest.advanceTimersByTime( 4000 );
			} );

			rerender(
				<ExpressSetupStepActions
					label="Next"
					noticeProps={ { ...noticeProps, id: 2 } }
				/>
			);

			act( () => {
				jest.advanceTimersByTime( 4000 );
			} );

			expect( onDismiss ).not.toHaveBeenCalled();

			act( () => {
				jest.advanceTimersByTime( 1000 );
			} );

			expect( onDismiss ).toHaveBeenCalledTimes( 1 );

			jest.useRealTimers();
		} );
	} );
} );
