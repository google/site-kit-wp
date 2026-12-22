/**
 * Reader Revenue Manager express setup `useHasPreExistingCTAs` hook.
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
import { Select, useSelect } from 'googlesitekit-data';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA,
	CTA_STATES,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { getCTAID } from '@/js/modules/reader-revenue-manager/utils/ctas';
import useCTAID from './useCTAID';

/**
 * Determines whether the connected publication has active CTAs other than the
 * one being set up in this setup flow.
 *
 * The CTA being set up is identified by the `ctaID` query argument, and CTAs
 * that are not in the `ACTIVE` state, such as drafts, are not counted.
 *
 * @since 1.189.0
 * @since n.e.x.t Counts only active CTAs other than the one identified by `ctaID`.
 *
 * @return {(boolean|undefined)} `true` when there are other active CTAs, `false` when
 *                               there are none, `undefined` while the CTAs are loading.
 */
export default function useHasPreExistingCTAs(): boolean | undefined {
	const [ ctaID ] = useCTAID();

	const ctas: CTA[] | undefined = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER ).getCTAs(),
		[]
	);

	if ( ctas === undefined ) {
		return undefined;
	}

	return ctas.some(
		( cta ) =>
			cta.state === CTA_STATES.ACTIVE && getCTAID( cta.name ) !== ctaID
	);
}
