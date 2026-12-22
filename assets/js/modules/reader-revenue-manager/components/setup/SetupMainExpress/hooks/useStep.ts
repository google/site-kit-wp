/**
 * Reader Revenue Manager express setup `useStep` hook.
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
import { useCallback } from 'react';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import useQueryArg from '@/js/hooks/useQueryArg';
import { EXPRESS_SETUP_STEP_UI_KEY } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';

/**
 * Returns the current express setup step slug and a setter.
 *
 * Setting the query arg alone is not enough to trigger a re-render so this
 * hook provides a utility for using the UI datastore to manage the current
 * step while syncing it with the query arg.
 *
 * Calling the setter without a value removes the step, including from the URL.
 *
 * Which step a flow opens on, and where it navigates to, is owned by the flow
 * itself through `useSetupFlow()`.
 *
 * @since 1.187.0
 * @since 1.190.0 Reduced to reading and writing the step, without resolving it.
 * @since n.e.x.t The setter removes the step when called without a value.
 *
 * @return {Array} Value and setter tuple.
 */
export default function useStep(): [
	string | undefined,
	( newValue?: string ) => void
] {
	const { setValue } = useDispatch( CORE_UI );
	const [ queryArg, setQueryArg ] = useQueryArg< string >( 'step' );

	const step: string | undefined = useSelect(
		( select: Select ) => {
			const value = select( CORE_UI ).getValue(
				EXPRESS_SETUP_STEP_UI_KEY
			);

			// A removed step is stored as `null`, as each `useQueryArg()` call
			// keeps its own copy of the query arg, which would still hold it.
			if ( value === null ) {
				return undefined;
			}

			return value || queryArg;
		},
		[ queryArg ]
	);

	const setStep = useCallback(
		( newValue?: string ) => {
			setValue( EXPRESS_SETUP_STEP_UI_KEY, newValue ?? null );
			setQueryArg( newValue );
		},
		[ setQueryArg, setValue ]
	);

	return [ step, setStep ];
}
