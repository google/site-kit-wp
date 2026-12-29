/**
 * `modules/tagmanager` data store: versions.
 *
 * Site Kit by Google, Copyright 2021 Google LLC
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
import { get } from 'googlesitekit-api';
import {
	combineStores,
	commonActions,
	createReducer,
	createRegistrySelector,
} from 'googlesitekit-data';
import { createFetchStore } from '@/js/googlesitekit/data/create-fetch-store';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import {
	ENUM_CONVERSION_EVENTS,
	MODULES_ANALYTICS_4,
} from '@/js/modules/analytics-4/datastore/constants';
import { isValidGoogleTagID } from '@/js/modules/analytics-4/utils/validation';
import { MODULE_SLUG_TAGMANAGER } from '@/js/modules/tagmanager/constants';
import {
	isValidAccountID,
	isValidInternalContainerID,
} from '@/js/modules/tagmanager/util/validation';
import { MODULES_TAGMANAGER } from './constants';

// The conversion events Site Kit sends that a container's custom event triggers can also fire on.
const OVERLAPPING_CONVERSION_EVENTS = [
	ENUM_CONVERSION_EVENTS.PURCHASE,
	ENUM_CONVERSION_EVENTS.ADD_TO_CART,
	ENUM_CONVERSION_EVENTS.SUBMIT_LEAD_FORM,
	ENUM_CONVERSION_EVENTS.CONTACT,
];

/**
 * Gets the value of a parameter by key from a Tag Manager parameter list.
 *
 * @since n.e.x.t
 * @private
 *
 * @param {Array.<Object>} parameters Tag Manager parameter objects.
 * @param {string}         key        Parameter key to get the value for.
 * @return {(string|undefined)} Parameter value, or `undefined` if there is no parameter with the given key.
 */
function getParameterValue( parameters, key ) {
	return parameters.find( ( parameter ) => parameter.key === key )?.value;
}

/**
 * Gets the parameter lists of the event name conditions in a live container's custom event triggers.
 *
 * @since n.e.x.t
 * @private
 *
 * @param {(Object|null)} liveContainerVersion Live container version object, or `null` if none exists.
 * @param {string}        conditionType        Condition type to get, e.g. `equals` or `matchRegex`.
 * @return {Array.<Array.<Object>>} Parameter list of each condition of the given type on the built-in `{{_event}}` variable.
 */
function getEventNameConditions( liveContainerVersion, conditionType ) {
	if ( ! Array.isArray( liveContainerVersion?.trigger ) ) {
		return [];
	}

	return liveContainerVersion.trigger
		.filter( ( { type } ) => type === 'customEvent' )
		.flatMap( ( { customEventFilter = [] } ) => customEventFilter )
		.filter(
			( { type, parameter = [] } ) =>
				type === conditionType &&
				getParameterValue( parameter, 'arg0' ) === '{{_event}}'
		)
		.map( ( { parameter } ) => parameter );
}

/**
 * Checks whether an event name matches a Tag Manager `matchRegex` condition.
 *
 * @since n.e.x.t
 * @private
 *
 * @param {Array.<Object>} parameters Parameter list of the condition.
 * @param {string}         eventName  Event name to check.
 * @return {boolean} `true` if the event name matches, `false` if not or if the pattern is missing or invalid.
 */
function matchesRegexCondition( parameters, eventName ) {
	const pattern = getParameterValue( parameters, 'arg1' );

	if ( ! pattern ) {
		return false;
	}

	const ignoreCase =
		getParameterValue( parameters, 'ignore_case' ) === 'true';

	try {
		return new RegExp( pattern, ignoreCase ? 'i' : '' ).test( eventName );
	} catch {
		return false;
	}
}

/**
 * Resolves the Google Tag ID of a Google Tag object within a live container.
 *
 * @since n.e.x.t
 * @private
 *
 * @param {Function} select              Registry select function.
 * @param {string}   accountID           Account ID the container belongs to.
 * @param {string}   internalContainerID Internal container ID the Google Tag belongs to.
 * @param {Object}   googleTag           Google Tag object from the live container version.
 * @return {(string|null)} Google Tag ID if present and valid, otherwise `null`.
 */
function resolveGoogleTagID(
	select,
	accountID,
	internalContainerID,
	googleTag
) {
	if ( ! googleTag?.parameter ) {
		return null;
	}

	// Check if the tag ID is provided directly on the tag first.
	let tagID = getParameterValue( googleTag.parameter, 'tagId' );

	// If the tag ID is a variable, parse out the name and look up its value.
	if ( tagID?.startsWith( '{{' ) ) {
		tagID = tagID.replace( /(\{\{|\}\})/g, '' );
		const constantVariable = select(
			MODULES_TAGMANAGER
		).getLiveContainerVariable( accountID, internalContainerID, tagID );
		tagID = getParameterValue( constantVariable?.parameter || [], 'value' );
	}

	// Finally, check that whatever was found is a valid Google Tag ID.
	return isValidGoogleTagID( tagID ) ? tagID : null;
}

/**
 * Checks whether a live container has a Google Tag for the connected Analytics property.
 *
 * Expects the live container version to be loaded already.
 *
 * @since n.e.x.t
 * @private
 *
 * @param {Function} select              Registry select function.
 * @param {string}   accountID           Account ID the container belongs to.
 * @param {string}   internalContainerID Internal container ID to check.
 * @return {(boolean|undefined)} `true` if the container has a Google Tag for the connected Analytics property's measurement ID or Google Tag ID, `false` if not or if Analytics is not connected, or `undefined` if not loaded yet.
 */
function hasAnalyticsGoogleTag( select, accountID, internalContainerID ) {
	const isAnalyticsConnected = select( CORE_MODULES ).isModuleConnected(
		MODULE_SLUG_ANALYTICS_4
	);

	if ( isAnalyticsConnected === undefined ) {
		return undefined;
	}

	if ( ! isAnalyticsConnected ) {
		return false;
	}

	const measurementID = select( MODULES_ANALYTICS_4 ).getMeasurementID();
	const googleTagID = select( MODULES_ANALYTICS_4 ).getGoogleTagID();

	if ( measurementID === undefined || googleTagID === undefined ) {
		return undefined;
	}

	return select( MODULES_TAGMANAGER )
		.getLiveContainerGoogleTagIDs( accountID, internalContainerID )
		.some( ( tagID ) => [ measurementID, googleTagID ].includes( tagID ) );
}

/**
 * Checks whether a live container has a custom event trigger for a conversion event Site Kit sends.
 *
 * Expects the live container version to be loaded already.
 *
 * @since n.e.x.t
 * @private
 *
 * @param {Function} select              Registry select function.
 * @param {string}   accountID           Account ID the container belongs to.
 * @param {string}   internalContainerID Internal container ID to check.
 * @return {(boolean|undefined)} `true` if plugin conversion tracking is on and the container has a custom event trigger for one of its events, `false` if not, or `undefined` if not loaded yet.
 */
function hasConversionEventTrigger( select, accountID, internalContainerID ) {
	const isConversionTrackingEnabled =
		select( CORE_SITE ).isConversionTrackingEnabled();

	if ( isConversionTrackingEnabled === undefined ) {
		return undefined;
	}

	if ( ! isConversionTrackingEnabled ) {
		return false;
	}

	const customEventNames = select(
		MODULES_TAGMANAGER
	).getLiveContainerCustomEventNames( accountID, internalContainerID );
	const regexConditions = getEventNameConditions(
		select( MODULES_TAGMANAGER ).getLiveContainerVersion(
			accountID,
			internalContainerID
		),
		'matchRegex'
	);

	return OVERLAPPING_CONVERSION_EVENTS.some(
		( eventName ) =>
			customEventNames.includes( eventName ) ||
			regexConditions.some( ( parameters ) =>
				matchesRegexCondition( parameters, eventName )
			)
	);
}

const fetchGetLiveContainerVersionStore = createFetchStore( {
	baseName: 'getLiveContainerVersion',
	argsToParams: ( accountID, internalContainerID ) => {
		return { accountID, internalContainerID };
	},
	validateParams: ( { accountID, internalContainerID } = {} ) => {
		invariant(
			isValidAccountID( accountID ),
			'A valid accountID is required to fetch or receive a live container version.'
		);
		invariant(
			isValidInternalContainerID( internalContainerID ),
			'A valid internalContainerID is required to fetch or receive a live container version.'
		);
	},
	controlCallback: async ( { accountID, internalContainerID } ) => {
		try {
			return await get(
				'modules',
				MODULE_SLUG_TAGMANAGER,
				'live-container-version',
				{ accountID, internalContainerID },
				{ useCache: false }
			);
		} catch ( err ) {
			// If the container has no published version, it will error with a 404
			// and the message will be "Published container version not found".
			// If the user has no permission to access the container, the error is also a 404
			// with a different message. In this case or any other case, we want to display
			// the error message along with the option to retry, so we allow it to be thrown
			// but filter out the former case.
			if (
				404 === err.code &&
				err.message.includes( 'container version not found' )
			) {
				return null;
			}
			throw err;
		}
	},
	reducerCallback: createReducer(
		( state, liveContainerVersion, { accountID, internalContainerID } ) => {
			state.liveContainerVersions[
				`${ accountID }::${ internalContainerID }`
			] = liveContainerVersion;
		}
	),
} );

const baseInitialState = {
	liveContainerVersions: {},
};

const baseResolvers = {
	*getLiveContainerVersion( accountID, internalContainerID ) {
		if (
			! isValidAccountID( accountID ) ||
			! isValidInternalContainerID( internalContainerID )
		) {
			return;
		}

		const { select } = yield commonActions.getRegistry();

		if (
			undefined ===
			select( MODULES_TAGMANAGER ).getLiveContainerVersion(
				accountID,
				internalContainerID
			)
		) {
			yield fetchGetLiveContainerVersionStore.actions.fetchGetLiveContainerVersion(
				accountID,
				internalContainerID
			);
		}
	},
};

const baseSelectors = {
	/**
	 * Gets the first Google Tag object within the current live container for the given account and internal container ID.
	 *
	 * @since 1.121.0
	 *
	 * @param {Object} state               Data store's state.
	 * @param {string} accountID           Account ID the container belongs to.
	 * @param {string} internalContainerID Internal container ID to get the Analytics tag for.
	 * @return {(Object|null|undefined)} Live container Google tag object, `null` if none exists, or `undefined` if not loaded yet.
	 */
	getLiveContainerGoogleTag: createRegistrySelector(
		( select ) =>
			function ( state, accountID, internalContainerID ) {
				const liveContainerVersion = select(
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				if ( liveContainerVersion === undefined ) {
					return undefined;
				}

				if ( liveContainerVersion?.tag ) {
					return (
						liveContainerVersion.tag.find(
							( { type } ) => type === 'googtag'
						) || null
					);
				}

				return null;
			}
	),

	/**
	 * Gets the first Google Tag ID within the live container for the given account and container ID.
	 *
	 * @since 1.121.0
	 *
	 * @param {Object} state               Data store's state.
	 * @param {string} accountID           Account ID the container belongs to.
	 * @param {string} internalContainerID Internal container ID to get the Analytics tag for.
	 * @return {(string|null|undefined)} Google Tag ID if present and valid, `null` if none exists or not valid, or `undefined` if not loaded yet.
	 */
	getLiveContainerGoogleTagID: createRegistrySelector(
		( select ) =>
			function ( state, accountID, internalContainerID ) {
				const googleTag = select(
					MODULES_TAGMANAGER
				).getLiveContainerGoogleTag( accountID, internalContainerID );

				if ( googleTag === undefined ) {
					return undefined;
				}

				return resolveGoogleTagID(
					select,
					accountID,
					internalContainerID,
					googleTag
				);
			}
	),

	/**
	 * Gets the IDs of all Google Tags within the live container for the given account and container ID.
	 *
	 * @since n.e.x.t
	 *
	 * @param {Object} state               Data store's state.
	 * @param {string} accountID           Account ID the container belongs to.
	 * @param {string} internalContainerID Internal container ID to get the Google Tag IDs for.
	 * @return {(Array.<string>|undefined)} Valid Google Tag IDs, an empty array if there is no live container version or it has no Google Tags, or `undefined` if not loaded yet.
	 */
	getLiveContainerGoogleTagIDs: createRegistrySelector(
		( select ) =>
			function ( state, accountID, internalContainerID ) {
				const liveContainerVersion = select(
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				if ( liveContainerVersion === undefined ) {
					return undefined;
				}

				if ( ! Array.isArray( liveContainerVersion?.tag ) ) {
					return [];
				}

				return liveContainerVersion.tag
					.filter( ( { type } ) => type === 'googtag' )
					.map( ( googleTag ) =>
						resolveGoogleTagID(
							select,
							accountID,
							internalContainerID,
							googleTag
						)
					)
					.filter( Boolean );
			}
	),

	/**
	 * Gets the event names of the custom event triggers within the live container for the given account and container ID.
	 *
	 * Only triggers that fire on an exact event name match are included, i.e. those with
	 * an `equals` condition on the built-in `{{_event}}` variable.
	 *
	 * @since n.e.x.t
	 *
	 * @param {Object} state               Data store's state.
	 * @param {string} accountID           Account ID the container belongs to.
	 * @param {string} internalContainerID Internal container ID to get the custom event names for.
	 * @return {(Array.<string>|undefined)} Custom event names, an empty array if there is no live container version or it has no triggers, or `undefined` if not loaded yet.
	 */
	getLiveContainerCustomEventNames: createRegistrySelector(
		( select ) =>
			function ( state, accountID, internalContainerID ) {
				const liveContainerVersion = select(
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				if ( liveContainerVersion === undefined ) {
					return undefined;
				}

				return getEventNameConditions( liveContainerVersion, 'equals' )
					.map( ( parameters ) =>
						getParameterValue( parameters, 'arg1' )
					)
					.filter( Boolean );
			}
	),

	/**
	 * Gets a Google Tag ID, if any, for the currently selected GTM account and container.
	 *
	 * @since 1.121.0
	 *
	 * @return {(string|null|undefined)} Google Tag ID string, or `null` if none, or `undefined` if not fully loaded.
	 */
	getCurrentGTMGoogleTagID: createRegistrySelector(
		( select ) =>
			function () {
				const accountID = select( MODULES_TAGMANAGER ).getAccountID();

				if ( ! isValidAccountID( accountID ) ) {
					return null;
				}

				const internalContainerID =
					select( MODULES_TAGMANAGER ).getInternalContainerID();

				if ( ! isValidInternalContainerID( internalContainerID ) ) {
					return null;
				}

				return select( MODULES_TAGMANAGER ).getLiveContainerGoogleTagID(
					accountID,
					internalContainerID
				);
			}
	),

	/**
	 * Checks whether the live container of the currently selected GTM account and container overlaps with Site Kit's tracking.
	 *
	 * The container overlaps when it has a Google Tag for the connected Analytics property's
	 * measurement ID or Google Tag ID, or, while plugin conversion tracking is on, a custom
	 * event trigger that fires on one of the conversion events Site Kit sends, matched either
	 * by its exact name or by a regular expression.
	 *
	 * @since n.e.x.t
	 *
	 * @return {(boolean|undefined)} `true` if the container overlaps with Site Kit's tracking, `false` if not or if no valid container is selected, or `undefined` if not fully loaded.
	 */
	hasCurrentContainerTrackingOverlap: createRegistrySelector(
		( select ) =>
			function () {
				const accountID = select( MODULES_TAGMANAGER ).getAccountID();
				const internalContainerID =
					select( MODULES_TAGMANAGER ).getInternalContainerID();

				if (
					! isValidAccountID( accountID ) ||
					! isValidInternalContainerID( internalContainerID )
				) {
					return false;
				}

				const liveContainerVersion = select(
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				if ( liveContainerVersion === undefined ) {
					return undefined;
				}

				if ( ! liveContainerVersion ) {
					return false;
				}

				const hasGoogleTagOverlap = hasAnalyticsGoogleTag(
					select,
					accountID,
					internalContainerID
				);
				const hasConversionEventOverlap = hasConversionEventTrigger(
					select,
					accountID,
					internalContainerID
				);

				if ( hasGoogleTagOverlap || hasConversionEventOverlap ) {
					return true;
				}

				if (
					hasGoogleTagOverlap === undefined ||
					hasConversionEventOverlap === undefined
				) {
					return undefined;
				}

				return false;
			}
	),

	/**
	 * Gets the live container variable object by the given name for the given account and container ID.
	 *
	 * @since 1.18.0
	 *
	 * @param {Object} state               Data store's state.
	 * @param {string} accountID           Account ID the container belongs to.
	 * @param {string} internalContainerID Internal container ID to get version for.
	 * @param {string} variableName        Variable name to retrive.
	 * @return {(Object|null|undefined)} Live container version object, `null` if none exists, or `undefined` if not loaded yet.
	 */
	getLiveContainerVariable: createRegistrySelector(
		( select ) =>
			function ( state, accountID, internalContainerID, variableName ) {
				const liveContainerVersion = select(
					MODULES_TAGMANAGER
				).getLiveContainerVersion( accountID, internalContainerID );

				if ( liveContainerVersion === undefined ) {
					return undefined;
				}

				if ( liveContainerVersion?.variable ) {
					return (
						liveContainerVersion.variable.find(
							( { name } ) => name === variableName
						) || null
					);
				}

				return null;
			}
	),

	/**
	 * Gets the live container version for the given account and container IDs.
	 *
	 * @since 1.11.0
	 *
	 * @param {Object} state               Data store's state.
	 * @param {string} accountID           Account ID the container belongs to.
	 * @param {string} internalContainerID Internal container ID to get version for.
	 * @return {(Object|null|undefined)} Live container version object, `null` if none exists, or `undefined` if not loaded yet.
	 */
	getLiveContainerVersion( state, accountID, internalContainerID ) {
		return state.liveContainerVersions[
			`${ accountID }::${ internalContainerID }`
		];
	},

	/**
	 * Checks whether or not the live container version is being fetched for the given account and container IDs.
	 *
	 * @since 1.11.0
	 *
	 * @param {Object} state               Data store's state.
	 * @param {string} accountID           Account ID the container belongs to.
	 * @param {string} internalContainerID Internal container ID to get version for.
	 * @return {(boolean|undefined)} True if the live container version is being fetched, otherwise false.
	 */
	isDoingGetLiveContainerVersion: createRegistrySelector(
		( select ) => ( state, accountID, internalContainerID ) => {
			return select(
				MODULES_TAGMANAGER
			).isFetchingGetLiveContainerVersion(
				accountID,
				internalContainerID
			);
		}
	),
};

const store = combineStores( fetchGetLiveContainerVersionStore, {
	initialState: baseInitialState,
	resolvers: baseResolvers,
	selectors: baseSelectors,
} );

export const {
	initialState,
	actions,
	controls,
	reducer,
	resolvers,
	selectors,
} = store;

export default store;
