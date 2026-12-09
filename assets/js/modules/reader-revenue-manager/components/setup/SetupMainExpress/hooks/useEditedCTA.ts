/**
 * Reader Revenue Manager express setup `useEditedCTA` hook.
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
import { useEffect, useRef, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { EXPRESS_SETUP_SCOPES } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import {
	EXPRESS_SETUP_CTAS,
	EXPRESS_SETUP_STEPS,
	type ExpressSetupCTAType,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	type CTA,
	CTA_STATES,
	isCTAState,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { type PublicationParams } from '@/js/modules/reader-revenue-manager/datastore/publications';
import useCTAID from './useCTAID';
import useStep from './useStep';

/**
 * Reads the CTA that the express setup opens to edit, from the `ctaID` query
 * arg, and fills the setup form from it.
 *
 * Only the `ctaID` the setup opens with is read, so a CTA created during the
 * setup is not. A `ctaID` that does not identify a draft or active CTA of the
 * given type, for the connected publication, is removed.
 *
 * Once a CTA to edit is found, the form is filled once, and the step is set
 * by the CTA's state: an active CTA opens the setup complete step when no
 * step is requested, and a draft never opens it.
 *
 * @since n.e.x.t
 *
 * @param {string}   ctaType          The express setup CTA type, one of `EXPRESS_SETUP_CTAS`.
 * @param {Object}   options          Hook options.
 * @param {Function} options.fillForm Callback that fills the setup form from the CTA.
 * @return {(Object|null|undefined)} The CTA to edit; `null` if there is none; `undefined` while it is not known yet.
 */
export default function useEditedCTA(
	ctaType: ExpressSetupCTAType,
	{ fillForm }: { fillForm: ( cta: CTA ) => void }
): CTA | null | undefined {
	const [ ctaID, setCTAID ] = useCTAID();
	const [ step, setStep ] = useStep();

	// Only the `ctaID` the setup opens with is edited.
	const initialCTAID = useRef( ctaID ).current;

	const [ editedCTA, setEditedCTA ] = useState< CTA | null | undefined >(
		undefined
	);

	const isSettled = editedCTA !== undefined;

	const hasRequiredScopes: boolean = useSelect(
		( select: Select ) =>
			EXPRESS_SETUP_SCOPES.every(
				( scope ) => select( CORE_USER ).hasScope( scope ) === true
			),
		[]
	);

	const cta: CTA | null | undefined = useSelect(
		( select: Select ) => {
			if ( isSettled || ! hasRequiredScopes ) {
				return undefined;
			}

			if ( ! initialCTAID ) {
				return null;
			}

			const params: PublicationParams | null | undefined = select(
				MODULES_READER_REVENUE_MANAGER
			).getPublicationParams();

			if ( params === undefined ) {
				return undefined;
			}

			if ( params === null ) {
				return null;
			}

			const ctaResult: CTA | null | undefined = select(
				MODULES_READER_REVENUE_MANAGER
			).getCTA( initialCTAID );

			if ( ! ctaResult ) {
				return ctaResult;
			}

			const ctaTypeSlug =
				ctaResult.type in EXPRESS_SETUP_CTAS
					? EXPRESS_SETUP_CTAS[
							ctaResult.type as keyof typeof EXPRESS_SETUP_CTAS
					  ]
					: undefined;

			if ( ctaTypeSlug !== ctaType || ! isCTAState( ctaResult.state ) ) {
				return null;
			}

			return ctaResult;
		},
		[ ctaType, hasRequiredScopes, initialCTAID, isSettled ]
	);

	useEffect( () => {
		if ( isSettled || cta === undefined ) {
			return;
		}

		if ( cta === null ) {
			if ( initialCTAID ) {
				setCTAID();
			}

			setEditedCTA( null );

			return;
		}

		fillForm( cta );

		if ( cta.state === CTA_STATES.ACTIVE && ! step ) {
			setStep( EXPRESS_SETUP_STEPS.SETUP_COMPLETE );
		} else if (
			cta.state === CTA_STATES.DRAFT &&
			step === EXPRESS_SETUP_STEPS.SETUP_COMPLETE
		) {
			setStep();
		}

		setEditedCTA( cta );
	}, [ cta, fillForm, initialCTAID, isSettled, setCTAID, setStep, step ] );

	if ( isSettled ) {
		return editedCTA;
	}

	// With no `ctaID` there is nothing to read, so there is nothing to wait for.
	if ( hasRequiredScopes && ! initialCTAID ) {
		return null;
	}

	return undefined;
}
