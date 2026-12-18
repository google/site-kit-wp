/**
 * ActionLink tests.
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
import ActionLink, { ActionLinkProps } from './ActionLink';

describe( 'ActionLink', () => {
	it( 'should render as a button with the action link classes by default', () => {
		const { getByRole } = render( <ActionLink>Save draft</ActionLink> );

		const button = getByRole( 'button', { name: 'Save draft' } );

		expect( button.tagName ).toBe( 'BUTTON' );
		expect( button ).toHaveClass( 'mdc-button', 'mdc-button--action-link' );
		expect( button ).not.toHaveAttribute( 'role' );
		expect( button ).not.toHaveAttribute( 'target' );
		expect( button ).toHaveAttribute( 'type', 'button' );
	} );

	it( 'should let a button set its own type', () => {
		const { getByRole } = render(
			<ActionLink type="submit">Save draft</ActionLink>
		);

		expect( getByRole( 'button', { name: 'Save draft' } ) ).toHaveAttribute(
			'type',
			'submit'
		);
	} );

	it( 'should render as a link when href is provided', () => {
		const { getByRole } = render(
			<ActionLink href="https://example.com">Learn more</ActionLink>
		);

		const link = getByRole( 'link', { name: 'Learn more' } );

		expect( link.tagName ).toBe( 'A' );
		expect( link ).toHaveAttribute( 'href', 'https://example.com' );
		expect( link ).toHaveClass( 'mdc-button', 'mdc-button--action-link' );
		expect( link ).not.toHaveAttribute( 'role' );
		expect( link ).not.toHaveAttribute( 'target' );
		expect( link ).not.toHaveAttribute( 'type' );
	} );

	it( 'should pass link attributes through', () => {
		const { getByRole } = render(
			<ActionLink
				href="https://example.com"
				target="_blank"
				rel="noopener noreferrer"
			>
				Learn more
			</ActionLink>
		);

		const link = getByRole( 'link', { name: 'Learn more' } );

		expect( link ).toHaveAttribute( 'target', '_blank' );
		expect( link ).toHaveAttribute( 'rel', 'noopener noreferrer' );
	} );

	it( 'should render as a disabled button when disabled', () => {
		const { getByRole } = render(
			<ActionLink disabled>Save draft</ActionLink>
		);

		expect( getByRole( 'button', { name: 'Save draft' } ) ).toBeDisabled();
	} );

	describe( 'label', () => {
		it( 'should wrap the label in a medium label Typography element by default', () => {
			const { getByText } = render( <ActionLink>Save draft</ActionLink> );

			expect( getByText( 'Save draft' ) ).toHaveClass(
				'mdc-button__label',
				'googlesitekit-typography',
				'googlesitekit-typography--label',
				'googlesitekit-typography--medium'
			);
		} );

		it.each< [ string, ActionLinkProps[ 'size' ] ] >( [
			[ 'small', 'small' ],
			[ 'medium', 'medium' ],
		] )(
			'should use the %s label size for the %s size',
			( typographySize, size ) => {
				const { getByText } = render(
					<ActionLink size={ size }>Save draft</ActionLink>
				);

				expect( getByText( 'Save draft' ) ).toHaveClass(
					`googlesitekit-typography--${ typographySize }`
				);
			}
		);

		it( 'should render the label without children', () => {
			const { container } = render(
				<ActionLink icon={ <svg data-testid="icon" /> } />
			);

			const label = container.querySelector( '.mdc-button__label' );

			expect( label ).toBeInTheDocument();
			expect( label?.querySelector( 'svg' ) ).toBeInTheDocument();
		} );
	} );

	it.each< [ string, ActionLinkProps[ 'iconPosition' ], string[] ] >( [
		[ 'at the start by default', undefined, [ 'svg', '#text' ] ],
		[ 'at the start', 'start', [ 'svg', '#text' ] ],
		[ 'at the end', 'end', [ '#text', 'svg' ] ],
	] )(
		'should render the icon %s within the label',
		( _, iconPosition, expectedNodes ) => {
			const { getByRole } = render(
				<ActionLink
					icon={ <svg data-testid="icon" /> }
					iconPosition={ iconPosition }
				>
					Save draft
				</ActionLink>
			);

			const button = getByRole( 'button', { name: 'Save draft' } );

			expect( button.children ).toHaveLength( 1 );

			const label = button.children[ 0 ];

			expect( label ).toHaveClass( 'mdc-button__label' );

			expect(
				Array.from( label.childNodes ).map( ( node ) => node.nodeName )
			).toEqual( expectedNodes );
		}
	);

	describe( 'saving state', () => {
		it( 'should not render a progress indicator by default', () => {
			const { queryByRole } = render(
				<ActionLink>Save draft</ActionLink>
			);

			expect( queryByRole( 'progressbar' ) ).not.toBeInTheDocument();
		} );

		it.each<
			[
				string,
				Pick< ActionLinkProps, 'iconPosition' | 'spinnerPosition' >,
				string[]
			]
		>( [
			[
				'at the end by default',
				{},
				[ 'icon', 'Save draft', 'progressbar' ],
			],
			[
				'at the end',
				{ spinnerPosition: 'end' },
				[ 'icon', 'Save draft', 'progressbar' ],
			],
			[
				'at the start',
				{ spinnerPosition: 'start' },
				[ 'progressbar', 'icon', 'Save draft' ],
			],
			[
				'at the end after an end icon',
				{ iconPosition: 'end', spinnerPosition: 'end' },
				[ 'Save draft', 'icon', 'progressbar' ],
			],
			[
				'at the start before an end icon',
				{ iconPosition: 'end', spinnerPosition: 'start' },
				[ 'progressbar', 'Save draft', 'icon' ],
			],
		] )(
			'should render the progress indicator %s within the label',
			( _, props, expectedOrder ) => {
				const { getByRole } = render(
					<ActionLink
						icon={ <svg data-testid="icon" /> }
						isSaving
						{ ...props }
					>
						Save draft
					</ActionLink>
				);

				const label = getByRole( 'button', { name: 'Save draft' } )
					.children[ 0 ];

				expect( label ).toHaveClass( 'mdc-button__label' );

				expect(
					Array.from( label.childNodes ).map( ( node ) => {
						if ( node.nodeType === Node.TEXT_NODE ) {
							return node.textContent;
						}

						const element = node as Element;

						return (
							element.getAttribute( 'role' ) ||
							element.getAttribute( 'data-testid' )
						);
					} )
				).toEqual( expectedOrder );
			}
		);

		it( 'should not render a progress indicator for spinnerPosition when not saving', () => {
			const { queryByRole } = render(
				<ActionLink spinnerPosition="start">Save draft</ActionLink>
			);

			expect( queryByRole( 'progressbar' ) ).not.toBeInTheDocument();
		} );
	} );

	it.each< [ string, ActionLinkProps, string ] >( [
		[
			'the destructive variant',
			{ variant: 'destructive' },
			'mdc-button--destructive-link',
		],
		[ 'the small size', { size: 'small' }, 'mdc-button--small-link' ],
		[ 'the medium size', { size: 'medium' }, 'mdc-button--medium-link' ],
	] )( 'should apply the class for %s', ( _, props, className ) => {
		const { getByRole } = render(
			<ActionLink { ...props }>Save draft</ActionLink>
		);

		expect( getByRole( 'button', { name: 'Save draft' } ) ).toHaveClass(
			className
		);
	} );

	it( 'should not apply variant or size classes by default', () => {
		const { getByRole } = render( <ActionLink>Save draft</ActionLink> );

		const button = getByRole( 'button', { name: 'Save draft' } );

		expect( button.className ).not.toMatch(
			/mdc-button--(destructive|small|medium)-link/
		);
	} );

	it( 'should pass through additional props', () => {
		const onClick = jest.fn();

		const { getByRole } = render(
			<ActionLink
				onClick={ onClick }
				type="button"
				data-test="value"
				style={ { marginTop: '4px' } }
			>
				Save draft
			</ActionLink>
		);

		const button = getByRole( 'button', { name: 'Save draft' } );

		fireEvent.click( button );

		expect( onClick ).toHaveBeenCalledTimes( 1 );
		expect( button ).toHaveAttribute( 'type', 'button' );
		expect( button ).toHaveAttribute( 'data-test', 'value' );
		expect( button ).toHaveStyle( { marginTop: '4px' } );
	} );
} );
