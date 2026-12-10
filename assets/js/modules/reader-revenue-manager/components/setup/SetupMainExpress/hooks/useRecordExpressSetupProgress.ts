/**
 * Reader Revenue Manager express setup `useRecordExpressSetupProgress` hook.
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
import { useEffect, useRef } from 'react';

/**
 * Internal dependencies
 */
import { useDispatch } from 'googlesitekit-data';
import {
	EXPRESS_SETUP_STEPS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { getProgressUpdate } from '@/js/modules/reader-revenue-manager/utils/progress';
import useCTAID from './useCTAID';

/**
 * Records the user's progress through an express setup in their
 * `lastActionedExpressSetups` user setting.
 *
 * Saves the current time against the setup's entry each time a step begins.
 * The entry is keyed by the setup's `ctaID` when it has one, and by `new`
 * when it does not. Adding or removing the `ctaID` moves the entry to its new
 * key. The setup complete and existing CTA steps remove the entry. Only the
 * setup complete step records a completion, in `completedExpressSetups`, when
 * the setup has a `ctaID`. See `getProgressUpdate()` for each case.
 *
 * Saves run one after another, in the order they were requested. They are
 * not awaited by the step, so it works the same whether they succeed or fail.
 *
 * @since 1.191.0
 * @since 1.192.0 Records the completed setup in `completedExpressSetups`.
 * @since n.e.x.t Keys the entry by the `ctaID`, and saves when it is added or removed.
 *
 * @param {string}                          ctaType  The CTA type being set up.
 * @param {EXPRESS_SETUP_STEPS | undefined} stepSlug The current step's slug, or `undefined` while it is resolving.
 * @return {void}
 */
export default function useRecordExpressSetupProgress(
	ctaType: string,
	stepSlug: EXPRESS_SETUP_STEPS | undefined
): void {
	const { clearActionErrors, saveUserSettings } = useDispatch(
		MODULES_READER_REVENUE_MANAGER
	);

	const [ ctaID ] = useCTAID();

	// The `ctaID` the hook last saved under, so a `ctaID` added or removed
	// is told apart from one already set when the hook mounted.
	const savedCTAIDRef = useRef( ctaID );
	const queueRef = useRef< Promise< void > >( Promise.resolve() );

	useEffect( () => {
		if ( stepSlug === undefined ) {
			return;
		}

		// The reference date only holds the date, while this records the
		// actual time the user was last active in the setup.
		const now = Math.floor( Date.now() / 1000 ); // eslint-disable-line sitekit/no-direct-date

		const update = getProgressUpdate( {
			ctaType,
			stepSlug,
			ctaID,
			previousCTAID: savedCTAIDRef.current,
			now,
		} );
		savedCTAIDRef.current = ctaID;

		async function storeProgress() {
			try {
				const { error } = await saveUserSettings( update );

				if ( error ) {
					// If an error occurs, don't expose it to the user.
					clearActionErrors( 'saveUserSettings' );
				}
			} catch {
				// A failed save must not stop the saves after it.
			}
		}

		queueRef.current = queueRef.current.then( storeProgress );
	}, [ ctaType, stepSlug, ctaID, saveUserSettings, clearActionErrors ] );
}
