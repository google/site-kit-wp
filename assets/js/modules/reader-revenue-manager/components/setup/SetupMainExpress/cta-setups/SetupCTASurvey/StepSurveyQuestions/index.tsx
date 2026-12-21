/**
 * Reader Revenue Manager survey CTA express setup survey questions step.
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
import { Fragment, useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { ProgressBar } from 'googlesitekit-components';
import { Select, useSelect } from 'googlesitekit-data';
import { SIZE_MEDIUM } from '@/js/components/Typography/constants';
import P from '@/js/components/Typography/P';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import useFormValue from '@/js/hooks/useFormValue';
import { ExpressSetupStepHeadline } from '@/js/modules/reader-revenue-manager/components/common';
import {
	MAX_SELECTED_QUESTIONS,
	SURVEY_FORM,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import useSaveSurveyDraft from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/hooks/useSaveSurveyDraft';
import useSaveSurveyQuestions from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/hooks/useSaveSurveyQuestions';
import SelectedQuestionsPane from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/SelectedQuestionsPane';
import { SelectedSurveyQuestion } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/SelectedQuestionsPane/types';
import {
	getQuestionText,
	getSurveyConfig,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/utils';
import ExpressSetupStepActions from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupStepActions';
import ExpressSetupStepErrorNotices from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupStepErrorNotices';
import useExpressSetupTrackEvent from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks/useExpressSetupTrackEvent';
import {
	SetupStep,
	SetupStepProps,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/types';
import {
	EXPRESS_SETUP_CTA_FORMS,
	EXPRESS_SETUP_STEPS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { type IdentifiedSurveyQuestion } from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { type SurveyQuestion as CatalogQuestion } from '@/js/modules/reader-revenue-manager/datastore/types';
import CustomQuestions from './CustomQuestions';
import PredefinedQuestions from './PredefinedQuestions';
import { QuestionGroupProps } from './types';

const StepSurveyQuestions: FC< SetupStepProps > = ( {
	onComplete,
	onGoBack,
} ) => {
	const [ selectedQuestions = [], setSelectedQuestions ] = useFormValue<
		IdentifiedSurveyQuestion[]
	>( EXPRESS_SETUP_CTA_FORMS.SURVEY, SURVEY_FORM.SELECTED_QUESTIONS );

	const [ surveyText ] = useFormValue< string >(
		EXPRESS_SETUP_CTA_FORMS.SURVEY,
		SURVEY_FORM.SURVEY_TEXT
	);

	const draftValues = useMemo(
		() => ( {
			config: getSurveyConfig( selectedQuestions, surveyText ),
		} ),
		[ selectedQuestions, surveyText ]
	);

	// Only one question is expanded at a time. It is highlighted in the
	// selected questions pane while it is selected.
	const [ expandedID, setExpandedID ] = useState< string >();
	const [ isSubmitting, setIsSubmitting ] = useState( false );

	const {
		draftSavedNoticeProps,
		hasUnsavedChanges,
		isSavingDraft,
		onSaveDraft,
	} = useSaveSurveyDraft( draftValues );

	const saveSurveyQuestions = useSaveSurveyQuestions();
	const trackEvent = useExpressSetupTrackEvent();

	const catalog = useSelect(
		( select: Select ): CatalogQuestion[] | undefined =>
			select( MODULES_READER_REVENUE_MANAGER ).getSurveyQuestionCatalog(),
		[]
	);

	const catalogError = useSelect( ( select: Select ): object | undefined => {
		const params = select(
			MODULES_READER_REVENUE_MANAGER
		).getPublicationParams();

		if ( ! params ) {
			return undefined;
		}

		return select( MODULES_READER_REVENUE_MANAGER ).getErrorForSelector(
			'getPublicationSurveyQuestionCatalog',
			[ params.organizationID, params.publicationID ]
		);
	}, [] );

	if ( catalog === undefined && ! catalogError ) {
		return <ProgressBar />;
	}

	const hasCatalog = catalog !== undefined;
	const canGoForward =
		hasCatalog &&
		selectedQuestions.length > 0 &&
		! isSubmitting &&
		! isSavingDraft;

	async function onSubmit( event: FormEvent< HTMLFormElement > ) {
		event.preventDefault();

		// The custom question side sheet renders its form in a portal, so its
		// submit event bubbles up to this form through the React tree.
		if ( event.target !== event.currentTarget ) {
			return;
		}

		// Other buttons in this form submit it too, such as the error notice's
		// Retry button, which has no `type`. Complete the step only when "Next"
		// is enabled.
		if ( ! canGoForward ) {
			return;
		}

		setIsSubmitting( true );

		const { error } = await saveSurveyQuestions();

		if ( error ) {
			setIsSubmitting( false );
			return;
		}

		onComplete();
	}

	function addQuestion( entry: IdentifiedSurveyQuestion ) {
		setSelectedQuestions( [ ...selectedQuestions, entry ] );
		trackEvent(
			'click_add_question',
			EXPRESS_SETUP_STEPS.SURVEY_QUESTIONS
		);
	}

	function removeQuestion( id: string ) {
		setSelectedQuestions(
			selectedQuestions.filter( ( entry ) => entry.id !== id )
		);
		trackEvent(
			'click_remove_question',
			EXPRESS_SETUP_STEPS.SURVEY_QUESTIONS
		);
	}

	function updateQuestion( entry: IdentifiedSurveyQuestion ) {
		setSelectedQuestions(
			selectedQuestions.map( ( selectedEntry ) =>
				selectedEntry.id === entry.id ? entry : selectedEntry
			)
		);
	}

	function reorderQuestions( questions: SelectedSurveyQuestion[] ) {
		const order = questions.map( ( { id } ) => id );

		setSelectedQuestions(
			[ ...selectedQuestions ].sort(
				( a, b ) => order.indexOf( a.id ) - order.indexOf( b.id )
			)
		);
	}

	// Expanding a question collapses the one expanded before it.
	function expandQuestion( id: string, isExpanded: boolean ) {
		if ( isExpanded ) {
			setExpandedID( id );
		} else if ( expandedID === id ) {
			setExpandedID( undefined );
		}
	}

	// Entries without text, such as a predefined question that the catalog
	// does not have, are left out of the pane.
	const paneQuestions = selectedQuestions.flatMap(
		( entry ): SelectedSurveyQuestion[] => {
			const question = getQuestionText( entry, catalog );

			return question ? [ { id: entry.id, question } ] : [];
		}
	);
	const isAtLimit = selectedQuestions.length >= MAX_SELECTED_QUESTIONS;
	const isExpandedSelected = selectedQuestions.some(
		( { id } ) => id === expandedID
	);

	const groupProps: QuestionGroupProps = {
		expandedID,
		isAtLimit,
		limitMessage: __(
			'You’ve reached the maximum of 3 questions per survey. To add a question, remove a question first.',
			'google-site-kit'
		),
		onAdd: addQuestion,
		onExpand: expandQuestion,
		onRemove: removeQuestion,
		onUpdate: updateQuestion,
		selectedQuestions,
	};

	return (
		<div className="googlesitekit-rrm-express-setup-step googlesitekit-rrm-express-setup-step--cta-setup googlesitekit-rrm-survey-questions-step">
			<form
				className="googlesitekit-rrm-express-setup-step__form"
				onSubmit={ onSubmit }
			>
				<div className="googlesitekit-rrm-express-setup-step__form-content">
					<ExpressSetupStepHeadline className="googlesitekit-rrm-express-setup-step__headline">
						{ __(
							'Select up to 3 questions for your survey',
							'google-site-kit'
						) }
					</ExpressSetupStepHeadline>

					<ExpressSetupStepErrorNotices scrollIntoView hasButton />

					{ hasCatalog && (
						<Fragment>
							<P
								className="googlesitekit-rrm-express-setup-step__description"
								size={ SIZE_MEDIUM }
							>
								{ __(
									'Create custom questions or select from the list below',
									'google-site-kit'
								) }
							</P>

							<div className="googlesitekit-rrm-survey-questions-step__columns">
								<div className="googlesitekit-rrm-survey-questions-step__questions">
									<CustomQuestions { ...groupProps } />
									<PredefinedQuestions
										{ ...groupProps }
										catalog={ catalog }
									/>
								</div>

								<SelectedQuestionsPane
									highlightedQuestionID={
										isExpandedSelected
											? expandedID
											: undefined
									}
									onRemove={ removeQuestion }
									onReorder={ reorderQuestions }
									questions={ paneQuestions }
								/>
							</div>
						</Fragment>
					) }
				</div>

				<ExpressSetupStepActions
					canGoForward={ canGoForward }
					canSaveDraft={ hasUnsavedChanges }
					isGoingForward={ isSubmitting }
					isSavingDraft={ isSavingDraft }
					label={ __( 'Next', 'google-site-kit' ) }
					noticeProps={ draftSavedNoticeProps }
					onGoBack={ onGoBack }
					onSaveDraft={ onSaveDraft }
					isSticky
				/>
			</form>
		</div>
	);
};

// Complete once a question is selected. The flow then opens this step in
// place of a requested survey CTA step while no question is selected, and opens
// a resumed draft at the first step that is not complete.
export const surveyQuestionsStep: SetupStep = {
	slug: EXPRESS_SETUP_STEPS.SURVEY_QUESTIONS,
	label: __( 'Survey questions', 'google-site-kit' ),
	Component: StepSurveyQuestions,
	isComplete: ( select: Select ) => {
		const selectedQuestions = select( CORE_FORMS ).getValue(
			EXPRESS_SETUP_CTA_FORMS.SURVEY,
			SURVEY_FORM.SELECTED_QUESTIONS
		) as IdentifiedSurveyQuestion[] | undefined;

		return !! selectedQuestions?.length;
	},
};

export default StepSurveyQuestions;
