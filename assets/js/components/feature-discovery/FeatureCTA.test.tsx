/**
 * FeatureCTA component tests.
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
import {
	FDH_OPENED_WITH_INTERACTION_SURVEY_TRIGGER_ID,
	FEATURE_DETAIL_PANEL_FEATURE_SLUG_KEY,
} from '@/js/components/feature-discovery/constants';
import { Registry, Select } from '@/js/googlesitekit-data';
import {
	CORE_FEATURE_DISCOVERY,
	FEATURE_CATEGORIES,
	FEATURE_EFFORTS,
	FEATURE_SETUP_TYPES,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { provideFeatures } from '@/js/googlesitekit/datastore/feature-discovery/test-utils';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import {
	CORE_USER,
	SURVEY_TRIGGER_MAX_TTL,
} from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import * as tracking from '@/js/util/tracking';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	surveyTriggerEndpoint,
	waitForSurveyTrigger,
} from '@tests/js/mock-survey-endpoints';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
	render,
	waitFor,
} from '@tests/js/test-utils';
import FeatureCTA from './FeatureCTA';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'FeatureCTA', () => {
	mockLocation();

	let registry: Registry;

	afterEach( () => {
		mockTrackEvent.mockClear();
	} );

	beforeEach( () => {
		// The mocked location has no hash, which the hub's current tab is read from.
		global.location.hash = '';

		registry = createTestRegistry() as Registry;

		provideSiteInfo( registry );
		provideUserAuthentication( registry );
		provideUserCapabilities( registry );
		provideModules( registry, [
			{ slug: MODULE_SLUG_ANALYTICS_4, name: 'Analytics' },
		] );

		registry.dispatch( CORE_USER ).receiveGetSurveyTimeouts( [] );
	} );

	it( 'should label the button from the feature’s catalog entry', () => {
		provideFeatures( registry, [
			{
				slug: 'test-feature',
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					ctaLabel: 'Try it now',
				},
			},
		] );

		const { getByRole } = render(
			<FeatureCTA gaEventCategory="test_category" slug="test-feature" />,
			{
				registry,
			}
		);

		expect(
			getByRole( 'button', { name: 'Try it now' } )
		).toBeInTheDocument();
	} );

	it( 'should render nothing for a feature that is not registered', () => {
		const { queryByRole } = render(
			<FeatureCTA
				gaEventCategory="test_category"
				slug="absent-feature"
			/>,
			{
				registry,
			}
		);

		expect( queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );

	it( 'should render nothing for a feature whose entry carries no CTA label', () => {
		// Not `provideFeatures`, which supplies a default label.
		registry
			.dispatch( CORE_FEATURE_DISCOVERY )
			.registerFeature( 'test-feature', {
				title: 'Test feature',
				shortDescription: 'Test feature description.',
				effort: FEATURE_EFFORTS.LOW,
				goalCategories: [ FEATURE_CATEGORIES.AUDIENCE ],
				addedInVersion: '1.186.0',
				setup: { type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE },
			} );

		const { queryByRole } = render(
			<FeatureCTA gaEventCategory="test_category" slug="test-feature" />,
			{
				registry,
			}
		);

		expect( queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );

	it( 'should apply the tertiary button style when isFeatureCardCTA is set', () => {
		provideFeatures( registry, [ { slug: 'test-feature' } ] );

		const { getByRole } = render(
			<FeatureCTA
				gaEventCategory="test_category"
				slug="test-feature"
				isFeatureCardCTA
			/>,
			{ registry }
		);

		expect( getByRole( 'button', { name: 'Set up now' } ) ).toHaveClass(
			'mdc-button--tertiary'
		);
	} );

	it( 'should show the card label instead of the feature’s CTA label when isFeatureCardCTA is set', () => {
		provideFeatures( registry, [
			{
				slug: 'test-feature',
				setup: {
					type: FEATURE_SETUP_TYPES.SETUP_FLOW,
					ctaLabel: 'Set up Analytics',
				},
			},
		] );

		const { getByRole, queryByRole } = render(
			<FeatureCTA
				gaEventCategory="test_category"
				slug="test-feature"
				isFeatureCardCTA
			/>,
			{ registry }
		);

		expect(
			getByRole( 'button', { name: 'Set up now' } )
		).toBeInTheDocument();

		expect(
			queryByRole( 'button', { name: 'Set up Analytics' } )
		).not.toBeInTheDocument();
	} );

	it( 'should show the feature’s CTA label when isFeatureCardCTA is not set', () => {
		provideFeatures( registry, [
			{
				slug: 'test-feature',
				setup: {
					type: FEATURE_SETUP_TYPES.SETUP_FLOW,
					ctaLabel: 'Set up Analytics',
				},
			},
		] );

		const { getByRole, queryByRole } = render(
			<FeatureCTA gaEventCategory="test_category" slug="test-feature" />,
			{ registry }
		);

		expect(
			getByRole( 'button', { name: 'Set up Analytics' } )
		).toBeInTheDocument();

		expect(
			queryByRole( 'button', { name: 'Set up now' } )
		).not.toBeInTheDocument();
	} );

	describe( 'for an in-progress feature', () => {
		it.each( [
			[ 'setup flow', FEATURE_SETUP_TYPES.SETUP_FLOW, 'Set up now' ],
			[
				'in-place panel',
				FEATURE_SETUP_TYPES.IN_PLACE_PANEL,
				'Try it now',
			],
		] )(
			'should show "Complete setup" on the card for a %s feature',
			( _, type, setupLabel ) => {
				provideFeatures( registry, [
					{
						slug: 'test-feature',
						setup: {
							type,
							ctaLabel: 'Set up test feature',
							// The card shows its own label, not the resume label.
							resumeCTALabel: 'Resume test feature',
							isInProgress: () => true,
							getResumeURL: () => 'http://example.com/resume',
						},
					},
				] );

				const { getByRole, queryByRole } = render(
					<FeatureCTA
						gaEventCategory="test_category"
						slug="test-feature"
						isFeatureCardCTA
					/>,
					{ registry }
				);

				expect(
					getByRole( 'button', { name: 'Complete setup' } )
				).toBeInTheDocument();
				expect(
					queryByRole( 'button', { name: setupLabel } )
				).not.toBeInTheDocument();
			}
		);

		it( 'should keep the card label when the feature is not in progress', () => {
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.SETUP_FLOW,
						ctaLabel: 'Set up test feature',
						isInProgress: () => false,
					},
				},
			] );

			const { getByRole, queryByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
					isFeatureCardCTA
				/>,
				{ registry }
			);

			expect(
				getByRole( 'button', { name: 'Set up now' } )
			).toBeInTheDocument();
			expect(
				queryByRole( 'button', { name: 'Complete setup' } )
			).not.toBeInTheDocument();
		} );
	} );

	describe( 'event tracking', () => {
		it( 'should track click_setup_cta with the given category and the feature slug', async () => {
			fetchMock.post( surveyTriggerEndpoint, { body: {} } );

			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						activate: jest.fn().mockResolvedValue( {} ),
					},
				},
			] );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			const button = getByRole( 'button', { name: 'Set up now' } );

			fireEvent.click( button );

			// Let the setup finish so that no update lands after the test.
			await waitFor( () => expect( button ).not.toBeDisabled() );

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'test_category',
				'click_setup_cta',
				'test-feature'
			);

			await waitForSurveyTrigger();
		} );

		it( 'should track click_resume_setup_cta when the feature is in progress', async () => {
			fetchMock.post( surveyTriggerEndpoint, { body: {} } );

			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						activate: jest.fn().mockResolvedValue( {} ),
						isEnabled: () => false,
						isInProgress: () => true,
						getResumeURL: () => 'http://example.com/resume',
					},
				},
			] );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			const button = getByRole( 'button', { name: 'Complete setup' } );

			fireEvent.click( button );

			// Let the setup finish so that no update lands after the test.
			await waitFor( () => expect( button ).not.toBeDisabled() );

			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'test_category',
				'click_resume_setup_cta',
				'test-feature'
			);

			await waitForSurveyTrigger();
		} );
	} );

	describe( 'availability', () => {
		function provideSetupFlowFeature() {
			provideFeatures( registry, [
				{
					slug: 'analytics',
					moduleSlug: MODULE_SLUG_ANALYTICS_4,
					setup: {
						type: FEATURE_SETUP_TYPES.SETUP_FLOW,
						ctaLabel: 'Set up Analytics',
						moduleSlug: MODULE_SLUG_ANALYTICS_4,
					},
				},
			] );
		}

		it( 'should render the CTA when the feature’s service can be connected', () => {
			provideSetupFlowFeature();

			registry
				.dispatch( CORE_MODULES )
				.receiveCheckRequirementsSuccess( MODULE_SLUG_ANALYTICS_4 );

			const { getByRole } = render(
				<FeatureCTA gaEventCategory="test_category" slug="analytics" />,
				{
					registry,
				}
			);

			expect(
				getByRole( 'button', { name: 'Set up Analytics' } )
			).toBeInTheDocument();
		} );

		it( 'should render the CTA disabled when the feature’s service cannot be connected', () => {
			provideSetupFlowFeature();

			registry
				.dispatch( CORE_MODULES )
				.receiveCheckRequirementsError( MODULE_SLUG_ANALYTICS_4, {
					code: 'insufficient_module_dependencies',
					message: 'You need to set up Analytics.',
					data: { inactiveModules: [ 'Analytics' ] },
				} );

			const setupFeatureSpy = jest.spyOn(
				registry.dispatch( CORE_FEATURE_DISCOVERY ),
				'setupFeature'
			);

			const { getByRole } = render(
				<FeatureCTA gaEventCategory="test_category" slug="analytics" />,
				{
					registry,
				}
			);

			const button = getByRole( 'button', { name: 'Set up Analytics' } );

			expect( button ).toBeDisabled();

			fireEvent.click( button );

			expect( setupFeatureSpy ).not.toHaveBeenCalled();
			expect( mockTrackEvent ).not.toHaveBeenCalled();
		} );

		it( 'should render nothing while the service’s requirements are still resolving', () => {
			provideSetupFlowFeature();

			// No `receiveCheckRequirements*`, so `canActivateModule` is `undefined`.
			const { queryByRole } = render(
				<FeatureCTA gaEventCategory="test_category" slug="analytics" />,
				{
					registry,
				}
			);

			expect( queryByRole( 'button' ) ).not.toBeInTheDocument();
		} );

		it( 'should render nothing while the feature’s own requirements are still resolving', () => {
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					checkRequirements: () => undefined,
				},
			] );

			const { queryByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{
					registry,
				}
			);

			expect( queryByRole( 'button' ) ).not.toBeInTheDocument();
		} );

		it( 'should render the CTA for a setup-flow feature that activates no module', () => {
			provideFeatures( registry, [
				{
					slug: 'key-metrics',
					setup: {
						type: FEATURE_SETUP_TYPES.SETUP_FLOW,
						ctaLabel: 'Set up Key metrics',
					},
				},
			] );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="key-metrics"
				/>,
				{
					registry,
				}
			);

			expect(
				getByRole( 'button', { name: 'Set up Key metrics' } )
			).toBeInTheDocument();
		} );

		it( 'should render nothing when the feature’s own requirements are unmet', () => {
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					checkRequirements: ( select: Select ) =>
						!! select( CORE_MODULES ).isModuleConnected(
							'nonexistent-module'
						),
				},
			] );

			const { queryByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{
					registry,
				}
			);

			expect( queryByRole( 'button' ) ).not.toBeInTheDocument();
		} );

		it( 'should render the CTA when the feature’s own requirements are met', () => {
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					checkRequirements: () => true,
				},
			] );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{
					registry,
				}
			);

			expect(
				getByRole( 'button', { name: 'Set up now' } )
			).toBeInTheDocument();
		} );
	} );

	describe( 'on click', () => {
		beforeEach( () => {
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						activate: jest.fn().mockResolvedValue( {} ),
					},
				},
			] );
		} );

		it( 'should record the setup having been started through the survey pipeline', async () => {
			fetchMock.post( surveyTriggerEndpoint, {
				status: 200,
				body: {},
			} );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{
					registry,
				}
			);

			fireEvent.click( getByRole( 'button', { name: 'Set up now' } ) );

			await waitFor( () =>
				expect( fetchMock ).toHaveFetched( surveyTriggerEndpoint, {
					body: {
						data: {
							triggerID: 'setup:feature_setup_test-feature',
						},
					},
				} )
			);
		} );

		it( 'should send the hub interaction survey trigger', async () => {
			fetchMock.post( surveyTriggerEndpoint, {
				status: 200,
				body: {},
			} );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			fireEvent.click( getByRole( 'button', { name: 'Set up now' } ) );

			await waitFor( () =>
				expect( fetchMock ).toHaveFetched( surveyTriggerEndpoint, {
					body: {
						data: {
							triggerID:
								FDH_OPENED_WITH_INTERACTION_SURVEY_TRIGGER_ID,
							ttl: SURVEY_TRIGGER_MAX_TTL,
						},
					},
				} )
			);
		} );

		it( 'should show the in-progress state while the setup it is waiting on runs', async () => {
			fetchMock.post( surveyTriggerEndpoint, {
				status: 200,
				body: {},
			} );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{
					registry,
				}
			);

			const button = getByRole( 'button', { name: 'Set up now' } );

			expect( button ).not.toBeDisabled();

			fireEvent.click( button );

			// Entered synchronously, before the handler awaits anything.
			expect( button ).toBeDisabled();
			expect( button ).toHaveClass(
				'googlesitekit-button-icon--spinner__running'
			);

			await waitFor( () => expect( button ).not.toBeDisabled() );

			expect( button ).not.toHaveClass(
				'googlesitekit-button-icon--spinner__running'
			);

			await waitForSurveyTrigger();
		} );

		it( 'should fire the setup complete callback when setup completes', async () => {
			fetchMock.post( surveyTriggerEndpoint, { body: {} } );

			const onSetupComplete = jest.fn();

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
					onSetupComplete={ onSetupComplete }
				/>,
				{ registry }
			);

			fireEvent.click( getByRole( 'button', { name: 'Set up now' } ) );

			expect( onSetupComplete ).not.toHaveBeenCalled();

			await waitFor( () =>
				expect(
					getByRole( 'button', { name: 'Set up now' } )
				).not.toBeDisabled()
			);

			expect( onSetupComplete ).toHaveBeenCalledTimes( 1 );

			await waitForSurveyTrigger();
		} );
	} );

	it( 'should complete the click handler and expose an activation rejection as a setup error', async () => {
		const error = new Error( 'Activation failed' );

		provideFeatures( registry, [
			{
				slug: 'test-feature',
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					activate: jest.fn().mockRejectedValue( error ),
				},
			},
		] );

		fetchMock.post( surveyTriggerEndpoint, { body: {} } );

		const { getByRole } = render(
			<FeatureCTA gaEventCategory="test_category" slug="test-feature" />,
			{
				registry,
			}
		);

		const button = getByRole( 'button', { name: 'Set up now' } );

		fireEvent.click( button );

		await waitFor( () => expect( button ).not.toBeDisabled() );

		expect( button ).not.toBeDisabled();

		expect(
			registry
				.select( CORE_FEATURE_DISCOVERY )
				.getErrorForAction( 'setupFeature', [ 'test-feature' ] )
		).toBe( error );

		await waitForSurveyTrigger();
	} );

	it( 'should share progress across CTAs mounted during externally started setup', async () => {
		let finishSetup!: ( result: Record< string, never > ) => void;

		const activation = new Promise< Record< string, never > >(
			( resolve ) => {
				finishSetup = resolve;
			}
		);

		provideFeatures( registry, [
			{
				slug: 'test-feature',
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					activate: () => activation,
				},
			},
			{ slug: 'other-feature' },
		] );

		const setup = registry
			.dispatch( CORE_FEATURE_DISCOVERY )
			.setupFeature( 'test-feature' );

		const { getAllByRole } = render(
			<div>
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
					isFeatureCardCTA
				/>
				<FeatureCTA
					gaEventCategory="test_category"
					slug="other-feature"
				/>
			</div>,
			{ registry }
		);

		const [ cardButton, panelButton, otherButton ] = getAllByRole(
			'button',
			{
				name: 'Set up now',
			}
		);

		for ( const button of [ cardButton, panelButton ] ) {
			expect( button ).toBeDisabled();

			expect( button ).toHaveClass(
				'googlesitekit-button-icon--spinner__running'
			);
		}

		expect( otherButton ).not.toBeDisabled();

		await act( async () => {
			finishSetup( {} );
			await setup;
		} );

		for ( const button of [ cardButton, panelButton ] ) {
			expect( button ).not.toBeDisabled();

			expect( button ).not.toHaveClass(
				'googlesitekit-button-icon--spinner__running'
			);
		}
	} );

	describe( 'for a feature that is in progress', () => {
		const resumeURL = 'http://example.com/resume';

		it( 'should render nothing while the feature’s progress is still resolving', () => {
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						activate: jest.fn().mockResolvedValue( {} ),
						isEnabled: () => false,
						isInProgress: () => undefined,
						getResumeURL: () => resumeURL,
					},
				},
			] );

			const { container } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			expect( container ).toBeEmptyDOMElement();
		} );

		function provideInProgressFeatureWithLabels( resumeCTALabel?: string ) {
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.SETUP_FLOW,
						ctaLabel: 'Set up the feature',
						resumeCTALabel,
						getSetupURL: () => 'http://example.com/setup',
						isEnabled: () => false,
						isInProgress: () => true,
						getResumeURL: () => resumeURL,
					},
				},
			] );
		}

		it( 'should use the feature’s resume label', () => {
			provideInProgressFeatureWithLabels( 'Finish the feature' );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			expect(
				getByRole( 'button', { name: 'Finish the feature' } )
			).toBeInTheDocument();
		} );

		it( 'should fall back to “Complete setup” when the feature has no resume label', () => {
			provideInProgressFeatureWithLabels();

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			expect(
				getByRole( 'button', { name: 'Complete setup' } )
			).toBeInTheDocument();
		} );

		it( 'should render nothing while the resume URL has not resolved', () => {
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						activate: jest.fn().mockResolvedValue( {} ),
						isEnabled: () => false,
						isInProgress: () => true,
						getResumeURL: () => undefined,
					},
				},
			] );

			const { container } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			expect( container ).toBeEmptyDOMElement();
		} );

		it( 'should fire the resume survey trigger and resume the setup instead of setting it up', async () => {
			fetchMock.post( surveyTriggerEndpoint, { body: {} } );

			const activate = jest.fn().mockResolvedValue( {} );
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						activate,
						isEnabled: () => false,
						isInProgress: () => true,
						getResumeURL: () => resumeURL,
					},
				},
			] );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Complete setup' } )
			);

			await waitFor( () =>
				expect( global.location.assign ).toHaveBeenCalledWith(
					resumeURL
				)
			);

			await waitFor( () =>
				expect( fetchMock ).toHaveFetched( surveyTriggerEndpoint, {
					body: {
						data: {
							triggerID: 'setup:feature_resume_test-feature',
						},
					},
				} )
			);
			expect( fetchMock ).not.toHaveFetched( surveyTriggerEndpoint, {
				body: {
					data: {
						triggerID: 'setup:feature_setup_test-feature',
					},
				},
			} );
			expect( activate ).not.toHaveBeenCalled();
		} );

		it( 'should wait for the resume survey trigger to finish before navigating away', async () => {
			let respond: ( () => void ) | undefined;
			fetchMock.post(
				surveyTriggerEndpoint,
				new Promise( ( resolve ) => {
					respond = () => resolve( { body: {} } );
				} )
			);

			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						activate: jest.fn().mockResolvedValue( {} ),
						isEnabled: () => false,
						isInProgress: () => true,
						getResumeURL: () => resumeURL,
					},
				},
			] );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			fireEvent.click(
				getByRole( 'button', { name: 'Complete setup' } )
			);

			await waitFor( () =>
				expect( fetchMock ).toHaveFetched( surveyTriggerEndpoint, {
					body: {
						data: {
							triggerID: 'setup:feature_resume_test-feature',
						},
					},
				} )
			);

			// The trigger request has not finished, so the page must not change.
			expect( global.location.assign ).not.toHaveBeenCalled();

			respond?.();

			await waitFor( () =>
				expect( global.location.assign ).toHaveBeenCalledWith(
					resumeURL
				)
			);
		} );

		it( 'should keep the setup survey trigger and setupFeature for a feature that is not in progress', async () => {
			fetchMock.post( surveyTriggerEndpoint, { body: {} } );

			const activate = jest.fn().mockResolvedValue( {} );
			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						activate,
						isEnabled: () => false,
						isInProgress: () => false,
						getResumeURL: () => resumeURL,
					},
				},
			] );

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
				/>,
				{ registry }
			);

			fireEvent.click( getByRole( 'button', { name: 'Set up now' } ) );

			await waitFor( () =>
				expect( fetchMock ).toHaveFetched( surveyTriggerEndpoint, {
					body: {
						data: {
							triggerID: 'setup:feature_setup_test-feature',
						},
					},
				} )
			);

			expect( activate ).toHaveBeenCalled();
			expect( global.location.assign ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'for an in-place-panel feature', () => {
		it( 'should open the feature’s panel over the hub', async () => {
			fetchMock.post( surveyTriggerEndpoint, { body: {} } );

			provideFeatures( registry, [
				{
					slug: 'test-feature',
					setup: {
						type: FEATURE_SETUP_TYPES.IN_PLACE_PANEL,
						ctaLabel: 'Try it now',
						open: ( panelRegistry: Registry ) => {
							panelRegistry
								.dispatch( CORE_UI )
								.setValue( 'testPanelOpened', true );
						},
					},
				},
			] );

			const onSetupComplete = jest.fn();

			const { getByRole } = render(
				<FeatureCTA
					gaEventCategory="test_category"
					slug="test-feature"
					onSetupComplete={ onSetupComplete }
				/>,
				{ registry }
			);

			fireEvent.click( getByRole( 'button', { name: 'Try it now' } ) );

			await waitFor( () =>
				expect( onSetupComplete ).toHaveBeenCalledTimes( 1 )
			);

			expect(
				registry.select( CORE_UI ).getValue( 'testPanelOpened' )
			).toBe( true );
			expect(
				registry
					.select( CORE_UI )
					.getValue( FEATURE_DETAIL_PANEL_FEATURE_SLUG_KEY )
			).toBe( false );
		} );
	} );
} );
