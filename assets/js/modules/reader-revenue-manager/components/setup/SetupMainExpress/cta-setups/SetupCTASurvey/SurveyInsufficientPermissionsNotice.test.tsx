/**
 * `SurveyInsufficientPermissionsNotice` component tests.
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
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	createTestRegistry,
	fireEvent,
	provideSiteInfo,
	render,
} from '@tests/js/test-utils';
import SurveyInsufficientPermissionsNotice from './SurveyInsufficientPermissionsNotice';

describe( 'SurveyInsufficientPermissionsNotice', () => {
	mockLocation();

	let registry: WPDataRegistry;

	beforeEach( () => {
		registry = createTestRegistry();
		provideSiteInfo( registry );
	} );

	it( 'renders the title, the text and the troubleshooting link', () => {
		const { getByRole, getByText } = render(
			<SurveyInsufficientPermissionsNotice />,
			{ registry }
		);

		expect(
			getByText(
				'We were unable to configure your Google Analytics account settings for your survey due to insufficient permissions'
			)
		).toBeInTheDocument();
		expect(
			getByText(
				/This step is required before you can set up your survey/
			)
		).toBeInTheDocument();
		expect( getByRole( 'link', { name: /get help/ } ) ).toHaveAttribute(
			'href',
			expect.stringContaining(
				'error_id=analytics-4_insufficient_permissions'
			)
		);
	} );

	it( 'returns to the dashboard from the "Return to dashboard" button', () => {
		const { getByRole } = render( <SurveyInsufficientPermissionsNotice />, {
			registry,
		} );

		fireEvent.click(
			getByRole( 'button', { name: 'Return to dashboard' } )
		);

		expect( global.location.assign ).toHaveBeenCalledWith(
			'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard'
		);
	} );
} );
