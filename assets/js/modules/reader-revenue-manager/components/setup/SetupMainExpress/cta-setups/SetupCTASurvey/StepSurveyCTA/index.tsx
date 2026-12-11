/**
 * Reader Revenue Manager survey CTA express setup survey CTA step.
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
import { FC, FormEvent } from 'react';

/**
 * WordPress dependencies
 */
import {
	createInterpolateElement,
	useCallback,
	useMemo,
	useState,
} from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import DocumentationLink from '@/js/components/DocumentationLink';
import StoreErrorNotices from '@/js/components/StoreErrorNotices';
import { SIZE_MEDIUM } from '@/js/components/Typography/constants';
import P from '@/js/components/Typography/P';
import useFormValue from '@/js/hooks/useFormValue';
import { ExpressSetupStepHeadline } from '@/js/modules/reader-revenue-manager/components/common';
import { SURVEY_FORM } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import useSaveSurveyDraft from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/hooks/useSaveSurveyDraft';
import Preview from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/Preview';
import {
	getQuestionAnswerLabels,
	getQuestionText,
	getSurveyConfig,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/utils';
import CTAPreview from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/CTAPreview';
import CTASettingsFormSection from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/CTASettingsFormSection';
import CTAsPlacementFormSection from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/CTAsPlacementFormSection';
import ExpressSetupStepActions from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupStepActions';
import {
	useCTAID,
	useExpressSetupTrackEvent,
	useUpdateExpressSetupCTA,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks';
import {
	SetupStep,
	SetupStepProps,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/types';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import {
	EXPRESS_SETUP_CTA_FORMS,
	EXPRESS_SETUP_STEPS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_STATES,
	CTA_TYPES,
	type IdentifiedSurveyQuestion,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import type { UpdateCTAParams } from '@/js/modules/reader-revenue-manager/datastore/ctas';
import type { Publication } from '@/js/modules/reader-revenue-manager/datastore/publications';
import type { SurveyQuestion as CatalogQuestion } from '@/js/modules/reader-revenue-manager/datastore/types';
import GeneralDetails from './GeneralDetails';
import SurveyText from './SurveyText';

const StepSurveyCTA: FC< SetupStepProps > = ( { onComplete, onGoBack } ) => {
	const trackEvent = useExpressSetupTrackEvent();

	const [ isSubmitting, setIsSubmitting ] = useState( false );

	const { submitChanges } = useDispatch( MODULES_READER_REVENUE_MANAGER );
	const updateExpressSetupCTA = useUpdateExpressSetupCTA();
	const [ ctaID ] = useCTAID();

	const [ displayName ] = useFormValue< string >(
		EXPRESS_SETUP_CTA_FORMS.SURVEY,
		SURVEY_FORM.DISPLAY_NAME
	);
	const [ surveyText ] = useFormValue< string >(
		EXPRESS_SETUP_CTA_FORMS.SURVEY,
		SURVEY_FORM.SURVEY_TEXT
	);
	const [ selectedQuestions ] = useFormValue< IdentifiedSurveyQuestion[] >(
		EXPRESS_SETUP_CTA_FORMS.SURVEY,
		SURVEY_FORM.SELECTED_QUESTIONS
	);

	const publication = useSelect(
		( select: Select ): Publication | undefined =>
			select( MODULES_READER_REVENUE_MANAGER ).getPublication(),
		[]
	);

	const catalog = useSelect(
		( select: Select ): CatalogQuestion[] | undefined =>
			select( MODULES_READER_REVENUE_MANAGER ).getSurveyQuestionCatalog(),
		[]
	);

	const updateCTAParams = useMemo( (): UpdateCTAParams | undefined => {
		if ( ! ctaID ) {
			return undefined;
		}

		return {
			ctaID,
			data: {
				displayName: ( displayName || '' ).trim(),
				state: CTA_STATES.ACTIVE,
				type: CTA_TYPES.SURVEY,
				config: getSurveyConfig( selectedQuestions || [], surveyText ),
			},
		};
	}, [ ctaID, displayName, selectedQuestions, surveyText ] );

	const isDoingSubmitChanges: boolean = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER ).isDoingSubmitChanges(),
		[]
	);

	// The header is sent as entered, without the default survey text, so that
	// "Save draft" is disabled while it is empty.
	const draftValues = useMemo(
		() => ( {
			displayName: ( displayName || '' ).trim(),
			config: {
				...getSurveyConfig( selectedQuestions || [], surveyText ),
				customMessage: ( surveyText || '' ).trim(),
			},
		} ),
		[ displayName, selectedQuestions, surveyText ]
	);

	const { canSaveDraft, isSavingDraft, draftSavedNoticeProps, onSaveDraft } =
		useSaveSurveyDraft( draftValues );

	const publishChanges = useCallback( async () => {
		if ( ! updateCTAParams ) {
			return;
		}

		setIsSubmitting( true );

		const { error: submitError } = await submitChanges();

		if ( submitError ) {
			setIsSubmitting( false );
			return;
		}

		const { error: updateError } = await updateExpressSetupCTA(
			updateCTAParams
		);

		setIsSubmitting( false );

		if ( ! updateError ) {
			onComplete();
		}
	}, [ onComplete, submitChanges, updateCTAParams, updateExpressSetupCTA ] );

	const onSubmit = useCallback(
		async ( event: FormEvent< HTMLFormElement > ) => {
			event.preventDefault();
			await publishChanges();
		},
		[ publishChanges ]
	);

	const description = createInterpolateElement(
		__(
			'Set up your survey CTA to start gathering valuable first-party feedback. <a>Learn more</a>',
			'google-site-kit'
		),
		{
			a: (
				<DocumentationLink
					slug="rrm-survey-cta"
					onClick={ () =>
						trackEvent(
							'click_learn_more_link',
							EXPRESS_SETUP_STEPS.SURVEY_CTA
						)
					}
				/>
			),
		}
	);

	const firstQuestion = selectedQuestions?.[ 0 ];

	const hasRequiredFields =
		!! ( displayName || '' ).trim() && !! ( surveyText || '' ).trim();

	const canGoForward =
		hasRequiredFields && !! ctaID && ! isSubmitting && ! isSavingDraft;

	return (
		<div className="googlesitekit-rrm-express-setup-step googlesitekit-rrm-express-setup-step--cta-setup googlesitekit-rrm-survey-cta-setup">
			<form
				className="googlesitekit-rrm-express-setup-step__form"
				onSubmit={ onSubmit }
			>
				<div className="googlesitekit-rrm-express-setup-step__form-content">
					<ExpressSetupStepHeadline className="googlesitekit-rrm-express-setup-step__headline">
						{ __( 'Set up your survey CTA', 'google-site-kit' ) }
					</ExpressSetupStepHeadline>

					<StoreErrorNotices
						moduleSlug={ MODULE_SLUG_READER_REVENUE_MANAGER }
						storeName={ MODULES_READER_REVENUE_MANAGER }
						scrollIntoView
						hasButton
					/>

					<P
						className="googlesitekit-rrm-express-setup-step__description"
						size={ SIZE_MEDIUM }
					>
						{ description }
					</P>

					<div className="googlesitekit-rrm-express-setup-step__cta-setup-columns googlesitekit-rrm-express-setup-step__cta-setup-columns--survey">
						<div className="googlesitekit-rrm-express-setup-step__cta-setup-fields-primary">
							<GeneralDetails />
							<SurveyText />
						</div>

						<div className="googlesitekit-rrm-express-setup-step__cta-setup-fields-secondary">
							<CTASettingsFormSection
								note={ __(
									'You can always change your survey in Publisher Center',
									'google-site-kit'
								) }
							/>
							<CTAsPlacementFormSection />
						</div>

						<CTAPreview>
							<Preview
								publicationName={ publication?.displayName }
								question={
									( firstQuestion &&
										getQuestionText(
											firstQuestion,
											catalog
										) ) ||
									''
								}
								questionAnswers={
									firstQuestion
										? getQuestionAnswerLabels(
												firstQuestion,
												catalog
										  )
										: []
								}
								questionCount={ selectedQuestions?.length || 0 }
								surveyText={ surveyText }
							/>
						</CTAPreview>
					</div>
				</div>

				<ExpressSetupStepActions
					canGoForward={ canGoForward }
					canSaveDraft={ canSaveDraft }
					isGoingForward={ isSubmitting || isDoingSubmitChanges }
					isSavingDraft={ isSavingDraft }
					label={ __( 'Publish to your site', 'google-site-kit' ) }
					noticeProps={ draftSavedNoticeProps }
					onGoBack={ onGoBack }
					onSaveDraft={ onSaveDraft }
					isSticky
				/>
			</form>
		</div>
	);
};

// No `isComplete`: this step never counts as complete, so the flow can always
// resolve to it.
export const surveyCTAStep: SetupStep = {
	slug: EXPRESS_SETUP_STEPS.SURVEY_CTA,
	label: __( 'Survey CTA', 'google-site-kit' ),
	Component: StepSurveyCTA,
};

export default StepSurveyCTA;
