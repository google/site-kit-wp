/**
 * Reader Revenue Manager express setup step link tests.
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
import { mockLocation } from '@tests/js/mock-browser-utils';
import { fireEvent, render } from '@tests/js/test-utils';
import ExpressSetupStepLink from './ExpressSetupStepLink';

const mockTrackEvent = jest.fn();

jest.mock(
	'@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks/useExpressSetupTrackEvent',
	() => ( {
		__esModule: true,
		default: () => mockTrackEvent,
	} )
);

describe( 'ExpressSetupStepLink', () => {
	mockLocation();

	beforeEach( () => {
		mockTrackEvent.mockClear();

		global.location.href =
			'http://example.com/?cta=survey&step=setup-complete';
	} );

	it( 'passes its other props to the link', () => {
		const { getByRole } = render(
			<ExpressSetupStepLink
				href="https://example.com/help"
				eventName="click_contact_support_link"
				external
			>
				Contact support
			</ExpressSetupStepLink>
		);

		const link = getByRole( 'link', { name: /Contact support/ } );

		expect( link ).toHaveAttribute( 'href', 'https://example.com/help' );
		expect( link ).toHaveAttribute( 'target', '_blank' );
	} );

	it( 'does not track the event until the link is clicked', () => {
		render(
			<ExpressSetupStepLink
				href="https://example.com/help"
				eventName="click_contact_support_link"
			>
				Contact support
			</ExpressSetupStepLink>
		);

		expect( mockTrackEvent ).not.toHaveBeenCalled();
	} );

	it( 'tracks the given event with the current step as its label', () => {
		const { getByRole } = render(
			<ExpressSetupStepLink
				href="https://example.com/help"
				eventName="click_contact_support_link"
			>
				Contact support
			</ExpressSetupStepLink>
		);

		const link = getByRole( 'link', { name: 'Contact support' } );

		// jsdom can't navigate, so keep the click from trying to.
		link.addEventListener( 'click', ( event ) => event.preventDefault() );

		fireEvent.click( link );

		expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'click_contact_support_link',
			'setup-complete'
		);
	} );

	it( 'calls the given click handler after tracking the event', () => {
		const onClick = jest.fn( () => {
			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		} );

		const { getByRole } = render(
			<ExpressSetupStepLink
				href="https://example.com/help"
				eventName="click_contact_support_link"
				onClick={ onClick }
			>
				Contact support
			</ExpressSetupStepLink>
		);

		const link = getByRole( 'link', { name: 'Contact support' } );

		// jsdom can't navigate, so keep the click from trying to.
		link.addEventListener( 'click', ( event ) => event.preventDefault() );

		fireEvent.click( link );

		expect( onClick ).toHaveBeenCalledTimes( 1 );
		expect( onClick ).toHaveBeenCalledWith(
			expect.objectContaining( { type: 'click' } )
		);
	} );
} );
