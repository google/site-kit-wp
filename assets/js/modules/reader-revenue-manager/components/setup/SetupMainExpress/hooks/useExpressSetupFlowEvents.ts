/**
 * Reader Revenue Manager express setup `useExpressSetupFlowEvents` hook.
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
import { useCallback, useEffect, useRef, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import {
	CONNECTED_PUBLICATION_EVENT_LABEL,
	NO_PUBLICATION_EVENT_LABEL,
	RESUME_DRAFT_EVENT_LABEL,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import { SetupStep } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/types';
import {
	EXPRESS_SETUP_STEPS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import useCTAID from './useCTAID';
import useExpressSetupStepEventLabel from './useExpressSetupStepEventLabel';
import useExpressSetupTrackEvent from './useExpressSetupTrackEvent';
import useStep from './useStep';

interface ExpressSetupFlowEventsOptions {
	steps: SetupStep[];
	currentStep?: SetupStep;
	hasRequiredScopes?: boolean;
}

interface ExpressSetupFlowEvents {
	trackStepInView: () => void;
	trackStepComplete: () => Promise< unknown >;
}

/**
 * Tracks the GA events of an express setup flow: starting and completing the
 * setup, and starting and completing each of its steps.
 *
 * The hook only tracks events. The flow passes `trackStepInView` to the
 * current step's observer, and calls `trackStepComplete` before it moves on
 * from a completed step.
 *
 * `start_setup` is tracked once, when the required scopes are granted. Its
 * label tells how the setup started, from the `ctaID` and the publication
 * the setup opened with. It is not tracked when the setup opens on the setup
 * complete step, such as when that step is reloaded.
 *
 * @since n.e.x.t
 *
 * @param {Object}  options                     Options.
 * @param {Array}   options.steps               The flow's steps, in order.
 * @param {Object}  [options.currentStep]       The current step.
 * @param {boolean} [options.hasRequiredScopes] Whether the express setup's required scopes are granted.
 * @return {Object} The `trackStepInView` and `trackStepComplete` handlers.
 */
export default function useExpressSetupFlowEvents( {
	steps,
	currentStep,
	hasRequiredScopes,
}: ExpressSetupFlowEventsOptions ): ExpressSetupFlowEvents {
	const trackEvent = useExpressSetupTrackEvent();
	const stepEventLabel = useExpressSetupStepEventLabel( currentStep?.slug );

	// How the setup started is decided by the step and `ctaID` it opened
	// with. Both can change later in the setup, which must not change it.
	const [ step ] = useStep();
	const [ ctaID ] = useCTAID();
	const initialStepRef = useRef( step );
	const initialCTAIDRef = useRef( ctaID );

	const publicationID: string | undefined = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER ).getPublicationID(),
		[]
	);

	const trackedStartSetupRef = useRef( false );

	useEffect( () => {
		if (
			trackedStartSetupRef.current ||
			initialStepRef.current === EXPRESS_SETUP_STEPS.SETUP_COMPLETE ||
			hasRequiredScopes !== true
		) {
			return;
		}

		let label: string;

		if ( initialCTAIDRef.current ) {
			label = RESUME_DRAFT_EVENT_LABEL;
		} else if ( publicationID === undefined ) {
			// Waits for the settings to load.
			return;
		} else if ( publicationID ) {
			label = CONNECTED_PUBLICATION_EVENT_LABEL;
		} else {
			label = NO_PUBLICATION_EVENT_LABEL;
		}

		// The publication setup step connects a publication during the setup,
		// which must not track the setup's start again.
		trackedStartSetupRef.current = true;

		trackEvent( 'start_setup', label );
	}, [ hasRequiredScopes, publicationID, trackEvent ] );

	// Each step's start is tracked once, when it is first in view, even when
	// the user goes back to it. Tracked by slug rather than event label, as the
	// publication setup step's label changes when its form is switched.
	const [ stepInView, setStepInView ] = useState< string >();
	const trackedStartStepsRef = useRef( new Set< string >() );

	// Waits for the label as well as the step being in view, as the publication
	// setup step only knows its label once its publications have loaded.
	useEffect( () => {
		const slug = currentStep?.slug;

		if (
			! slug ||
			! stepEventLabel ||
			stepInView !== slug ||
			trackedStartStepsRef.current.has( slug )
		) {
			return;
		}

		trackedStartStepsRef.current.add( slug );

		trackEvent( 'start_step', stepEventLabel );
	}, [ currentStep?.slug, stepEventLabel, stepInView, trackEvent ] );

	const trackStepInView = useCallback( () => {
		setStepInView( currentStep?.slug );
	}, [ currentStep?.slug ] );

	// The setup is completed with the CTA's final step, which the setup
	// complete step always follows. Steps outside the sequence, like the
	// existing CTA step, never complete it.
	const currentStepIndex = steps.findIndex(
		( { slug } ) => slug === currentStep?.slug
	);
	const isFinalCTAStep =
		currentStepIndex !== -1 &&
		steps[ currentStepIndex + 1 ]?.slug ===
			EXPRESS_SETUP_STEPS.SETUP_COMPLETE;

	const trackStepComplete = useCallback( () => {
		const tracking = [ trackEvent( 'complete_step', stepEventLabel ) ];

		if ( isFinalCTAStep ) {
			tracking.push( trackEvent( 'complete_setup' ) );
		}

		return Promise.all( tracking );
	}, [ isFinalCTAStep, stepEventLabel, trackEvent ] );

	return { trackStepInView, trackStepComplete };
}
