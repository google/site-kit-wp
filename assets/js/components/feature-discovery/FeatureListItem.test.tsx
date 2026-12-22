/**
 * FeatureListItem component tests.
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
import type { ComponentType } from 'react';

/**
 * WordPress dependencies
 */
import { lazy } from '@wordpress/element';

/**
 * Internal dependencies
 */
import {
	CORE_FEATURE_DISCOVERY,
	FEATURE_SETUP_TYPES,
	SUCCEEDED_FEATURES_UI_KEY,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { provideFeatures } from '@/js/googlesitekit/datastore/feature-discovery/test-utils';
import type { FeatureSetup } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideModules,
	render,
	waitFor,
} from '@tests/js/test-utils';
import { FEATURE_DISCOVERY_SETUP_REQUEST_KEY } from './constants';
import FeatureListItem from './FeatureListItem';

// Wrapped in a function, as the catalog's state freezes what it stores, which
// would stop React from resolving a bare lazy component.
function lazyComponent(
	load: () => Promise< { default: ComponentType< any > } > // eslint-disable-line @typescript-eslint/no-explicit-any
) {
	const Lazy = lazy( load );

	return ( props: Record< string, unknown > ) => <Lazy { ...props } />;
}

const SETUP_ERROR = {
	code: 'activation_failed',
	message: 'Could not activate service.',
	data: { status: 500 },
};

describe( 'FeatureListItem', () => {
	function setupRegistryWithSetupFlowFeature() {
		const registry = createTestRegistry();

		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetExpirableItems( {} );
		registry
			.dispatch( CORE_USER )
			.receiveInitialSiteKitVersion( '1.186.0' );

		provideFeatures( registry, [
			{
				slug: 'test-feature',
				title: 'Analytics',
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					ctaLabel: 'Set up now',
				},
			},
		] );

		return registry;
	}

	it.each( [
		[ 'whats-new tab context', 'googlesitekit-whats-new__list' ],
		[ 'all-services tab context', 'googlesitekit-all-services-tab__grid' ],
	] )(
		'shows a setup error notice in place of the card for %s',
		async ( _, wrapperClassName ) => {
			const registry = setupRegistryWithSetupFlowFeature();

			registry
				.dispatch( CORE_FEATURE_DISCOVERY )
				.setErrorForAction( SETUP_ERROR, 'setupFeature', [
					'test-feature',
				] );

			const { getByRole, getByText, queryByRole } = render(
				<div className={ wrapperClassName }>
					<FeatureListItem slug="test-feature" hideUnreadDot />
				</div>,
				{ registry }
			);

			await waitFor( () =>
				expect(
					getByText( 'Analytics setup failed' )
				).toBeInTheDocument()
			);

			expect(
				getByRole( 'button', { name: 'Retry' } )
			).toBeInTheDocument();
			expect(
				queryByRole( 'button', { name: 'Set up now' } )
			).not.toBeInTheDocument();
		}
	);

	it( 'should retry the same setup when Retry is clicked', async () => {
		const registry = setupRegistryWithSetupFlowFeature();

		registry
			.dispatch( CORE_FEATURE_DISCOVERY )
			.setErrorForAction( SETUP_ERROR, 'setupFeature', [
				'test-feature',
			] );

		const setupFeature = jest
			.spyOn(
				registry.dispatch( CORE_FEATURE_DISCOVERY ),
				'setupFeature'
			)
			.mockResolvedValue( undefined );

		const { getByRole, getByText } = render(
			<FeatureListItem slug="test-feature" hideUnreadDot />,
			{ registry }
		);

		await waitFor( () =>
			expect( getByText( 'Analytics setup failed' ) ).toBeInTheDocument()
		);

		fireEvent.click( getByRole( 'button', { name: 'Retry' } ) );

		await waitFor( () => {
			expect( setupFeature ).toHaveBeenCalledWith( 'test-feature' );
		} );
	} );

	it( 'should restore the card to its pre-setup state when Got it is clicked', async () => {
		const registry = setupRegistryWithSetupFlowFeature();

		registry
			.dispatch( CORE_FEATURE_DISCOVERY )
			.setErrorForAction( SETUP_ERROR, 'setupFeature', [
				'test-feature',
			] );

		const { getByRole, getByText, queryByText } = render(
			<FeatureListItem slug="test-feature" hideUnreadDot />,
			{ registry }
		);

		await waitFor( () =>
			expect( getByText( 'Analytics setup failed' ) ).toBeInTheDocument()
		);

		fireEvent.click( getByRole( 'button', { name: 'Got it' } ) );

		await waitFor( () => {
			expect(
				queryByText( 'Analytics setup failed' )
			).not.toBeInTheDocument();
		} );

		expect(
			getByRole( 'button', { name: 'Set up now' } )
		).toBeInTheDocument();
	} );

	it( 'should show setup errors already in the store, matching the detail panel setup path', () => {
		const registry = setupRegistryWithSetupFlowFeature();

		registry
			.dispatch( CORE_FEATURE_DISCOVERY )
			.setErrorForAction( SETUP_ERROR, 'setupFeature', [
				'test-feature',
			] );

		const { getByText, queryByRole } = render(
			<FeatureListItem slug="test-feature" hideUnreadDot />,
			{ registry }
		);

		expect( getByText( 'Analytics setup failed' ) ).toBeInTheDocument();
		expect(
			queryByRole( 'button', { name: 'Set up now' } )
		).not.toBeInTheDocument();
	} );

	it( 'should keep the notice and Retry spinner visible while setup is still running', async () => {
		const registry = createTestRegistry();

		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
		registry.dispatch( CORE_USER ).receiveGetExpirableItems( {} );
		registry
			.dispatch( CORE_USER )
			.receiveInitialSiteKitVersion( '1.186.0' );

		provideModules( registry, [
			{ slug: 'test-module', name: 'Test module', active: false },
		] );
		fetchMock.get(
			new RegExp( '^/google-site-kit/v1/core/modules/data/list' ),
			{ body: [ { slug: 'test-module', active: true, connected: true } ] }
		);

		provideFeatures( registry, [
			{
				slug: 'test-feature',
				title: 'Analytics',
				setup: {
					type: FEATURE_SETUP_TYPES.SETUP_FLOW,
					ctaLabel: 'Set up now',
					moduleSlug: 'test-module',
				},
			},
		] );

		registry
			.dispatch( CORE_FEATURE_DISCOVERY )
			.setErrorForAction( SETUP_ERROR, 'setupFeature', [
				'test-feature',
			] );

		let resolveActivation!: ( value: unknown ) => void;
		const activationPromise = new Promise( ( resolve ) => {
			resolveActivation = resolve;
		} );

		jest.spyOn(
			registry.dispatch( CORE_MODULES ),
			'activateModule'
		).mockReturnValue( activationPromise );

		const { getByRole, getByText, queryByText } = render(
			<FeatureListItem slug="test-feature" hideUnreadDot />,
			{ registry }
		);

		await waitFor( () => {
			expect( getByText( 'Analytics setup failed' ) ).toBeInTheDocument();
		} );

		const retryButton = getByRole( 'button', { name: 'Retry' } );
		fireEvent.click( retryButton );

		await waitFor( () => {
			expect( getByText( 'Analytics setup failed' ) ).toBeInTheDocument();
			expect( retryButton ).toHaveClass(
				'googlesitekit-notice__cta--spinner__running'
			);
		} );

		resolveActivation( {
			response: {
				success: true,
				moduleReauthURL: 'http://example.com/reauth',
			},
		} );

		await waitFor( () => {
			expect(
				queryByText( 'Analytics setup failed' )
			).not.toBeInTheDocument();
		} );
	} );
	describe( 'with a bespoke setup component', () => {
		function setupRegistryWithBespokeFeature(
			SetupComponent: FeatureSetup[ 'SetupComponent' ]
		) {
			const registry = createTestRegistry();

			registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
			registry.dispatch( CORE_USER ).receiveGetExpirableItems( {} );
			registry
				.dispatch( CORE_USER )
				.receiveInitialSiteKitVersion( '1.186.0' );

			provideFeatures( registry, [
				{
					slug: 'test-feature',
					title: 'Visitor groups',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						ctaLabel: 'Enable visitor groups',
						SetupComponent,
					},
				},
			] );

			return registry;
		}

		it( 'should render the feature’s setup component in place of the default card', async () => {
			const registry = setupRegistryWithBespokeFeature(
				lazyComponent( () =>
					Promise.resolve( {
						default: () => <div>Bespoke setup</div>,
					} )
				)
			);

			const { findByText } = render(
				<FeatureListItem slug="test-feature" hideUnreadDot />,
				{ registry }
			);

			expect( await findByText( 'Bespoke setup' ) ).toBeInTheDocument();
		} );

		it( 'should show the card with a busy CTA labelled for the card while the setup component loads', async () => {
			let resolveComponent!: ( module: {
				default: () => JSX.Element;
			} ) => void;
			const registry = setupRegistryWithBespokeFeature(
				lazyComponent(
					() =>
						new Promise( ( resolve ) => {
							resolveComponent = resolve;
						} )
				)
			);

			const { findByRole, findByText, getByRole, queryByRole } = render(
				<FeatureListItem slug="test-feature" hideUnreadDot />,
				{ registry }
			);

			const cta = await findByRole( 'button', { name: 'Set up now' } );
			expect( cta ).toBeDisabled();
			expect(
				queryByRole( 'button', { name: 'Enable visitor groups' } )
			).not.toBeInTheDocument();

			resolveComponent( { default: () => <div>Bespoke setup</div> } );

			expect( await findByText( 'Bespoke setup' ) ).toBeInTheDocument();
			expect( () =>
				getByRole( 'button', { name: 'Set up now' } )
			).toThrow();
		} );

		it( 'should tell the setup component when its setup was requested, and clear the request once handled', async () => {
			const registry = setupRegistryWithBespokeFeature(
				lazyComponent( () =>
					Promise.resolve( {
						default: ( {
							isSetupRequested,
							onSetupRequestHandled,
						}: Record< string, unknown > ) => (
							<button
								onClick={ onSetupRequestHandled as () => void }
							>
								{ isSetupRequested ? 'Requested' : 'Idle' }
							</button>
						),
					} )
				)
			);

			registry
				.dispatch( CORE_UI )
				.setValue(
					FEATURE_DISCOVERY_SETUP_REQUEST_KEY,
					'test-feature'
				);

			const { findByRole } = render(
				<FeatureListItem slug="test-feature" hideUnreadDot />,
				{ registry }
			);

			fireEvent.click(
				await findByRole( 'button', { name: 'Requested' } )
			);

			await waitFor( () => {
				expect(
					registry
						.select( CORE_UI )
						.getValue( FEATURE_DISCOVERY_SETUP_REQUEST_KEY )
				).toBeUndefined();
			} );
			expect(
				await findByRole( 'button', { name: 'Idle' } )
			).toBeInTheDocument();
		} );
	} );

	it( 'should render the default card for a feature without a setup component', () => {
		const registry = setupRegistryWithSetupFlowFeature();

		const { getByRole } = render(
			<FeatureListItem slug="test-feature" hideUnreadDot />,
			{ registry }
		);

		expect(
			getByRole( 'button', { name: 'Set up now' } )
		).toBeInTheDocument();
	} );

	describe( 'in-progress highlight', () => {
		function setupRegistryWithInProgressFeature( isInProgress: boolean ) {
			const registry = setupRegistryWithSetupFlowFeature();

			provideFeatures( registry, [
				{
					slug: 'in-progress-feature',
					title: 'Newsletter',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						ctaLabel: 'Set up now',
						isInProgress: () => isInProgress,
					},
				},
			] );

			return registry;
		}

		it( 'should add the in-progress class to the item of an in-progress feature', () => {
			const registry = setupRegistryWithInProgressFeature( true );

			const { container } = render(
				<FeatureListItem slug="in-progress-feature" hideUnreadDot />,
				{ registry }
			);

			expect( container.firstChild ).toHaveClass(
				'googlesitekit-feature-list-item',
				'googlesitekit-feature-list-item--in-progress'
			);
		} );

		it( 'should not add the in-progress class when the feature is not in progress', () => {
			const registry = setupRegistryWithInProgressFeature( false );

			const { container } = render(
				<FeatureListItem slug="in-progress-feature" hideUnreadDot />,
				{ registry }
			);

			expect( container.firstChild ).toHaveClass(
				'googlesitekit-feature-list-item'
			);
			expect( container.firstChild ).not.toHaveClass(
				'googlesitekit-feature-list-item--in-progress'
			);
		} );

		it( 'should not add the in-progress class while a setup error notice replaces the card', () => {
			const registry = setupRegistryWithInProgressFeature( true );

			registry
				.dispatch( CORE_FEATURE_DISCOVERY )
				.setErrorForAction( SETUP_ERROR, 'setupFeature', [
					'in-progress-feature',
				] );

			const { container } = render(
				<FeatureListItem slug="in-progress-feature" hideUnreadDot />,
				{ registry }
			);

			expect( container.firstChild ).not.toHaveClass(
				'googlesitekit-feature-list-item--in-progress'
			);
		} );
	} );

	describe( 'success notice', () => {
		const CONNECTED_KEY = 'test-feature-connected';

		function setupRegistryWithSucceedingFeature() {
			const registry = createTestRegistry();

			registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );
			registry.dispatch( CORE_USER ).receiveGetExpirableItems( {} );
			registry
				.dispatch( CORE_USER )
				.receiveInitialSiteKitVersion( '1.186.0' );

			provideFeatures( registry, [
				{
					slug: 'test-feature',
					title: 'Analytics',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						ctaLabel: 'Set up now',
						isEnabled: ( select ) =>
							select( CORE_UI ).getValue( CONNECTED_KEY ) ===
							true,
					},
					successNotice: { title: 'Success! Analytics is set up' },
				},
			] );

			return registry;
		}

		it( 'should render the feature card while the feature is not connected', () => {
			const registry = setupRegistryWithSucceedingFeature();

			const { getByRole, queryByText } = render(
				<FeatureListItem slug="test-feature" hideUnreadDot />,
				{ registry }
			);

			expect(
				getByRole( 'button', { name: 'Set up now' } )
			).toBeInTheDocument();
			expect(
				queryByText( 'Success! Analytics is set up' )
			).not.toBeInTheDocument();
		} );

		it( 'should render the success notice in place of the card once the feature is connected', () => {
			const registry = setupRegistryWithSucceedingFeature();

			const { getByText, queryByRole } = render(
				<FeatureListItem slug="test-feature" hideUnreadDot />,
				{ registry }
			);

			act( () => {
				registry.dispatch( CORE_UI ).setValue( CONNECTED_KEY, true );
			} );

			expect(
				getByText( 'Success! Analytics is set up' )
			).toBeInTheDocument();
			expect(
				queryByRole( 'button', { name: 'Set up now' } )
			).not.toBeInTheDocument();
		} );

		it( 'should clear the feature from the succeeded features when the notice is dismissed', () => {
			const registry = setupRegistryWithSucceedingFeature();

			registry.dispatch( CORE_UI ).setValues( {
				[ CONNECTED_KEY ]: true,
				[ SUCCEEDED_FEATURES_UI_KEY ]: [
					'other-feature',
					'test-feature',
				],
			} );

			const { getByRole } = render(
				<FeatureListItem slug="test-feature" hideUnreadDot />,
				{ registry }
			);

			fireEvent.click( getByRole( 'button', { name: 'Got it' } ) );

			expect(
				registry.select( CORE_UI ).getValue( SUCCEEDED_FEATURES_UI_KEY )
			).toEqual( [ 'other-feature' ] );
		} );
	} );
} );
