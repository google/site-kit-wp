/**
 * FeatureCTA component.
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
import { FC, useCallback, useState } from 'react';
import { useMountedState } from 'react-use';

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import FeatureCTAButton from '@/js/components/feature-discovery/FeatureCTAButton';
import getFeatureCardCTALabel from '@/js/components/feature-discovery/getFeatureCardCTALabel';
import useFeatureDiscoveryInteractionSurveyTrigger from '@/js/components/feature-discovery/useFeatureDiscoveryInteractionSurveyTrigger';
import { CORE_FEATURE_DISCOVERY } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import {
	getFeatureResumeSurveyTriggerID,
	getFeatureSetupModuleSlug,
	getFeatureSetupSurveyTriggerID,
} from '@/js/googlesitekit/datastore/feature-discovery/utils';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { trackEvent } from '@/js/util';

export interface FeatureCTAProps {
	gaEventCategory: string;
	// Shows the card's generic label in the card's tertiary style, in place of
	// the feature's own `ctaLabel`.
	isFeatureCardCTA?: boolean;
	onSetupComplete?: () => void;
	slug: string;
}

const FeatureCTA: FC< FeatureCTAProps > = ( {
	gaEventCategory,
	isFeatureCardCTA = false,
	onSetupComplete,
	slug,
} ) => {
	const feature = useSelect(
		( select: Select ): Feature | null =>
			select( CORE_FEATURE_DISCOVERY ).getFeature( slug ),
		[ slug ]
	);

	const isSetupInProgress = useSelect(
		( select: Select ) =>
			select( CORE_FEATURE_DISCOVERY ).isSetupInProgress( slug ),
		[ slug ]
	);

	// Only a setup that activates a module can be blocked by that module's
	// requirements.
	const setupModuleSlug = getFeatureSetupModuleSlug( feature );

	const canActivateModule = useSelect(
		( select: Select ) =>
			setupModuleSlug
				? select( CORE_MODULES ).canActivateModule( setupModuleSlug )
				: undefined,
		[ setupModuleSlug ]
	);

	const meetsRequirements = useSelect(
		( select: Select ) =>
			typeof feature?.checkRequirements === 'function'
				? feature.checkRequirements( select )
				: undefined,
		[ feature ]
	);

	const isFeatureInProgress = useSelect(
		( select: Select ) =>
			select( CORE_FEATURE_DISCOVERY ).isFeatureInProgress( slug ),
		[ slug ]
	);

	// The resume URL is only needed while the feature is in progress.
	const resumeURL = useSelect(
		( select: Select ) =>
			isFeatureInProgress === true
				? select( CORE_FEATURE_DISCOVERY ).getFeatureResumeURL( slug )
				: undefined,
		[ isFeatureInProgress, slug ]
	);

	const { triggerSurvey } = useDispatch( CORE_USER );
	const { setupFeature, resumeSetup } = useDispatch( CORE_FEATURE_DISCOVERY );
	const triggerInteractionSurvey =
		useFeatureDiscoveryInteractionSurveyTrigger();

	// Covers the whole setup or resume, including the wait for the survey
	// trigger before `setupFeature` or `resumeSetup` starts and sets its own
	// busy state.
	const [ isStartingSetup, setIsStartingSetup ] = useState( false );
	const isMounted = useMountedState();

	const onClick = useCallback( async () => {
		trackEvent(
			gaEventCategory,
			isFeatureInProgress ? 'click_resume_setup_cta' : 'click_setup_cta',
			slug
		);

		triggerInteractionSurvey();

		try {
			setIsStartingSetup( true );

			// The survey trigger is awaited, because a setup or a resume can navigate
			// away at once, which would cancel a request that is still in flight.
			if ( isFeatureInProgress ) {
				await triggerSurvey( getFeatureResumeSurveyTriggerID( slug ) );
				await resumeSetup( slug );
			} else {
				await triggerSurvey( getFeatureSetupSurveyTriggerID( slug ) );
				await setupFeature( slug );
			}
		} finally {
			// An in-place setup closes the panel that holds this CTA.
			if ( isMounted() ) {
				setIsStartingSetup( false );
			}
		}

		onSetupComplete?.();
	}, [
		gaEventCategory,
		isFeatureInProgress,
		isMounted,
		onSetupComplete,
		resumeSetup,
		setupFeature,
		slug,
		triggerInteractionSurvey,
		triggerSurvey,
	] );

	if ( ! feature?.setup?.ctaLabel ) {
		return null;
	}

	// Whether the feature is in progress decides which setup the click
	// starts, so the CTA stays hidden until it has resolved.
	if ( isFeatureInProgress === undefined ) {
		return null;
	}

	// A resume that has no URL yet is hidden, like the other checks that
	// have not resolved.
	if ( isFeatureInProgress === true && resumeURL === undefined ) {
		return null;
	}

	// Each check is tri-state, and an applicable one that has not resolved
	// hides the CTA rather than showing one that may be withdrawn. A module
	// that fails its requirements check disables the CTA instead, and
	// `FeatureSetupRequirementsNotice` explains why.
	if (
		meetsRequirements === false ||
		( !! setupModuleSlug && canActivateModule === undefined ) ||
		( typeof feature.checkRequirements === 'function' &&
			meetsRequirements === undefined )
	) {
		return null;
	}

	let label = feature.setup.ctaLabel;

	if ( isFeatureCardCTA ) {
		label =
			isFeatureInProgress === true
				? __( 'Complete setup', 'google-site-kit' )
				: getFeatureCardCTALabel( feature );
	} else if ( isFeatureInProgress === true ) {
		label =
			feature.setup.resumeCTALabel ||
			__( 'Complete setup', 'google-site-kit' );
	}

	return (
		<FeatureCTAButton
			isBusy={ isSetupInProgress || isStartingSetup }
			isDisabled={ canActivateModule === false }
			isTertiary={ isFeatureCardCTA }
			onClick={ onClick }
		>
			{ label }
		</FeatureCTAButton>
	);
};

export default FeatureCTA;
