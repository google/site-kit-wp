/**
 * BannerModal component tests.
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
import BannerModal from './index';

function Graphic() {
	return <svg />;
}

describe( 'BannerModal', () => {
	let onClose: jest.Mock;
	let onConfirm: jest.Mock;
	let onDismiss: jest.Mock;

	beforeEach( () => {
		jest.useFakeTimers();

		onClose = jest.fn();
		onConfirm = jest.fn();
		onDismiss = jest.fn();
	} );

	afterEach( () => {
		jest.useRealTimers();
	} );

	function getBannerModal( inProgress?: boolean ) {
		return (
			<BannerModal
				Graphic={ Graphic }
				onView={ () => {} }
				onClose={ onClose }
				title="Title"
				description={ <a href="#learn-more">Learn more</a> }
				ctaButton={ {
					label: 'Show me',
					onClick: onConfirm,
					inProgress,
				} }
				dismissButton={ { onClick: onDismiss } }
			/>
		);
	}

	function renderBannerModal() {
		return render( getBannerModal() );
	}

	/**
	 * Renders the modal, then sets its CTA in progress, the way a CTA's
	 * action starts after a click.
	 *
	 * @since n.e.x.t
	 *
	 * @return The render result.
	 */
	function renderBannerModalInProgress() {
		const result = render( getBannerModal() );
		result.rerender( getBannerModal( true ) );
		return result;
	}

	function pressEscape() {
		fireEvent.keyDown( document, { key: 'Escape', keyCode: 27 } );

		// The dialog calls `onClose` once its closing animation ends.
		act( () => {
			jest.runAllTimers();
		} );
	}

	it( 'shows the buttons enabled and without a spinner by default', () => {
		const { getByRole } = renderBannerModal();

		const ctaButton = getByRole( 'button', { name: 'Show me' } );
		expect( ctaButton ).toBeEnabled();
		expect( ctaButton ).not.toHaveClass(
			'googlesitekit-button-icon--spinner__running'
		);
		expect( getByRole( 'button', { name: 'Maybe later' } ) ).toBeEnabled();
		expect( getByRole( 'button', { name: 'Close' } ) ).toBeEnabled();

		fireEvent.click( ctaButton );
		expect( onConfirm ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'closes on the Escape key by default', () => {
		renderBannerModal();

		pressEscape();

		expect( onClose ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'shows a spinner on the CTA and disables the buttons while the CTA is in progress', () => {
		const { getByRole } = renderBannerModalInProgress();

		const ctaButton = getByRole( 'button', { name: 'Show me' } );
		expect( ctaButton ).toBeDisabled();
		expect( ctaButton ).toHaveClass(
			'googlesitekit-button-icon--spinner__running'
		);
		expect( getByRole( 'progressbar' ) ).toBeInTheDocument();
		expect( getByRole( 'button', { name: 'Maybe later' } ) ).toBeDisabled();
		expect( getByRole( 'button', { name: 'Close' } ) ).toBeDisabled();

		fireEvent.click( ctaButton );
		fireEvent.click( getByRole( 'button', { name: 'Maybe later' } ) );
		fireEvent.click( getByRole( 'button', { name: 'Close' } ) );

		expect( onConfirm ).not.toHaveBeenCalled();
		expect( onDismiss ).not.toHaveBeenCalled();
		expect( onClose ).not.toHaveBeenCalled();
	} );

	it( 'does not close on the Escape key while the CTA is in progress', () => {
		renderBannerModalInProgress();

		pressEscape();

		expect( onClose ).not.toHaveBeenCalled();
	} );
} );
