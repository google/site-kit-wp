/**
 * Express setup progress utilities.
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
import { EXPRESS_SETUP_STEPS } from '@/js/modules/reader-revenue-manager/datastore/constants';

interface ProgressUpdateArgs {
	ctaType: string;
	stepSlug: EXPRESS_SETUP_STEPS;
	ctaID?: string;
	previousCTAID?: string;
	now: number;
}

type ProgressEntries = Record< string, number | null >;

export interface ProgressUpdate {
	lastActionedExpressSetups: ProgressEntries;
	completedExpressSetups?: ProgressEntries;
}

/**
 * Gets the user settings update that records an express setup's progress.
 *
 * Entries set to `null` are removed. Only the entries a case names are
 * included, so other entries keep their values.
 *
 * @since n.e.x.t
 *
 * @param {Object}              args               The arguments.
 * @param {string}              args.ctaType       The CTA type being set up.
 * @param {EXPRESS_SETUP_STEPS} args.stepSlug      The step that begins.
 * @param {string|undefined}    args.ctaID         The current `ctaID`, if any.
 * @param {string|undefined}    args.previousCTAID The `ctaID` last saved under, if any.
 * @param {number}              args.now           The current Unix timestamp in seconds.
 * @return {Object} The update to save.
 */
export function getProgressUpdate( {
	ctaType,
	stepSlug,
	ctaID,
	previousCTAID,
	now,
}: ProgressUpdateArgs ): ProgressUpdate {
	function getKey( id?: string ) {
		return `${ ctaType }:${ id || 'new' }`;
	}

	const currentKey = getKey( ctaID );
	const lastSavedKey = getKey( previousCTAID );
	const newCTAKey = getKey();

	// Remove the entry saved before the `ctaID` changed.
	const staleEntry =
		lastSavedKey !== currentKey ? { [ lastSavedKey ]: null } : {};

	if ( stepSlug === EXPRESS_SETUP_STEPS.SETUP_COMPLETE ) {
		return {
			lastActionedExpressSetups: {
				...staleEntry,
				[ newCTAKey ]: null,
				[ currentKey ]: null,
			},
			...( ctaID && { completedExpressSetups: { [ currentKey ]: now } } ),
		};
	}

	// The existing CTA screen ends the setup without completing it.
	if ( stepSlug === EXPRESS_SETUP_STEPS.EXISTING_CTA ) {
		return {
			lastActionedExpressSetups: { ...staleEntry, [ currentKey ]: null },
		};
	}

	return {
		lastActionedExpressSetups: { ...staleEntry, [ currentKey ]: now },
	};
}
