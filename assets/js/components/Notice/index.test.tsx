/**
 * Notice component tests.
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
import { fireEvent, render } from '@tests/js/test-utils';
import { NOTICE_TYPES } from './constants';
import Notice from '.';

describe( 'Notice', () => {
	it( 'should render the title and description in a status of its type', () => {
		const { getByRole, getByText } = render(
			<Notice
				title="Notice title"
				description="Notice description"
				type={ NOTICE_TYPES.WARNING }
			/>
		);

		expect( getByRole( 'status' ) ).toHaveClass(
			'googlesitekit-notice--warning'
		);

		expect( getByText( 'Notice title' ) ).toBeInTheDocument();
		expect( getByText( 'Notice description' ) ).toBeInTheDocument();
	} );

	it( 'should render the icon unless hideIcon is set', () => {
		const { container, rerender } = render( <Notice title="Notice" /> );

		expect(
			container.querySelector( '.googlesitekit-notice__icon' )
		).toBeInTheDocument();

		rerender( <Notice title="Notice" hideIcon /> );

		expect(
			container.querySelector( '.googlesitekit-notice__icon' )
		).not.toBeInTheDocument();
	} );

	it( 'should render no actions without an action', () => {
		const { container, queryByRole } = render(
			<Notice title="Notice" ctaButton={ { label: 'No action' } } />
		);

		expect( queryByRole( 'button' ) ).not.toBeInTheDocument();

		expect(
			container.querySelector( '.googlesitekit-notice__action' )
		).not.toBeInTheDocument();
	} );

	it( 'should call the dismiss button callback', () => {
		const onDismiss = jest.fn();

		const { getByRole } = render(
			<Notice
				title="Notice"
				dismissButton={ { label: 'Dismiss', onClick: onDismiss } }
			/>
		);

		fireEvent.click( getByRole( 'button', { name: 'Dismiss' } ) );

		expect( onDismiss ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should not submit a form the notice is in with the dismiss button', () => {
		const onDismiss = jest.fn();
		const onSubmit = jest.fn( ( event ) => event.preventDefault() );

		const { getByRole } = render(
			<form onSubmit={ onSubmit }>
				<Notice
					title="Notice"
					dismissButton={ { label: 'Dismiss', onClick: onDismiss } }
				/>
			</form>
		);

		const button = getByRole( 'button', { name: 'Dismiss' } );

		expect( button ).toHaveAttribute( 'type', 'button' );

		fireEvent.click( button );

		expect( onDismiss ).toHaveBeenCalledTimes( 1 );
		expect( onSubmit ).not.toHaveBeenCalled();
	} );

	describe( 'CTA button', () => {
		it( 'should call its callback', () => {
			const onClick = jest.fn();

			const { getByRole } = render(
				<Notice
					title="Notice"
					ctaButton={ { label: 'Retry', onClick } }
				/>
			);

			fireEvent.click( getByRole( 'button', { name: 'Retry' } ) );

			expect( onClick ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should not submit a form the notice is in', () => {
			const onClick = jest.fn();
			const onSubmit = jest.fn( ( event ) => event.preventDefault() );

			const { getByRole } = render(
				<form onSubmit={ onSubmit }>
					<Notice
						title="Notice"
						ctaButton={ { label: 'Retry', onClick } }
					/>
				</form>
			);

			const button = getByRole( 'button', { name: 'Retry' } );

			expect( button ).toHaveAttribute( 'type', 'button' );

			fireEvent.click( button );

			expect( onClick ).toHaveBeenCalledTimes( 1 );
			expect( onSubmit ).not.toHaveBeenCalled();
		} );

		it( 'should render a link, without a type, when it has an href', () => {
			const { getByRole } = render(
				<Notice
					title="Notice"
					ctaButton={ {
						label: 'Learn more',
						href: 'https://example.com/',
					} }
				/>
			);

			const link = getByRole( 'button', { name: 'Learn more' } );

			expect( link.tagName ).toBe( 'A' );
			expect( link ).toHaveAttribute( 'href', 'https://example.com/' );
			expect( link ).not.toHaveAttribute( 'type' );
		} );
	} );
} );
