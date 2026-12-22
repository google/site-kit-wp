/**
 * Site Kit by Google, Copyright 2024 Google LLC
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
import { isPlainObject } from 'lodash';

/**
 * Internal dependencies
 */
import { get, invalidateCache, set } from 'googlesitekit-api';
import {
	combineStores,
	commonActions,
	createReducer,
	createRegistrySelector,
} from 'googlesitekit-data';
import { actions as errorStoreActions } from '@/js/googlesitekit/data/create-error-store';
import { createFetchStore } from '@/js/googlesitekit/data/create-fetch-store';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_SITE } from './constants';
const { clearActionError, setErrorForAction } = errorStoreActions;

const { getRegistry } = commonActions;

const SET_CONSENT_MODE_ENABLED = 'SET_CONSENT_MODE_ENABLED';
const INSTALL_ACTIVATE_WP_CONSENT_API_RESPONSE =
	'INSTALL_ACTIVATE_WP_CONSENT_API_RESPONSE';
const INSTALL_ACTIVATE_WP_CONSENT_API_FETCHING =
	'INSTALL_ACTIVATE_WP_CONSENT_API_FETCHING';
const RESET_ADS_CONNECTED = 'RESET_ADS_CONNECTED';

const settingsReducerCallback = createReducer( ( state, settings ) => {
	state.consentMode.settings = settings;
} );

const fetchGetConsentModeSettingsStore = createFetchStore( {
	baseName: 'getConsentModeSettings',
	controlCallback: () => {
		return get( 'core', 'site', 'consent-mode', null, {
			useCache: false,
		} );
	},
	reducerCallback: settingsReducerCallback,
} );

const fetchSaveConsentModeSettingsStore = createFetchStore( {
	baseName: 'saveConsentModeSettings',
	controlCallback: ( { settings } ) => {
		return set( 'core', 'site', 'consent-mode', { settings } );
	},
	reducerCallback: settingsReducerCallback,
	argsToParams: ( settings ) => {
		return { settings };
	},
	validateParams: ( { settings } ) => {
		invariant(
			isPlainObject( settings ),
			'settings must be a plain object.'
		);
	},
	isAction: true,
} );

const fetchGetConsentAPIInfoStore = createFetchStore( {
	baseName: 'getConsentAPIInfo',
	controlCallback: () => {
		return get( 'core', 'site', 'consent-api-info', null, {
			useCache: false,
		} );
	},
	reducerCallback: createReducer( ( state, apiInfo ) => {
		state.consentMode.apiInfo = apiInfo;
	} ),
} );

const fetchInstallActivateWPConsentAPI = createFetchStore( {
	baseName: 'installActivateWPConsentAPI',
	controlCallback: async ( { nonce } ) => {
		/**
		 * This function utilizes an AJAX approach instead of the standardized REST approach
		 * due to the requirement of the Plugin_Upgrader class, which relies on functions
		 * from `admin.php` among others. These functions are properly loaded during the
		 * AJAX callback, ensuring the installation and activation processes can execute correctly.
		 */
		const data = new FormData();
		data.append( 'action', 'install_activate_wp_consent_api' );
		data.append( '_ajax_nonce', nonce );

		const response = await fetch( global.ajaxurl, {
			method: 'POST',
			credentials: 'same-origin',
			body: data,
		} );

		return response.json();
	},
	argsToParams: ( { nonce } ) => {
		return {
			nonce,
		};
	},
	validateParams: ( { nonce } ) => {
		invariant( typeof nonce === 'string', 'nonce must be a string.' );
	},
	isAction: true,
} );

const fetchActivateConsentAPI = createFetchStore( {
	baseName: 'activateConsentAPI',
	controlCallback: () => {
		return set( 'core', 'site', 'consent-api-activate', null, {
			useCache: false,
		} );
	},
} );

const fetchGetAdsMeasurementStatusStore = createFetchStore( {
	baseName: 'getAdsMeasurementStatus',
	controlCallback: ( { useCache } ) => {
		return get( 'core', 'site', 'ads-measurement-status', null, {
			useCache,
		} );
	},
	reducerCallback: createReducer( ( state, response, { useCache } ) => {
		state.consentMode.adsConnected = response.connected;

		if ( ! useCache ) {
			state.consentMode.adsConnectedUncached = response.connected;
		}
	} ),
	argsToParams: ( { useCache } = {} ) => ( { useCache } ),
	validateParams: ( { useCache } ) => {
		invariant(
			typeof useCache === 'boolean',
			'useCache must be a boolean.'
		);
	},
} );

const baseInitialState = {
	consentMode: {
		settings: undefined,
		apiInfo: undefined,
		apiInstallResponse: undefined,
		isApiFetching: undefined,
		adsConnected: undefined,
		adsConnectedUncached: undefined,
	},
};

const baseActions = {
	/**
	 * Saves the consent mode settings.
	 *
	 * @since 1.122.0
	 *
	 * @return {Object} Object with `response` and `error`.
	 */
	*saveConsentModeSettings() {
		const { select } = yield getRegistry();
		const settings = select( CORE_SITE ).getConsentModeSettings();

		return yield fetchSaveConsentModeSettingsStore.actions.fetchSaveConsentModeSettings(
			settings
		);
	},

	/**
	 * Sets the consent mode enabled status.
	 *
	 * @since 1.122.0
	 *
	 * @param {string} enabled Consent mode enabled status.
	 * @return {Object} Redux-style action.
	 */
	setConsentModeEnabled( enabled ) {
		return {
			type: SET_CONSENT_MODE_ENABLED,
			payload: { enabled },
		};
	},

	/**
	 * Installs and activates the WP Consent API Plugin on the backend.
	 *
	 * @since 1.132.0
	 */
	*installActivateWPConsentAPI() {
		const registry = yield getRegistry();

		yield clearActionError( 'installActivateWPConsentAPI', [] );

		yield {
			type: INSTALL_ACTIVATE_WP_CONSENT_API_FETCHING,
			payload: true,
		};

		yield commonActions.await(
			registry.resolveSelect( CORE_USER ).getNonces()
		);
		const nonce = registry.select( CORE_USER ).getNonce( 'updates' );

		if ( nonce === undefined ) {
			const error = registry
				.select( CORE_USER )
				.getErrorForSelector( 'getNonces' );

			yield setErrorForAction( error, 'installActivateWPConsentAPI', [] );

			yield {
				type: INSTALL_ACTIVATE_WP_CONSENT_API_FETCHING,
				payload: false,
			};

			registry
				.dispatch( CORE_USER )
				.invalidateResolution( 'getNonces', [] );

			return;
		}

		const { response } =
			yield fetchInstallActivateWPConsentAPI.actions.fetchInstallActivateWPConsentAPI(
				{ nonce }
			);

		yield {
			type: INSTALL_ACTIVATE_WP_CONSENT_API_RESPONSE,
			payload: response,
		};

		yield {
			type: INSTALL_ACTIVATE_WP_CONSENT_API_FETCHING,
			payload: false,
		};

		// Fetch the latest info, if plugin is installed and activated it will show the success message.
		yield fetchGetConsentAPIInfoStore.actions.fetchGetConsentAPIInfo();
	},

	/**
	 * Activates the WP Consent API Plugin on the backend.
	 *
	 * @since 1.132.0
	 */
	*activateConsentAPI() {
		const response =
			yield fetchActivateConsentAPI.actions.fetchActivateConsentAPI();

		yield {
			type: INSTALL_ACTIVATE_WP_CONSENT_API_RESPONSE,
			payload: response,
		};

		// Fetch the latest info, if plugin is activated it will show the success message.
		yield fetchGetConsentAPIInfoStore.actions.fetchGetConsentAPIInfo();
	},

	/**
	 * Resets the Ads connection status, so the next read fetches it again.
	 *
	 * Call this after saving settings that the Ads connection status depends on.
	 *
	 * @since 1.194.0
	 */
	*resetAdsConnected() {
		const { dispatch } = yield getRegistry();

		yield commonActions.await(
			invalidateCache( 'core', 'site', 'ads-measurement-status' )
		);

		yield {
			type: RESET_ADS_CONNECTED,
			payload: {},
		};

		dispatch( CORE_SITE ).invalidateResolutionForStoreSelector(
			'isAdsConnected'
		);
		dispatch( CORE_SITE ).invalidateResolutionForStoreSelector(
			'isAdsConnectedUncached'
		);
	},
};

const baseControls = {};

const baseReducer = createReducer( ( state, { type, payload } ) => {
	switch ( type ) {
		case SET_CONSENT_MODE_ENABLED:
			state.consentMode.settings = state.consentMode.settings || {};
			state.consentMode.settings.enabled = !! payload.enabled;
			break;

		case INSTALL_ACTIVATE_WP_CONSENT_API_RESPONSE:
			state.consentMode.apiInstallResponse = payload;
			break;

		case INSTALL_ACTIVATE_WP_CONSENT_API_FETCHING:
			state.consentMode.isApiFetching = payload;
			break;

		case RESET_ADS_CONNECTED:
			state.consentMode.adsConnected = undefined;
			state.consentMode.adsConnectedUncached = undefined;
			break;

		default:
			break;
	}
} );

const baseSelectors = {
	/**
	 * Gets the consent mode settings.
	 *
	 * @since 1.122.0
	 *
	 * @param {Object} state Data store's state.
	 * @return {Object|undefined} Consent mode settings, or `undefined` if not loaded.
	 */
	getConsentModeSettings: ( state ) => {
		return state.consentMode.settings;
	},

	/**
	 * Gets the consent mode enabled status.
	 *
	 * @since 1.122.0
	 *
	 * @return {boolean|undefined} Consent mode enabled status, or `undefined` if not loaded.
	 */
	isConsentModeEnabled: createRegistrySelector( ( select ) => () => {
		const { enabled } = select( CORE_SITE ).getConsentModeSettings() || {};

		return enabled;
	} ),

	/**
	 * Gets the WP consent mode API info.
	 *
	 * @since 1.122.0
	 *
	 * @param {Object} state Data store's state.
	 * @return {Object|undefined} WP consent mode API info, or `undefined` if not loaded.
	 */
	getConsentAPIInfo: ( state ) => {
		return state.consentMode.apiInfo;
	},

	/**
	 * Gets the WP Consent API Install/Activate Response.
	 *
	 * @since 1.132.0
	 *
	 * @param {Object} state Data store's state.
	 * @return {Object|undefined} WP consent mode API response, or `undefined` if not loaded.
	 */
	getApiInstallResponse: ( state ) => {
		return state.consentMode.apiInstallResponse;
	},

	/**
	 * Gets the WP Consent API Install/Activate isApiFetching value.
	 *
	 * @since 1.132.0
	 *
	 * @param {Object} state Data store's state.
	 * @return {boolean|undefined} Gets the value if WP consent mode API is currently fetching, or `undefined` if not loaded.
	 */
	isApiFetching: ( state ) => {
		return state.consentMode.isApiFetching;
	},

	/**
	 * Returns true if Google Ads is in use, either through a linked Analytics & Ads
	 * account, an Ads conversion tracking ID, or via Analytics tag config.
	 *
	 * @since 1.124.0
	 * @since 1.125.0 Updated to consider Ads connection status via the Analytics tag config, and to source Conversion ID field from Ads module.
	 * @since 1.142.0 Updated to a simple selector which returns value from the state.
	 *
	 * @param {Object} state Data store's state.
	 * @return {boolean|undefined} True if Google Ads is in use, false otherwise. Undefined if the selectors have not loaded.
	 */
	isAdsConnected: ( state ) => {
		return state.consentMode.adsConnected;
	},

	/**
	 * Returns true if Google Ads is in use, but ensures fresh data is fetched.
	 *
	 * @since 1.151.0
	 *
	 * @param {Object} state Data store's state.
	 * @return {boolean|undefined} True if Google Ads is in use, false otherwise. Undefined if the selectors have not loaded.
	 */
	isAdsConnectedUncached: ( state ) => {
		return state.consentMode.adsConnectedUncached;
	},
};

const baseResolvers = {
	*getConsentModeSettings() {
		const { select } = yield getRegistry();

		if ( select( CORE_SITE ).getConsentModeSettings() ) {
			return;
		}

		yield fetchGetConsentModeSettingsStore.actions.fetchGetConsentModeSettings();
	},

	*getConsentAPIInfo() {
		const { select } = yield getRegistry();

		if ( select( CORE_SITE ).getConsentAPIInfo() ) {
			return;
		}

		yield fetchGetConsentAPIInfoStore.actions.fetchGetConsentAPIInfo();
	},

	*isAdsConnected() {
		const { select } = yield getRegistry();

		if ( select( CORE_SITE ).isAdsConnected() !== undefined ) {
			return;
		}

		yield fetchGetAdsMeasurementStatusStore.actions.fetchGetAdsMeasurementStatus(
			{ useCache: true }
		);
	},

	*isAdsConnectedUncached() {
		const { select } = yield getRegistry();

		if ( select( CORE_SITE ).isAdsConnectedUncached() !== undefined ) {
			return;
		}

		yield fetchGetAdsMeasurementStatusStore.actions.fetchGetAdsMeasurementStatus(
			{ useCache: false }
		);
	},
};

const store = combineStores(
	fetchGetConsentModeSettingsStore,
	fetchSaveConsentModeSettingsStore,
	fetchGetConsentAPIInfoStore,
	fetchInstallActivateWPConsentAPI,
	fetchActivateConsentAPI,
	fetchGetAdsMeasurementStatusStore,
	{
		initialState: baseInitialState,
		actions: baseActions,
		controls: baseControls,
		reducer: baseReducer,
		resolvers: baseResolvers,
		selectors: baseSelectors,
	}
);

export const initialState = store.initialState;
export const actions = store.actions;
export const controls = store.controls;
export const reducer = store.reducer;
export const resolvers = store.resolvers;
export const selectors = store.selectors;

export default store;
