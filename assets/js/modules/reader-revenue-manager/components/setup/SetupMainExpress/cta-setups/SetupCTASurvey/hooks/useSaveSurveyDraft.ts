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
	canSaveDraft: boolean;
	draftSavedNoticeProps?: ExpressSetupStepActionsNoticeProps;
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
 * "Save draft" can be used once the values have survey text, and a display
 * name when they include one, and differ from the CTA as last saved.
 *
 * Without a `ctaID` query arg, saving creates the survey CTA as a draft, which
 * sets the `ctaID` query arg. With one, it updates that CTA with the given
 * values, leaving its state unchanged, and loads the CTAs again without saving
 * the settings, so the placement settings stay unsaved.
 *
 * @since n.e.x.t
 *
 * @param  values Values to save: the survey configuration, and the
 *                display name when the step changes it.
 * @return {Object} "Save draft" state, its callback, and the notice state.
 */
export default function useSaveSurveyDraft(
	values: SurveyDraftValues
): SaveSurveyDraft {
	const createExpressSetupCTA = useCreateExpressSetupCTA();

	const [ ctaID ] = useCTAID();

	const { clearActionErrors, clearSelectorErrors, refreshCTAs, updateCTA } =
		useDispatch( MODULES_READER_REVENUE_MANAGER );

	const { dismissItem } = useDispatch( CORE_USER );

	const [ isSavingDraft, setIsSavingDraft ] = useState( false );

	const [ draftSavedNoticeProps, setDraftSavedNoticeProps ] = useState<
		ExpressSetupStepActionsNoticeProps | undefined
	>( undefined );

	// Identifies each notice shown, so each save shows a new one.
	const noticeCountRef = useRef( 0 );

	// Whether this hook has shown the notice for a first save. The dismissed
	// item that records it is saved after the notice is shown, so a save made
	// before that finishes would otherwise show it again.
	const hasShownFirstSaveNoticeRef = useRef( false );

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

	// A draft needs survey text, and a display name when the step sets one.
	const hasRequiredFields =
		!! values.config.customMessage?.trim() &&
		( values.displayName === undefined || !! values.displayName.trim() );

	// While a CTA with a `ctaID` loads, it is treated as unchanged.
	const isUnchanged = ctaID
		? ! savedCTA || matchesSavedCTA( savedCTA, values )
		: false;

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
			( { error } = await updateCTA( {
				ctaID,
				data: {
					...data,
					...( values.displayName !== undefined && {
						displayName: values.displayName,
					} ),
				},
			} ) );

			if ( ! error ) {
				await refreshCTAs();
			}
		} else {
			( { error } = await createExpressSetupCTA( {
				data: { ...data, state: CTA_STATES.DRAFT },
			} ) );
		}

		setIsSavingDraft( false );

		// The error is shown on the step in place of a notice.
		if ( error ) {
			setDraftSavedNoticeProps( undefined );
			return;
		}

		clearActionErrors();
		clearSelectorErrors();

		const isFirstSave =
			! isNoticeDismissed && ! hasShownFirstSaveNoticeRef.current;

		hasShownFirstSaveNoticeRef.current = true;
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

		if ( isFirstSave ) {
			await dismissItem( RRM_SURVEY_DRAFT_SAVED_NOTICE_DISMISSED_KEY );
		}
	}, [
		clearActionErrors,
		clearSelectorErrors,
		createExpressSetupCTA,
		ctaID,
		dismissItem,
		dismissNotice,
		isNoticeDismissed,
		refreshCTAs,
		updateCTA,
		values,
	] );

	const isDraft = savedCTA?.state !== CTA_STATES.ACTIVE;

	return {
		canSaveDraft: hasRequiredFields && ! isUnchanged,
		isSavingDraft,
		onSaveDraft: isDraft ? saveDraft : undefined,
		draftSavedNoticeProps,
	};
}
