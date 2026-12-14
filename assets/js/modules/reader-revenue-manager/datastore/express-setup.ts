/**
 * `modules/reader-revenue-manager` data store: express setup.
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
import {
	type Select,
	combineStores,
	createRegistrySelector,
} from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { EXPRESS_SETUP_SCOPES } from './constants';

const baseSelectors = {
	/**
	 * Determines whether the user has granted the common scopes every express setup
	 * flow needs.
	 *
	 * @since n.e.x.t
	 *
	 * @return {(boolean|undefined)} `true` if every express setup scope is granted, `false` if not,
	 * or `undefined` while the granted scopes are loading.
	 */
	hasExpressSetupScopes: createRegistrySelector(
		( select: Select ) => (): boolean | undefined => {
			const grantedScopes: string[] | undefined =
				select( CORE_USER ).getGrantedScopes();

			if ( grantedScopes === undefined ) {
				return undefined;
			}

			return EXPRESS_SETUP_SCOPES.every( ( scope ) =>
				grantedScopes.includes( scope )
			);
		}
	),
};

interface Store {
	initialState: Record< string, unknown >;
	actions: Record< string, unknown >;
	controls: Record< string, unknown >;
	reducer: Record< string, unknown >;
	resolvers: Record< string, unknown >;
	selectors: Record< string, unknown >;
}

const store = combineStores( {
	selectors: baseSelectors,
} ) as Store;

export const initialState = store.initialState;
export const actions = store.actions;
export const controls = store.controls;
export const reducer = store.reducer;
export const resolvers = store.resolvers;
export const selectors = store.selectors;

export default store;
