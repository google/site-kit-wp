/**
 * Reader Revenue Manager StepSetupComplete component tests.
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
import { deleteItem } from '@/js/googlesitekit/api/cache';
import {
	FEATURE_DISCOVERY_SETUP_CACHE_KEY,
	setPendingSetup,
} from '@/js/googlesitekit/feature-discovery/pending-setup';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideSiteInfo,
	render,
	waitFor,
} from '@tests/js/test-utils';
import StepSetupComplete from './StepSetupComplete';

describe( 'StepSetupComplete', () => {
	mockLocation();

	let registry: Registry;
	let onComplete: jest.Mock;

	const dashboardURL =
		'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard';

	beforeEach( () => {
		registry = createTestRegistry();
		provideSiteInfo( registry );

		onComplete = jest.fn();

		global.location.href = 'http://example.com/';
	} );

	it( 'renders the default title for the default express setup', () => {
		const { getByText, queryByText } = render(
			<StepSetupComplete onComplete={ onComplete } />,
			{
				registry,
			}
		);

		expect(
			getByText( 'Reader Revenue Manager is set up' )
		).toBeInTheDocument();
		expect(
			queryByText( 'What to know about your new CTA:' )
		).not.toBeInTheDocument();
	} );

	it( 'renders a custom title and CTA-specific content', () => {
		global.location.href = 'http://example.com/?cta=newsletter-signup';

		const { getByText } = render(
			<StepSetupComplete
				onComplete={ onComplete }
				title="Your newsletter signup form is ready!"
			>
				<p>Newsletter CTA details</p>
			</StepSetupComplete>,
			{ registry }
		);

		expect(
			getByText( 'Your newsletter signup form is ready!' )
		).toBeInTheDocument();
		expect( getByText( 'Newsletter CTA details' ) ).toBeInTheDocument();
		expect(
			getByText( 'What to know about your new CTA:' )
		).toBeInTheDocument();
	} );

	it( 'renders the CTA details heading only when the `cta` query argument is present', () => {
		const { queryByText: queryWithoutCTA } = render(
			<StepSetupComplete onComplete={ onComplete }>
				<p>Newsletter CTA details</p>
			</StepSetupComplete>,
			{ registry }
		);

		expect(
			queryWithoutCTA( 'What to know about your new CTA:' )
		).not.toBeInTheDocument();

		global.location.href = 'http://example.com/?cta=newsletter-signup';

		const { getByText } = render(
			<StepSetupComplete onComplete={ onComplete }>
				<p>Newsletter CTA details</p>
			</StepSetupComplete>,
			{ registry }
		);

		expect(
			getByText( 'What to know about your new CTA:' )
		).toBeInTheDocument();
	} );

	it( 'does not render the CTA details heading without CTA-specific content', () => {
		global.location.href = 'http://example.com/?cta=newsletter-signup';

		const { queryByText } = render(
			<StepSetupComplete onComplete={ onComplete } />,
			{ registry }
		);

		expect(
			queryByText( 'What to know about your new CTA:' )
		).not.toBeInTheDocument();
	} );

	it( 'renders the secondary CTA when provided', () => {
		const { getByText } = render(
			<StepSetupComplete
				onComplete={ onComplete }
				secondaryCTA={ <button>View on your site</button> }
			/>,
			{ registry }
		);

		expect( getByText( 'View on your site' ) ).toBeInTheDocument();
	} );

	it( 'should complete the step and navigate to the Site Kit dashboard from the Return to dashboard button', async () => {
		const { getByRole } = render(
			<StepSetupComplete onComplete={ onComplete } />,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: /Return to dashboard/i } )
		);

		expect( onComplete ).toHaveBeenCalledTimes( 1 );

		await waitFor( () =>
			expect( global.location.assign ).toHaveBeenCalledWith(
				dashboardURL
			)
		);
	} );

	it( 'should wait for the step completion to settle before navigating to the dashboard', async () => {
		let settleCompletion: ( () => void ) | undefined;

		onComplete.mockReturnValue(
			new Promise< void >( ( resolve ) => {
				settleCompletion = resolve;
			} )
		);

		const { getByRole } = render(
			<StepSetupComplete onComplete={ onComplete } />,
			{ registry }
		);

		fireEvent.click(
			getByRole( 'button', { name: /Return to dashboard/i } )
		);

		await act( () => Promise.resolve() );

		expect( global.location.assign ).not.toHaveBeenCalled();

		act( () => {
			settleCompletion?.();
		} );

		await waitFor( () =>
			expect( global.location.assign ).toHaveBeenCalledWith(
				dashboardURL
			)
		);
	} );

	describe( 'when set up from the hub', () => {
		const hubURL =
			'http://example.com/wp-admin/admin.php?page=googlesitekit-features';

		afterEach( async () => {
			await deleteItem( FEATURE_DISCOVERY_SETUP_CACHE_KEY );
		} );

		it.each( [
			[ 'newsletter sign-up', 'newsletter-signup' ],
			[ 'survey', 'survey' ],
		] )(
			'should return to the hub when the %s setup was started there',
			async ( _, cta ) => {
				global.location.href = `http://example.com/?cta=${ cta }&featureDiscoverySetup=${ cta }`;
				await setPendingSetup( cta, '/whats-new' );

				const { findByRole, queryByRole } = render(
					<StepSetupComplete onComplete={ onComplete } />,
					{ registry }
				);

				fireEvent.click(
					await findByRole( 'button', {
						name: /Return to features page/i,
					} )
				);

				expect(
					queryByRole( 'button', { name: /Return to dashboard/i } )
				).not.toBeInTheDocument();

				await waitFor( () =>
					expect( global.location.assign ).toHaveBeenCalledWith(
						hubURL
					)
				);
				expect( global.location.assign ).toHaveBeenCalledTimes( 1 );
			}
		);

		it( 'should go to the dashboard when the URL does not mark the setup as launched from the hub', async () => {
			global.location.href = 'http://example.com/?cta=newsletter-signup';
			await setPendingSetup( 'newsletter-signup', '/whats-new' );

			const { findByRole } = render(
				<StepSetupComplete onComplete={ onComplete } />,
				{ registry }
			);

			fireEvent.click(
				await findByRole( 'button', { name: /Return to dashboard/i } )
			);

			await waitFor( () =>
				expect( global.location.assign ).toHaveBeenCalledWith(
					dashboardURL
				)
			);
		} );

		it( 'should go to the dashboard when there is no pending setup', async () => {
			global.location.href = 'http://example.com/?cta=newsletter-signup';

			const { getByRole } = render(
				<StepSetupComplete onComplete={ onComplete } />,
				{ registry }
			);

			fireEvent.click(
				getByRole( 'button', { name: /Return to dashboard/i } )
			);

			await waitFor( () =>
				expect( global.location.assign ).toHaveBeenCalledWith(
					dashboardURL
				)
			);
		} );
	} );
} );
