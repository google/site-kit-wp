/**
 * Reader Revenue Manager survey CTA `useSaveSurveyDraft` hook.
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
import { useCallback, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { hasSurveyConfigChanged } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/utils';
import { ExpressSetupStepActionsNoticeProps } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupStepActionsNotice';
import {
	useCTAID,
	useCreateExpressSetupCTA,
	useUpdateExpressSetupCTA,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks';
import { RRM_SURVEY_DRAFT_SAVED_NOTICE_DISMISSED_KEY } from '@/js/modules/reader-revenue-manager/constants';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	type CTA,
	CTA_STATES,
	CTA_TYPES,
	type SurveyConfig,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';

// How long the confirmation shown after a later save stays visible.
export const DRAFT_SAVED_CONFIRMATION_TIMEOUT = 5000;

export interface SurveyDraftValues {
	displayName?: string;
	config: SurveyConfig;
}

interface SaveSurveyDraft {
	draftSavedNoticeProps?: ExpressSetupStepActionsNoticeProps;
	hasUnsavedChanges: boolean;
	isSavingDraft: boolean;
	onSaveDraft?: () => Promise< void >;
}

/**
 * Checks whether the draft values match a CTA as last saved.
 *
 * @since n.e.x.t
 *
 * @param  cta    CTA as last saved.
 * @param  values Draft values.
 * @return {boolean} Whether the values match the CTA.
 */
function matchesSavedCTA( cta: CTA, values: SurveyDraftValues ): boolean {
	if ( cta.type !== CTA_TYPES.SURVEY ) {
		return false;
	}

	if (
		values.displayName !== undefined &&
		values.displayName !== ( cta.displayName || '' )
	) {
		return false;
	}

	return ! hasSurveyConfigChanged( cta.surveyConfig, values.config );
}

/**
 * Gets what a survey step needs to render "Save draft" and the notice shown
 * after a save.
 *
 * The values have unsaved changes when there is no `ctaID` query arg yet, or
 * when they differ from the CTA as last saved. Whether the form's fields are
 * complete enough to save is for the step to decide.
 *
 * Without a `ctaID` query arg, saving creates the survey CTA as a draft, which
 * sets the `ctaID` query arg. With one, it updates that CTA with the given
 * values, leaving its state unchanged. Either way the publication and CTAs are
 * loaded again without saving the settings, so the placement settings stay
 * unsaved.
 *
 * @since n.e.x.t
 *
 * @param  values Values to save: the survey configuration, and the
 *                display name when the step changes it.
 * @return {Object} Whether the values have unsaved changes, the "Save draft"
 *                   state and callback, and the notice state.
 */
export default function useSaveSurveyDraft(
	values: SurveyDraftValues
): SaveSurveyDraft {
	// Saving a draft must not save the settings, which hold the placement.
	const createExpressSetupCTA = useCreateExpressSetupCTA( {
		saveSettings: false,
	} );

	const updateExpressSetupCTA = useUpdateExpressSetupCTA( {
		saveSettings: false,
	} );

	const [ ctaID ] = useCTAID();

	const { clearActionErrors, clearSelectorErrors } = useDispatch(
		MODULES_READER_REVENUE_MANAGER
	);

	const { dismissItem } = useDispatch( CORE_USER );

	const [ isSavingDraft, setIsSavingDraft ] = useState( false );

	const [ draftSavedNoticeProps, setDraftSavedNoticeProps ] = useState<
		ExpressSetupStepActionsNoticeProps | undefined
	>( undefined );

	// Identifies each notice shown, so each save shows a new one.
	const noticeCountRef = useRef( 0 );

	const savedCTA: CTA | null | undefined = useSelect(
		( select: Select ) =>
			ctaID
				? select( MODULES_READER_REVENUE_MANAGER ).getCTA( ctaID )
				: undefined,
		[ ctaID ]
	);

	const isNoticeDismissed: boolean | undefined = useSelect(
		( select: Select ) =>
			select( CORE_USER ).isItemDismissed(
				RRM_SURVEY_DRAFT_SAVED_NOTICE_DISMISSED_KEY
			),
		[]
	);

	// While a CTA with a `ctaID` loads, the values are treated as saved.
	const hasUnsavedChanges = ctaID
		? !! savedCTA && ! matchesSavedCTA( savedCTA, values )
		: true;

	const dismissNotice = useCallback(
		() => setDraftSavedNoticeProps( undefined ),
		[]
	);

	const saveDraft = useCallback( async () => {
		setIsSavingDraft( true );

		const data = {
			type: CTA_TYPES.SURVEY,
			config: values.config,
		};

		let error: unknown;

		if ( ctaID ) {
			( { error } = await updateExpressSetupCTA( {
				ctaID,
				data: {
					...data,
					...( values.displayName !== undefined && {
						displayName: values.displayName,
					} ),
				},
			} ) );
		} else {
			( { error } = await createExpressSetupCTA( {
				data: { ...data, state: CTA_STATES.DRAFT },
			} ) );
		}

		// The error is shown on the step in place of a notice.
		if ( error ) {
			setIsSavingDraft( false );
			setDraftSavedNoticeProps( undefined );
			return;
		}

		clearActionErrors();
		clearSelectorErrors();

		const isFirstSave = ! isNoticeDismissed;

		if ( isFirstSave ) {
			await dismissItem( RRM_SURVEY_DRAFT_SAVED_NOTICE_DISMISSED_KEY );
		}

		setIsSavingDraft( false );

		noticeCountRef.current += 1;

		setDraftSavedNoticeProps( {
			id: noticeCountRef.current,
			// The notice shown on the first save stays until it is closed.
			autoDismissAfter: isFirstSave
				? undefined
				: DRAFT_SAVED_CONFIRMATION_TIMEOUT,
			description: isFirstSave
				? __(
						'You can continue the setup without publishing to your site and edit the question later from the “Add features” page.',
						'google-site-kit'
				  )
				: undefined,
			dismissButton: {
				onClick: dismissNotice,
			},
			title: __( 'Your draft was saved', 'google-site-kit' ),
		} );
	}, [
		clearActionErrors,
		clearSelectorErrors,
		createExpressSetupCTA,
		ctaID,
		dismissItem,
		dismissNotice,
		isNoticeDismissed,
		updateExpressSetupCTA,
		values,
	] );

	const isDraft = savedCTA?.state !== CTA_STATES.ACTIVE;

	return {
		hasUnsavedChanges,
		isSavingDraft,
		onSaveDraft: isDraft ? saveDraft : undefined,
		draftSavedNoticeProps,
	};
}
