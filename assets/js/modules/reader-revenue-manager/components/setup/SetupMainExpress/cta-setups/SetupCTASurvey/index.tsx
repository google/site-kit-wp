/**
 * Reader Revenue Manager survey CTA express setup flow.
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
import type { FC } from 'react';

/**
 * WordPress dependencies
 */
import {
	createInterpolateElement,
	useCallback,
	useEffect,
} from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import { CORE_FEATURE_DISCOVERY } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import {
	existingCTAStep,
	publicationPoliciesStep,
	publicationSetupStep,
	setupCompleteStep,
	termsOfServiceStep,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/common-steps';
import ExpressSetupLayout from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupLayout';
import ExpressSetupSteps from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupSteps';
import {
	useEditedCTA,
	useExpressSetupFlowEvents,
	useExpressSetupScopes,
	useRecordExpressSetupProgress,
	useSetupFlow,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks';
import ObservedStep from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ObservedStep';
import PublisherCenterLink from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/PublisherCenterLink';
import { SetupStep } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/types';
import ViewOnSiteCTA from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ViewOnSiteCTA';
import {
	EXPRESS_SETUP_CTAS,
	EXPRESS_SETUP_STEPS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { FEATURE_SLUG_SURVEY } from '@/js/modules/reader-revenue-manager/feature-discovery/constants';
import useSurveyAdditionalScopes from './hooks/useSurveyAdditionalScopes';
import useSurveyAnalyticsGate from './hooks/useSurveyAnalyticsGate';
import useSurveyCTAForm from './hooks/useSurveyCTAForm';
import useSurveyCustomDimensions from './hooks/useSurveyCustomDimensions';
import StepSetupCompleteSurvey from './StepSetupCompleteSurvey';
import { surveyCTAStep } from './StepSurveyCTA';
import { surveyQuestionsStep } from './StepSurveyQuestions';
import SurveySetupFallback from './SurveySetupFallback';

const STEPS: SetupStep[] = [
	publicationSetupStep,
	termsOfServiceStep,
	publicationPoliciesStep,
	surveyQuestionsStep,
	surveyCTAStep,
	setupCompleteStep,
];

const NO_ADDITIONAL_SCOPES: string[] = [];

const SetupCTASurvey: FC = () => {
	const { resetIncompleteSetupReminder } = useDispatch(
		CORE_FEATURE_DISCOVERY
	);

	const gate = useSurveyAnalyticsGate();
	const isReady = gate.status === 'ready';

	const fillForm = useSurveyCTAForm();
	const editedCTA = useEditedCTA( EXPRESS_SETUP_CTAS.SURVEY, { fillForm } );

	// The flow resolves its step only once `useEditedCTA()` has set the step
	// the CTA opens on.
	const { currentStep, goBack, goForward } = useSetupFlow(
		STEPS,
		EXPRESS_SETUP_CTAS.SURVEY,
		{ waitForStep: editedCTA === undefined }
	);

	const hasExpressSetupScopes: boolean | undefined = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER ).hasExpressSetupScopes(),
		[]
	);

	// The flow has no step while it checks the publication for an existing
	// survey, and moves to the existing CTA step if it finds one. So the
	// setup continues only on a step in the sequence, and only those steps
	// show in the stepper.
	const isStepInSequence = STEPS.some(
		( { slug } ) => slug === currentStep?.slug
	);

	// Stays undefined until the gate is ready, the publication has no
	// existing survey, and the property's custom dimensions are read. This way
	// the Analytics edit scope is requested only when a dimension is missing,
	// and no scope is requested on the error and existing CTA screens. Without
	// the express setup scopes, the publication's CTAs can't be read, so every
	// scope is requested at once, before the check.
	const additionalScopes = useSurveyAdditionalScopes(
		isReady && ( hasExpressSetupScopes === false || isStepInSequence )
	);

	const hasRequiredScopes = useExpressSetupScopes(
		additionalScopes ?? NO_ADDITIONAL_SCOPES,
		{ isRequestDeferred: additionalScopes === undefined }
	);
	const customDimensionsState = useSurveyCustomDimensions(
		isReady && hasRequiredScopes === true
	);

	// The existing CTA step and the Analytics gate's error screens don't request
	// the survey's scopes, so `hasRequiredScopes` stays undefined there. On
	// those, the setup's start is tracked once the express setup scopes are
	// granted, as in the newsletter sign-up setup.
	const isExistingCTAStep = currentStep?.slug === existingCTAStep.slug;
	const isBlockedByGate = ! [ 'pending', 'ready' ].includes( gate.status );

	// Called before the early returns below, so the setup's start is tracked
	// once the scopes are granted, even when the custom dimensions setup fails.
	const { trackStepInView, trackStepComplete } = useExpressSetupFlowEvents( {
		steps: STEPS,
		currentStep,
		hasRequiredScopes:
			isExistingCTAStep || isBlockedByGate
				? hasExpressSetupScopes
				: hasRequiredScopes,
	} );

	// Returns the tracking promise for the setup complete and existing CTA
	// steps, which leave the page once it settles. Other steps advance without
	// waiting for it.
	const onStepComplete = useCallback( () => {
		const tracking = trackStepComplete();

		goForward();

		return tracking;
	}, [ goForward, trackStepComplete ] );

	useRecordExpressSetupProgress(
		EXPRESS_SETUP_CTAS.SURVEY,
		currentStep?.slug
	);

	useEffect( () => {
		const slug = currentStep?.slug;

		if ( ! slug || slug === EXPRESS_SETUP_STEPS.SETUP_COMPLETE ) {
			return;
		}

		resetIncompleteSetupReminder( FEATURE_SLUG_SURVEY );
	}, [ currentStep?.slug, resetIncompleteSetupReminder ] );

	// Copy this flow overrides on the shared steps, keyed by step slug.
	const stepProps: Record< string, object > = {
		[ publicationSetupStep.slug ]: {
			connectDescription: __(
				'To set up a survey using Reader Revenue Manager, connect your publication or create a new one.',
				'google-site-kit'
			),
			createDescription: __(
				'To set up a survey using Reader Revenue Manager, you will need to create a publication.',
				'google-site-kit'
			),
		},
		[ publicationPoliciesStep.slug ]: {
			description: __(
				'To set up a survey using Reader Revenue Manager, you will need to add URLs to your publication’s policies.',
				'google-site-kit'
			),
		},
		[ surveyQuestionsStep.slug ]: {
			onGoBack: goBack,
		},
		[ surveyCTAStep.slug ]: {
			onGoBack: goBack,
		},
		[ existingCTAStep.slug ]: {
			title: __(
				'We found an existing survey for this publication',
				'google-site-kit'
			),
			description: createInterpolateElement(
				__(
					'Your publication is now connected to Site Kit. However, Site Kit can’t create a survey for a publication that already has one in Reader Revenue Manager. To view or edit your publications, go to <a>Publisher Center</a>',
					'google-site-kit'
				),
				{
					a: (
						<PublisherCenterLink eventName="click_view_publications_link" />
					),
				}
			),
			targetingDescription: createInterpolateElement(
				__(
					'To change who sees your survey, set targeting rules in <a>Publisher Center</a>',
					'google-site-kit'
				),
				{
					a: (
						<PublisherCenterLink eventName="click_set_targeting_rules_link" />
					),
				}
			),
		},
		[ setupCompleteStep.slug ]: {
			title: __( 'Your survey is published!', 'google-site-kit' ),
			secondaryCTA: <ViewOnSiteCTA />,
			children: <StepSetupCompleteSurvey />,
		},
	};

	// Only the steps in the sequence need the scopes and the survey custom
	// dimensions. The existing CTA step shows without them.
	const isStepReady =
		! isStepInSequence ||
		( hasRequiredScopes === true &&
			customDimensionsState.status === 'ready' );

	// A notice, an error, or the progress bar shows until the CTA to edit, if
	// any, is read and the step is ready. An error reading the CTAs or the CTA
	// to edit shows with an action to read it again.
	if (
		! isReady ||
		customDimensionsState.status === 'failed' ||
		editedCTA === undefined ||
		currentStep === undefined ||
		! isStepReady
	) {
		return (
			<SurveySetupFallback
				gate={ gate }
				customDimensionsState={ customDimensionsState }
				showErrors={ hasExpressSetupScopes === true }
			/>
		);
	}

	const StepComponent = currentStep.Component;

	return (
		<ExpressSetupLayout
			sidebar={
				isStepInSequence ? (
					<ExpressSetupSteps
						steps={ STEPS }
						activeSlug={ currentStep.slug }
					/>
				) : undefined
			}
		>
			{ /* Keyed by step, so each step is observed from when it renders. */ }
			<ObservedStep key={ currentStep.slug } onInView={ trackStepInView }>
				<StepComponent
					{ ...stepProps[ currentStep.slug ] }
					onComplete={ onStepComplete }
				/>
			</ObservedStep>
		</ExpressSetupLayout>
	);
};

export default SetupCTASurvey;
