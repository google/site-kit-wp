/**
 * `core/site` data store: handle "Auto-updating" of Site Kit plugin in WordPress.
 *
 * Site Kit by Google, Copyright 2022 Google LLC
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
import invariant from 'invariant';

/**
 * Internal dependencies
 */
import {
	combineStores,
	commonActions,
	createRegistrySelector,
} from 'googlesitekit-data';
import { actions as errorStoreActions } from '@/js/googlesitekit/data/create-error-store';
import { createFetchStore } from '@/js/googlesitekit/data/create-fetch-store';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { parseJSONResponse } from '@/js/util/errors';
import { CORE_SITE } from './constants';

const { setErrorForAction, clearActionError } = errorStoreActions;

const fetchEnableAutoUpdateStore = createFetchStore( {
	baseName: 'enableAutoUpdate',
	isAction: true,
	controlCallback: async ( { nonce, pluginBasename } ) => {
		const data = new FormData();
		data.append( 'action', 'toggle-auto-updates' );
		data.append( '_ajax_nonce', nonce );
		data.append( 'state', 'enable' );
		data.append( 'type', 'plugin' );
		data.append( 'asset', pluginBasename );

		const response = await fetch( global.ajaxurl, {
			method: 'POST',
			credentials: 'same-origin',
			body: data,
		} );

		return parseJSONResponse( response );
	},
	argsToParams: ( { nonce, pluginBasename } ) => {
		return {
			nonce,
			pluginBasename,
		};
	},
	validateParams: ( { nonce, pluginBasename } ) => {
		invariant( typeof nonce === 'string', 'nonce must be a string.' );
		invariant(
			typeof pluginBasename === 'string',
			'pluginBasename must be a string.'
		);
	},
} );

const baseInitialState = {};

const baseActions = {
	/**
	 * Enables auto updates for Site Kit.
	 *
	 * @since 1.93.0
	 */
	*enableAutoUpdate() {
		yield clearActionError( 'enableAutoUpdate', [] );

		const registry = yield commonActions.getRegistry();

		yield commonActions.await(
			registry.resolveSelect( CORE_USER ).getNonces()
		);
		yield commonActions.await(
			registry.resolveSelect( CORE_SITE ).getSiteInfo()
		);

		const nonce = registry.select( CORE_USER ).getNonce( 'updates' );
		const pluginBasename = registry.select( CORE_SITE ).getPluginBasename();

		const { response, error } =
			yield fetchEnableAutoUpdateStore.actions.fetchEnableAutoUpdate( {
				nonce,
				pluginBasename,
			} );

		if ( response?.success ) {
			registry.dispatch( CORE_SITE ).setSiteKitAutoUpdatesEnabled( true );
		}

		if ( error ) {
			yield setErrorForAction( error, 'enableAutoUpdate', [] );
		}
	},
};

const baseSelectors = {
	/**
	 * Checks if enableAutoUpdate action is in-process.
	 *
	 * @since 1.93.0
	 *
	 * @param {Object} state          Data store's state.
	 * @param {string} nonce          The nonce string.
	 * @param {string} pluginBasename The plugin base name.
	 * @return {boolean} `true` if enableAutoUpdate is in-flight; `false` if not.
	 */
	isDoingEnableAutoUpdate: createRegistrySelector( ( select ) => () => {
		const nonce = select( CORE_USER ).getNonce( 'updates' );
		const pluginBasename = select( CORE_SITE ).getPluginBasename();

		if ( nonce === undefined || pluginBasename === undefined ) {
			return false;
		}

		return select( CORE_SITE ).isFetchingEnableAutoUpdate( {
			nonce,
			pluginBasename,
		} );
	} ),
};

const store = combineStores( fetchEnableAutoUpdateStore, {
	initialState: baseInitialState,
	actions: baseActions,
	selectors: baseSelectors,
} );

export const initialState = store.initialState;
export const actions = store.actions;
export const controls = store.controls;
export const reducer = store.reducer;
export const resolvers = store.resolvers;
export const selectors = store.selectors;

export default store;
