/**
 * Reader Revenue Manager express setup `useExpressSetupFlowEvents` hook tests.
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
import { VIEW_CONTEXT_MODULE_SETUP } from '@/js/googlesitekit/constants';
import { SetupStep } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/types';
import {
	EXPRESS_SETUP_STEPS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import * as tracking from '@/js/util/tracking';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	actHook as act,
	createTestRegistry,
	freezeFetch,
	renderHook,
} from '@tests/js/test-utils';
import useCTAID from './useCTAID';
import useExpressSetupFlowEvents from './useExpressSetupFlowEvents';
import useStep from './useStep';

const EVENT_CATEGORY = `${ VIEW_CONTEXT_MODULE_SETUP }_rrm-express-setup_survey`;

const CTA_ID = '5c3027196-gh6d';

const PUBLICATION_ID = 'ABCDEFGH';

const settingsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
);

function createStep( slug: EXPRESS_SETUP_STEPS ): SetupStep {
	return { slug, label: slug, Component: () => null };
}

const STEPS = [
	createStep( EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE ),
	createStep( EXPRESS_SETUP_STEPS.SURVEY_QUESTIONS ),
	createStep( EXPRESS_SETUP_STEPS.SURVEY_CTA ),
	createStep( EXPRESS_SETUP_STEPS.SETUP_COMPLETE ),
];

const [ termsStep, surveyQuestionsStep, surveyCTAStep, setupCompleteStep ] =
	STEPS;

interface HookProps {
	currentStep?: SetupStep;
	hasRequiredScopes?: boolean;
}

describe( 'useExpressSetupFlowEvents', () => {
	mockLocation();

	let registry: Registry;
	let mockTrackEvent: jest.SpyInstance;

	beforeEach( () => {
		registry = createTestRegistry();

		mockTrackEvent = jest
			.spyOn( tracking, 'trackEvent' )
			.mockImplementation( () => Promise.resolve() );
	} );

	afterEach( () => {
		mockTrackEvent.mockRestore();
	} );

	function provideSettings( publicationID: string ) {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( { publicationID } );
	}

	// Props given as `undefined` stay `undefined`, unlike default parameters.
	function renderUseExpressSetupFlowEvents( overrides: HookProps = {} ) {
		const initialProps: HookProps = {
			currentStep: termsStep,
			hasRequiredScopes: true,
			...overrides,
		};

		return renderHook(
			( props: HookProps ) => {
				const events = useExpressSetupFlowEvents( {
					steps: STEPS,
					...props,
				} );
				const [ , setCTAID ] = useCTAID();
				const [ , setStep ] = useStep();

				return { ...events, setCTAID, setStep };
			},
			{
				registry,
				viewContext: VIEW_CONTEXT_MODULE_SETUP,
				initialProps,
			}
		);
	}

	function getTrackedEvents( action: string ) {
		return mockTrackEvent.mock.calls.filter(
			( [ , trackedAction ] ) => trackedAction === action
		);
	}

	describe( 'start_setup', () => {
		it( 'should be tracked with the resume-draft label when the setup opens with a ctaID', () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }`;

			provideSettings( PUBLICATION_ID );

			renderUseExpressSetupFlowEvents();

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				EVENT_CATEGORY,
				'start_setup',
				'resume-draft'
			);
			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should be tracked with the resume-draft label without waiting for the settings', () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }`;

			freezeFetch( settingsEndpoint );

			renderUseExpressSetupFlowEvents();

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				EVENT_CATEGORY,
				'start_setup',
				'resume-draft'
			);
		} );

		it( 'should be tracked with the connected-publication label when a publication is connected', () => {
			global.location.href = 'http://example.com/?cta=survey';

			provideSettings( PUBLICATION_ID );

			renderUseExpressSetupFlowEvents();

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				EVENT_CATEGORY,
				'start_setup',
				'connected-publication'
			);
			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should be tracked with the no-publication label when no publication is connected', () => {
			global.location.href = 'http://example.com/?cta=survey';

			provideSettings( '' );

			renderUseExpressSetupFlowEvents();

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				EVENT_CATEGORY,
				'start_setup',
				'no-publication'
			);
			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should not be tracked while the settings load, and be tracked once they have loaded', () => {
			global.location.href = 'http://example.com/?cta=survey';

			freezeFetch( settingsEndpoint );

			renderUseExpressSetupFlowEvents();

			expect( mockTrackEvent ).not.toHaveBeenCalled();

			act( () => {
				provideSettings( '' );
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith(
				EVENT_CATEGORY,
				'start_setup',
				'no-publication'
			);
			expect( mockTrackEvent ).toHaveBeenCalledTimes( 1 );
		} );

		it.each( [
			[ 'undefined', undefined ],
			[ 'false', false ],
		] )(
			'should not be tracked while hasRequiredScopes is %s, and be tracked once when it becomes true',
			( _, hasRequiredScopes ) => {
				global.location.href = 'http://example.com/?cta=survey';

				provideSettings( '' );

				const { rerender } = renderUseExpressSetupFlowEvents( {
					hasRequiredScopes,
				} );

				expect( mockTrackEvent ).not.toHaveBeenCalled();

				rerender( { currentStep: termsStep, hasRequiredScopes: true } );
				rerender( { currentStep: termsStep, hasRequiredScopes: true } );

				expect( getTrackedEvents( 'start_setup' ) ).toEqual( [
					[ EVENT_CATEGORY, 'start_setup', 'no-publication' ],
				] );
			}
		);

		it( 'should never be tracked when the setup opens on the setup complete step', () => {
			global.location.href =
				'http://example.com/?cta=survey&step=setup-complete';

			provideSettings( PUBLICATION_ID );

			const { result, rerender } = renderUseExpressSetupFlowEvents( {
				currentStep: setupCompleteStep,
			} );

			// Moving to another step later does not track it either.
			act( () => {
				result.current.setStep( EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE );
			} );

			rerender( { currentStep: termsStep, hasRequiredScopes: true } );

			expect( getTrackedEvents( 'start_setup' ) ).toHaveLength( 0 );
		} );

		it( 'should keep its label when the ctaID is removed during the setup', () => {
			global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }`;

			provideSettings( PUBLICATION_ID );

			const { result, rerender } = renderUseExpressSetupFlowEvents( {
				hasRequiredScopes: undefined,
			} );

			act( () => {
				result.current.setCTAID();
			} );

			rerender( { currentStep: termsStep, hasRequiredScopes: true } );

			expect( getTrackedEvents( 'start_setup' ) ).toEqual( [
				[ EVENT_CATEGORY, 'start_setup', 'resume-draft' ],
			] );
		} );

		it( 'should keep its label when a ctaID is set during the setup', () => {
			global.location.href = 'http://example.com/?cta=survey';

			provideSettings( '' );

			const { result, rerender } = renderUseExpressSetupFlowEvents( {
				hasRequiredScopes: undefined,
			} );

			act( () => {
				result.current.setCTAID( CTA_ID );
			} );

			rerender( { currentStep: termsStep, hasRequiredScopes: true } );

			expect( getTrackedEvents( 'start_setup' ) ).toEqual( [
				[ EVENT_CATEGORY, 'start_setup', 'no-publication' ],
			] );
		} );

		it( 'should not be tracked again when a publication is connected during the setup', () => {
			global.location.href = 'http://example.com/?cta=survey';

			provideSettings( '' );

			renderUseExpressSetupFlowEvents();

			act( () => {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.setPublicationID( PUBLICATION_ID );
			} );

			expect( getTrackedEvents( 'start_setup' ) ).toEqual( [
				[ EVENT_CATEGORY, 'start_setup', 'no-publication' ],
			] );
		} );
	} );

	describe( 'start_step', () => {
		beforeEach( () => {
			global.location.href = 'http://example.com/?cta=survey';

			provideSettings( PUBLICATION_ID );
		} );

		it( 'should be tracked once for each step, when it is in view', () => {
			const { result, rerender } = renderUseExpressSetupFlowEvents( {
				currentStep: surveyQuestionsStep,
			} );

			expect( getTrackedEvents( 'start_step' ) ).toHaveLength( 0 );

			act( () => {
				result.current.trackStepInView();
			} );

			act( () => {
				result.current.trackStepInView();
			} );

			rerender( {
				currentStep: surveyCTAStep,
				hasRequiredScopes: true,
			} );

			// The next step is not tracked until it is in view.
			expect( getTrackedEvents( 'start_step' ) ).toEqual( [
				[ EVENT_CATEGORY, 'start_step', 'survey-questions' ],
			] );

			act( () => {
				result.current.trackStepInView();
			} );

			expect( getTrackedEvents( 'start_step' ) ).toEqual( [
				[ EVENT_CATEGORY, 'start_step', 'survey-questions' ],
				[ EVENT_CATEGORY, 'start_step', 'survey-cta' ],
			] );
		} );

		it( 'should be tracked again when going back to a step and forward again', () => {
			const { result, rerender } = renderUseExpressSetupFlowEvents( {
				currentStep: surveyQuestionsStep,
			} );

			act( () => {
				result.current.trackStepInView();
			} );

			[ surveyCTAStep, surveyQuestionsStep, surveyCTAStep ].forEach(
				( currentStep ) => {
					rerender( { currentStep, hasRequiredScopes: true } );

					act( () => {
						result.current.trackStepInView();
					} );
				}
			);

			expect( getTrackedEvents( 'start_step' ) ).toEqual( [
				[ EVENT_CATEGORY, 'start_step', 'survey-questions' ],
				[ EVENT_CATEGORY, 'start_step', 'survey-cta' ],
				[ EVENT_CATEGORY, 'start_step', 'survey-questions' ],
				[ EVENT_CATEGORY, 'start_step', 'survey-cta' ],
			] );
		} );

		it( 'should not track the completion of the setup with the setup complete step', () => {
			const { result } = renderUseExpressSetupFlowEvents( {
				currentStep: setupCompleteStep,
			} );

			act( () => {
				result.current.trackStepInView();
			} );

			expect( getTrackedEvents( 'start_step' ) ).toEqual( [
				[ EVENT_CATEGORY, 'start_step', 'setup-complete' ],
			] );
			expect( getTrackedEvents( 'complete_setup' ) ).toHaveLength( 0 );
		} );
	} );

	describe( 'trackStepComplete', () => {
		beforeEach( () => {
			global.location.href = 'http://example.com/?cta=survey';

			provideSettings( PUBLICATION_ID );
		} );

		it.each( [
			[ 'survey-questions', surveyQuestionsStep ],
			[ 'setup-complete', setupCompleteStep ],
		] )(
			'should track only the completion of the %s step',
			async ( label, currentStep ) => {
				const { result } = renderUseExpressSetupFlowEvents( {
					currentStep,
				} );

				await act( async () => {
					await result.current.trackStepComplete();
				} );

				expect( getTrackedEvents( 'complete_step' ) ).toEqual( [
					[ EVENT_CATEGORY, 'complete_step', label ],
				] );
				expect( getTrackedEvents( 'complete_setup' ) ).toHaveLength(
					0
				);
			}
		);

		it( 'should track the completion of the setup with the step before the setup complete step', async () => {
			const { result } = renderUseExpressSetupFlowEvents( {
				currentStep: surveyCTAStep,
			} );

			await act( async () => {
				await result.current.trackStepComplete();
			} );

			expect( getTrackedEvents( 'complete_step' ) ).toEqual( [
				[ EVENT_CATEGORY, 'complete_step', 'survey-cta' ],
			] );
			expect( getTrackedEvents( 'complete_setup' ) ).toEqual( [
				[ EVENT_CATEGORY, 'complete_setup', undefined ],
			] );
		} );

		it( 'should not track the completion of the setup with a step outside the sequence', async () => {
			const { result } = renderUseExpressSetupFlowEvents( {
				currentStep: createStep( EXPRESS_SETUP_STEPS.EXISTING_CTA ),
			} );

			await act( async () => {
				await result.current.trackStepComplete();
			} );

			expect( getTrackedEvents( 'complete_step' ) ).toEqual( [
				[ EVENT_CATEGORY, 'complete_step', 'existing-cta' ],
			] );
			expect( getTrackedEvents( 'complete_setup' ) ).toHaveLength( 0 );
		} );

		it( 'should return a promise that settles once the events are tracked', async () => {
			let resolveTracking: ( () => void ) | undefined;

			mockTrackEvent.mockImplementation(
				( _category, action ) =>
					new Promise< void >( ( resolve ) => {
						if ( action === 'complete_setup' ) {
							resolveTracking = resolve;
						} else {
							resolve();
						}
					} )
			);

			const { result } = renderUseExpressSetupFlowEvents( {
				currentStep: surveyCTAStep,
			} );

			const onSettled = jest.fn();

			result.current.trackStepComplete().then( onSettled );

			await Promise.resolve();

			expect( onSettled ).not.toHaveBeenCalled();

			await act( async () => {
				resolveTracking?.();
				await Promise.resolve();
			} );

			expect( onSettled ).toHaveBeenCalledTimes( 1 );
		} );
	} );
} );
