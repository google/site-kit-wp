/**
 * `modules/analytics-4` data store: partial data store.
 *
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

/**
 * Internal dependencies
 */
import { set } from 'googlesitekit-api';
import {
	combineStores,
	commonActions,
	createRegistrySelector,
} from 'googlesitekit-data';
import { createFetchStore } from '@/js/googlesitekit/data/create-fetch-store';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { getPropertyCreateDate } from '@/js/modules/analytics-4/utils/property-create-date';
import {
	CUSTOM_DIMENSION_DEFINITIONS,
	MODULES_ANALYTICS_4,
	RESOURCE_TYPES,
	RESOURCE_TYPE_AUDIENCE,
	RESOURCE_TYPE_CUSTOM_DIMENSION,
	RESOURCE_TYPE_PROPERTY,
} from './constants';

const postTypeDimension =
	CUSTOM_DIMENSION_DEFINITIONS.googlesitekit_post_type.parameterName;

const fetchSaveResourceDataAvailabilityDateStore = createFetchStore( {
	baseName: 'saveResourceDataAvailabilityDate',
	controlCallback: ( { resourceSlug, resourceType, date } ) =>
		set(
			'modules',
			MODULE_SLUG_ANALYTICS_4,
			'save-resource-data-availability-date',
			{
				resourceSlug,
				resourceType,
				date,
			}
		),
	argsToParams: ( resourceSlug, resourceType, date ) => ( {
		resourceSlug,
		resourceType,
		date,
	} ),
	validateParams: ( { resourceSlug, resourceType, date } ) => {
		invariant(
			'string' === typeof resourceSlug && resourceSlug.length > 0,
			'resourceSlug must be a non-empty string.'
		);

		invariant(
			RESOURCE_TYPES.includes( resourceType ),
			'resourceType must be a valid resource type.'
		);

		invariant( Number.isInteger( date ), 'date must be an integer.' );
	},
	isAction: true,
} );

const baseActions = {};

const baseControls = {};

const baseResolvers = {
	*getResourceDataAvailabilityDate( resourceSlug, resourceType ) {
		const { dispatch, select, resolveSelect } =
			yield commonActions.getRegistry();

		if (
			select( MODULES_ANALYTICS_4 ).getResourceDataAvailabilityDate(
				resourceSlug,
				resourceType
			) !== undefined
		) {
			return;
		}

		// Module data needs to be resolved to determine the resource data availability date.
		yield commonActions.await(
			resolveSelect( MODULES_ANALYTICS_4 ).getModuleData()
		);

		const resourceAvailabilityDates =
			select( MODULES_ANALYTICS_4 ).getResourceDataAvailabilityDates();

		if (
			resourceAvailabilityDates[ resourceType ][ resourceSlug ] ===
			undefined
		) {
			// Ensure the settings are loaded.
			yield commonActions.await(
				Promise.all( [
					resolveSelect( MODULES_ANALYTICS_4 ).getSettings(),
					resolveSelect( MODULES_ANALYTICS_4 ).getAudienceSettings(),
				] )
			);

			// Validate if the resourceSlug is a valid resource.
			switch ( resourceType ) {
				case RESOURCE_TYPE_AUDIENCE:
					yield commonActions.await(
						resolveSelect(
							MODULES_ANALYTICS_4
						).getOrSyncAvailableAudiences()
					);

					if (
						! select( MODULES_ANALYTICS_4 ).hasAudiences(
							resourceSlug
						)
					) {
						return;
					}
					break;

				case RESOURCE_TYPE_CUSTOM_DIMENSION:
					if (
						! select( MODULES_ANALYTICS_4 ).hasCustomDimensions(
							resourceSlug
						)
					) {
						return;
					}
					break;

				case RESOURCE_TYPE_PROPERTY:
					if (
						select( MODULES_ANALYTICS_4 ).getPropertyID() !==
						resourceSlug
					) {
						return;
					}
					break;

				default:
					return;
			}

			yield commonActions.await(
				resolveSelect( CORE_USER ).getAuthentication()
			);

			// Return early if user is not authenticated.
			if ( ! select( CORE_USER ).isAuthenticated() ) {
				yield dispatch(
					MODULES_ANALYTICS_4
				).setResourceDataAvailabilityDate(
					resourceSlug,
					resourceType,
					0
				);
				return;
			}

			const reportArgs = yield commonActions.await(
				resolveSelect(
					MODULES_ANALYTICS_4
				).getPartialDataReportOptions( resourceSlug, resourceType )
			);

			// Return early if reportArgs is not available.
			if ( ! reportArgs ) {
				return;
			}

			const report = yield commonActions.await(
				resolveSelect( MODULES_ANALYTICS_4 ).getReport( reportArgs )
			);

			const hasReportError = !! select(
				MODULES_ANALYTICS_4
			).getErrorForSelector( 'getReport', [ reportArgs ] );

			const isDataAvailable =
				! hasReportError &&
				report?.rows?.[ 0 ]?.dimensionValues?.[ 0 ]?.value?.length;

			if ( isDataAvailable ) {
				const dataAvailabilityDate = Number(
					report.rows[ 0 ].dimensionValues[ 0 ].value
				);

				yield dispatch(
					MODULES_ANALYTICS_4
				).setResourceDataAvailabilityDate(
					resourceSlug,
					resourceType,
					dataAvailabilityDate
				);

				yield fetchSaveResourceDataAvailabilityDateStore.actions.fetchSaveResourceDataAvailabilityDate(
					resourceSlug,
					resourceType,
					dataAvailabilityDate
				);
			} else {
				yield dispatch(
					MODULES_ANALYTICS_4
				).setResourceDataAvailabilityDate(
					resourceSlug,
					resourceType,
					0
				);
			}
		}
	},

	*getPartialDataReportOptions() {
		const { resolveSelect } = yield commonActions.getRegistry();

		yield commonActions.await(
			resolveSelect( MODULES_ANALYTICS_4 ).getPropertyCreateTime()
		);
	},
};

const baseSelectors = {
	/**
	 * Gets the data availability date for a specific resource.
	 *
	 * @since 1.127.0
	 *
	 * @param {Object} state        Data store's state.
	 * @param {string} resourceSlug Resource slug.
	 * @param {string} resourceType Resource type.
	 * @return {number} Resource data availability date. Undefined if not loaded.
	 */
	getResourceDataAvailabilityDate: createRegistrySelector(
		( select ) => ( state, resourceSlug, resourceType ) =>
			select( MODULES_ANALYTICS_4 ).getModuleData()
				?.resourceAvailabilityDates?.[ resourceType ]?.[ resourceSlug ]
	),

	/**
	 * Gets whether the given resource is in partial data state.
	 *
	 * @since 1.127.0
	 *
	 * @param {Object} state        Data store's state.
	 * @param {string} resourceSlug Resource slug.
	 * @param {string} resourceType Resource type.
	 * @return {boolean} Returns TRUE if partial data, otherwise FALSE or undefined while loading.
	 */
	isResourcePartialData: createRegistrySelector(
		( select ) => ( state, resourceSlug, resourceType ) => {
			invariant(
				'string' === typeof resourceSlug && resourceSlug.length > 0,
				'resourceSlug must be a non-empty string.'
			);
			invariant(
				RESOURCE_TYPES.includes( resourceType ),
				'resourceType must be a valid resource type.'
			);

			const analyticsGatheringData =
				select( MODULES_ANALYTICS_4 ).isGatheringData();

			if ( analyticsGatheringData === undefined ) {
				return undefined;
			}

			// If the GA property is in gathering data state, the resource is in partial data state.
			if ( analyticsGatheringData ) {
				return true;
			}

			const dataAvailabilityDate = select(
				MODULES_ANALYTICS_4
			).getResourceDataAvailabilityDate( resourceSlug, resourceType );

			if ( dataAvailabilityDate === undefined ) {
				return undefined;
			}

			// Assume partial data if the data availability date is not available.
			if ( dataAvailabilityDate === 0 ) {
				return true;
			}

			const { startDate } = select( CORE_USER ).getDateRangeDates();

			// TODO: use `replaceAll` instead when we upgrade our Node version.
			const startDateYYYYMMDD = Number( startDate.replace( /-/g, '' ) );

			return dataAvailabilityDate > startDateYYYYMMDD;
		}
	),

	/**
	 * Gets whether the given audience is in partial data state.
	 *
	 * @since 1.127.0
	 *
	 * @param {Object} state                Data store's state.
	 * @param {string} audienceResourceName Audience resource name.
	 * @return {boolean} Returns TRUE if partial data, otherwise FALSE or undefined while loading.
	 */
	isAudiencePartialData: createRegistrySelector(
		( select ) => ( state, audienceResourceName ) =>
			select( MODULES_ANALYTICS_4 ).isResourcePartialData(
				audienceResourceName,
				RESOURCE_TYPE_AUDIENCE
			)
	),

	/**
	 * Gets whether the given custom dimension is in partial data state.
	 *
	 * @since 1.127.0
	 *
	 * @param {Object} state               Data store's state.
	 * @param {string} customDimensionSlug Custom dimension slug.
	 * @return {boolean} Returns TRUE if partial data, otherwise FALSE or undefined while loading.
	 */
	isCustomDimensionPartialData: createRegistrySelector(
		( select ) => ( state, customDimensionSlug ) =>
			select( MODULES_ANALYTICS_4 ).isResourcePartialData(
				customDimensionSlug,
				RESOURCE_TYPE_CUSTOM_DIMENSION
			)
	),

	/**
	 * Checks whether the Partial data badges on the audience tiles can still change.
	 *
	 * The three dates a badge weighs — the property's, the audience's and the post type
	 * dimension's — are each looked up on demand, so badges would otherwise appear one by
	 * one as the answers land.
	 *
	 * @since 1.189.0
	 *
	 * @param {Object}   state                 Data store's state.
	 * @param {string[]} audienceResourceNames Resource names of the audiences on show.
	 * @return {boolean} TRUE while a badge can still change, otherwise FALSE.
	 */
	isLoadingAudienceTilePartialData: createRegistrySelector(
		( select ) => ( state, audienceResourceNames ) => {
			// Settings landing is what says the property ID is knowable, rather than the
			// property ID itself: a view-only reader is never sent one, so waiting on the
			// value would hold the badges back for good.
			const settings = select( MODULES_ANALYTICS_4 ).getSettings();

			// The badges read all three of these before they read a single date.
			if (
				settings === undefined ||
				select( MODULES_ANALYTICS_4 ).isGatheringData() === undefined ||
				select( MODULES_ANALYTICS_4 ).getOrSyncAvailableAudiences() ===
					undefined
			) {
				return true;
			}

			const { propertyID } = settings;

			const resources = [
				// A reader without a property has no date to wait for on it.
				...( propertyID
					? [ [ propertyID, RESOURCE_TYPE_PROPERTY ] ]
					: [] ),
				[ postTypeDimension, RESOURCE_TYPE_CUSTOM_DIMENSION ],
				...audienceResourceNames.map( ( audienceResourceName ) => [
					audienceResourceName,
					RESOURCE_TYPE_AUDIENCE,
				] ),
			];

			function isDateLoading( args ) {
				return (
					select(
						MODULES_ANALYTICS_4
					).getResourceDataAvailabilityDate( ...args ) ===
						undefined &&
					! select( MODULES_ANALYTICS_4 ).hasFinishedResolution(
						'getResourceDataAvailabilityDate',
						args
					)
				);
			}

			return resources.some( isDateLoading );
		}
	),

	/**
	 * Gets whether the given property is in partial data state.
	 *
	 * @since 1.127.0
	 *
	 * @param {Object} state      Data store's state.
	 * @param {string} propertyID Property ID.
	 * @return {boolean} Returns TRUE if partial data, otherwise FALSE or undefined while loading.
	 */
	isPropertyPartialData: createRegistrySelector(
		( select ) => ( state, propertyID ) =>
			select( MODULES_ANALYTICS_4 ).isResourcePartialData(
				propertyID,
				RESOURCE_TYPE_PROPERTY
			)
	),

	/**
	 * Gets whether the Partial data badge shows beside an audience tile's name.
	 *
	 * A tile shows one badge at most. The property's own partial data covers the whole
	 * tile, so it clears this one, and a Site Kit audience never shows it.
	 *
	 * @since 1.189.0
	 *
	 * @param {Object} state                Data store's state.
	 * @param {string} audienceResourceName Audience resource name.
	 * @return {(boolean|undefined)} TRUE when the badge shows, FALSE when it does not, undefined when there is no answer yet.
	 */
	isAudienceTilePartialData: createRegistrySelector(
		( select ) => ( state, audienceResourceName ) => {
			const propertyID = select( MODULES_ANALYTICS_4 ).getPropertyID();
			const isSiteKitAudience =
				select( MODULES_ANALYTICS_4 ).isSiteKitAudience(
					audienceResourceName
				);

			if ( propertyID === undefined || isSiteKitAudience === undefined ) {
				return undefined;
			}

			if ( isSiteKitAudience || ! propertyID ) {
				return false;
			}

			const isPropertyPartialData = select(
				MODULES_ANALYTICS_4
			).isResourcePartialData( propertyID, RESOURCE_TYPE_PROPERTY );

			if ( isPropertyPartialData === undefined ) {
				return undefined;
			}

			if ( isPropertyPartialData ) {
				return false;
			}

			return select( MODULES_ANALYTICS_4 ).isResourcePartialData(
				audienceResourceName,
				RESOURCE_TYPE_AUDIENCE
			);
		}
	),

	/**
	 * Gets whether the Partial data badge shows on an audience tile's top content list.
	 *
	 * The badge beside the audience name takes precedence, so this one only shows once
	 * both the property and the audience have finished collecting.
	 *
	 * @since 1.189.0
	 *
	 * @param {Object} state                Data store's state.
	 * @param {string} audienceResourceName Audience resource name.
	 * @return {(boolean|undefined)} TRUE when the badge shows, FALSE when it does not, undefined when there is no answer yet.
	 */
	isAudienceTileTopContentPartialData: createRegistrySelector(
		( select ) => ( state, audienceResourceName ) => {
			const isTilePartialData =
				select( MODULES_ANALYTICS_4 ).isAudienceTilePartialData(
					audienceResourceName
				);

			if ( isTilePartialData === undefined ) {
				return undefined;
			}

			const propertyID = select( MODULES_ANALYTICS_4 ).getPropertyID();

			if ( ! propertyID ) {
				return false;
			}

			const isPropertyPartialData = select(
				MODULES_ANALYTICS_4
			).isResourcePartialData( propertyID, RESOURCE_TYPE_PROPERTY );

			if ( isPropertyPartialData === undefined ) {
				return undefined;
			}

			if ( isPropertyPartialData || isTilePartialData ) {
				return false;
			}

			return select( MODULES_ANALYTICS_4 ).isResourcePartialData(
				postTypeDimension,
				RESOURCE_TYPE_CUSTOM_DIMENSION
			);
		}
	),

	/**
	 * Gets report options for determining data availability date for a given resource.
	 *
	 * @since 1.127.0
	 * @since n.e.x.t Asks for the first day with data for the property and custom dimensions.
	 *
	 * @param {Object} state        Data store's state.
	 * @param {string} resourceSlug Resource slug.
	 * @param {string} resourceType Resource type.
	 * @return {Object|undefined} Report options for determining data availability date. Undefined if not available.
	 */
	getPartialDataReportOptions: createRegistrySelector(
		( select ) => ( state, resourceSlug, resourceType ) => {
			const propertyID = select( MODULES_ANALYTICS_4 ).getPropertyID();

			if ( ! propertyID ) {
				return undefined;
			}

			const propertyCreateTime =
				select( MODULES_ANALYTICS_4 ).getPropertyCreateTime();

			if ( ! propertyCreateTime ) {
				return undefined;
			}

			const startDate = getPropertyCreateDate( propertyCreateTime );
			const endDate = select( CORE_USER ).getReferenceDate();

			switch ( resourceType ) {
				case RESOURCE_TYPE_AUDIENCE:
					return {
						startDate,
						endDate,
						dimensions: [ 'date', 'audienceResourceName' ],
						dimensionFilters: {
							audienceResourceName: resourceSlug,
						},
						metrics: [ 'totalUsers' ],
						orderby: [
							{
								dimension: {
									dimensionName: 'date',
								},
							},
						],
						limit: 1,
						reportID:
							'analytics-4_get-partial-data-report-options_store:selector_RESOURCE_TYPE_AUDIENCE',
					};

				case RESOURCE_TYPE_CUSTOM_DIMENSION:
					return {
						startDate,
						endDate,
						dimensions: [ 'date', `customEvent:${ resourceSlug }` ],
						// Analytics reports an event without the parameter as `(not set)` or an
						// empty value, and this filter leaves out both.
						dimensionFilters: {
							[ `customEvent:${ resourceSlug }` ]: {
								filterType: 'emptyFilter',
								notExpression: true,
							},
						},
						metrics: [ 'eventCount' ],
						orderby: [
							{
								dimension: {
									dimensionName: 'date',
								},
							},
						],
						limit: 1,
						reportID:
							'analytics-4_get-partial-data-report-options_store:selector_RESOURCE_TYPE_CUSTOM_DIMENSION',
					};

				case RESOURCE_TYPE_PROPERTY:
					return {
						startDate,
						endDate,
						// `Report\Response::parse_response()` adds a row with no users for
						// each day without data when `date` is a report's only dimension, so
						// the first row would be the day the property was created. A second
						// dimension, here `deviceCategory`, stops that.
						dimensions: [ 'date', 'deviceCategory' ],
						metrics: [ 'totalUsers' ],
						orderby: [
							{
								dimension: {
									dimensionName: 'date',
								},
							},
						],
						limit: 1,
						reportID:
							'analytics-4_get-partial-data-report-options_store:selector_RESOURCE_TYPE_PROPERTY',
					};

				default:
					return undefined;
			}
		}
	),
};

const store = combineStores( fetchSaveResourceDataAvailabilityDateStore, {
	actions: baseActions,
	controls: baseControls,
	resolvers: baseResolvers,
	selectors: baseSelectors,
} );

export const initialState = store.initialState;
export const actions = store.actions;
export const controls = store.controls;
export const reducer = store.reducer;
export const resolvers = store.resolvers;
export const selectors = store.selectors;

export default store;
