/**
 * `SurveyAnalyticsRequiredNotice` component tests.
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
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { PERMISSION_MANAGE_OPTIONS } from '@/js/googlesitekit/datastore/user/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	createTestRegistry,
	fireEvent,
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	render,
	waitFor,
} from '@tests/js/test-utils';
import SurveyAnalyticsRequiredNotice from './SurveyAnalyticsRequiredNotice';

const moduleActivationEndpoint = new RegExp(
	'^/google-site-kit/v1/core/modules/data/activation'
);

describe( 'SurveyAnalyticsRequiredNotice', () => {
	mockLocation();

	let registry: WPDataRegistry;

	function setUpRegistry(
		active: boolean,
		capabilities: Record< string, boolean > = {}
	) {
		registry = createTestRegistry();
		provideSiteInfo( registry );
		provideUserAuthentication( registry );
		provideUserCapabilities( registry, capabilities );
		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, active, connected: false },
		] );
		provideModuleRegistrations( registry );
	}

	it( 'renders the title, the text and the "Connect Analytics" button', () => {
		setUpRegistry( false );

		const { getByRole, getByText } = render(
			<SurveyAnalyticsRequiredNotice />,
			{ registry }
		);

		expect(
			getByText( 'Google Analytics is required to set up a survey' )
		).toBeInTheDocument();
		expect(
			getByText(
				'Survey responses are recorded in Google Analytics. Connect Google Analytics to continue.'
			)
		).toBeInTheDocument();
		expect(
			getByRole( 'button', { name: 'Connect Analytics' } )
		).toBeInTheDocument();
	} );

	it( 'activates Analytics when it is inactive, and shows the button in progress', async () => {
		setUpRegistry( false );

		// Holds the activation open, so the button stays in progress.
		fetchMock.postOnce( moduleActivationEndpoint, new Promise( () => {} ) );

		const { getByRole } = render( <SurveyAnalyticsRequiredNotice />, {
			registry,
		} );

		const button = getByRole( 'button', { name: 'Connect Analytics' } );

		fireEvent.click( button );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetched( moduleActivationEndpoint, {
				body: {
					data: { slug: MODULE_SLUG_ANALYTICS_4, active: true },
				},
			} );
		} );

		expect( button ).toBeDisabled();
		expect( button ).toHaveClass(
			'googlesitekit-notice__cta--spinner__running'
		);
	} );

	it( 'opens the Analytics setup without activating it when it is active but not connected', async () => {
		setUpRegistry( true );

		const { getByRole, waitForRegistry } = render(
			<SurveyAnalyticsRequiredNotice />,
			{ registry }
		);

		await waitForRegistry();

		fireEvent.click( getByRole( 'button', { name: 'Connect Analytics' } ) );

		await waitFor( () => {
			expect( global.location.assign ).toHaveBeenCalledWith(
				expect.stringContaining( `slug=${ MODULE_SLUG_ANALYTICS_4 }` )
			);
		} );

		expect( fetchMock ).not.toHaveFetched( moduleActivationEndpoint );
	} );

	it.each( [
		[ 'inactive', false ],
		[ 'active but not connected', true ],
	] )(
		'disables the button when Analytics is %s and the user cannot manage options',
		( _, active ) => {
			setUpRegistry( active, { [ PERMISSION_MANAGE_OPTIONS ]: false } );

			const { getByRole } = render( <SurveyAnalyticsRequiredNotice />, {
				registry,
			} );

			const button = getByRole( 'button', { name: 'Connect Analytics' } );

			expect( button ).toBeDisabled();

			fireEvent.click( button );

			expect( fetchMock ).not.toHaveFetched( moduleActivationEndpoint );
			expect( global.location.assign ).not.toHaveBeenCalled();
		}
	);
} );
