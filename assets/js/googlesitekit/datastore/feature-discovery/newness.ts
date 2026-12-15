/**
 * `core/feature-discovery` data store: per-user newness.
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
import compareVersions from 'compare-versions';

/**
 * WordPress dependencies
 */
import type { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import {
	Select,
	commonActions,
	createRegistrySelector,
} from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { WEEK_IN_SECONDS } from '@/js/util';
import { CORE_FEATURE_DISCOVERY } from './constants';
import type { Feature, FeatureDiscoveryState } from './types';
import { getFeatureDismissalKey, getFeatureNewnessKey } from './utils';

function getNewnessFloor( initialVersion: string ) {
	const [ major, minor ] = initialVersion.split( '.' );

	return `${ major }.${ Math.max( Number( minor ) - 1, 0 ) }.0`;
}

function hasNewnessState( select: Select ) {
	const { getDismissedItems, getExpirableItems, getInitialSiteKitVersion } =
		select( CORE_USER );

	return (
		getExpirableItems() !== undefined &&
		getDismissedItems() !== undefined &&
		getInitialSiteKitVersion() !== undefined
	);
}

export const actions = {
	/**
	 * Dismisses a feature permanently for the current user.
	 *
	 * @since 1.189.0
	 *
	 * @param {string} slug Feature slug.
	 * @return {Object} Generator instance.
	 */
	*dismissFeature(
		slug: string
	): Generator< unknown, unknown, WPDataRegistry > {
		const registry = yield commonActions.getRegistry();

		return registry
			.dispatch( CORE_USER )
			.dismissItem( getFeatureDismissalKey( slug ) );
	},

	/**
	 * Marks features as seen by starting each feature's newness timer.
	 *
	 * @since 1.188.0
	 *
	 * @param {Array.<string>} slugs Feature slugs to mark as seen.
	 * @return {Object} Generator instance.
	 */
	*markFeaturesSeen(
		slugs: string[]
	): Generator< unknown, unknown, WPDataRegistry > {
		const registry = yield commonActions.getRegistry();

		// A feature that already has a timer is ageing out of the list, so
		// re-seeding it would restart its 28 days on every visit and it would
		// never age out.
		const unseenSlugs = slugs.filter(
			( slug ) =>
				registry
					.select( CORE_USER )
					.hasExpirableItem( getFeatureNewnessKey( slug ) ) === false
		);

		if ( unseenSlugs.length === 0 ) {
			return undefined;
		}

		return registry.dispatch( CORE_USER ).setExpirableItemTimers(
			unseenSlugs.map( ( slug ) => ( {
				slug: getFeatureNewnessKey( slug ),
				expiresInSeconds: WEEK_IN_SECONDS * 4,
			} ) )
		);
	},
};

export const selectors = {
	/**
	 * Determines whether a feature is new to the current user.
	 *
	 * @since 1.188.0
	 *
	 * @param {Object} state Data store's state.
	 * @param {string} slug  Feature slug.
	 * @return {(boolean|undefined)} Whether the feature is new, or `undefined` while user state is loading.
	 */
	isFeatureNew: createRegistrySelector(
		( select: Select ) => ( state: FeatureDiscoveryState, slug: string ) => {
			if ( ! hasNewnessState( select ) ) {
				return undefined;
			}

			const feature = select( CORE_FEATURE_DISCOVERY ).getFeature( slug );
			const initialVersion =
				select( CORE_USER ).getInitialSiteKitVersion();

			if ( ! feature || ! initialVersion ) {
				return false;
			}

			if (
				! compareVersions.compare(
					feature.addedInVersion,
					getNewnessFloor( initialVersion ),
					'>='
				)
			) {
				return false;
			}

			const newnessKey = getFeatureNewnessKey( slug );
			const { hasExpirableItem, isExpirableItemActive } =
				select( CORE_USER );

			return (
				hasExpirableItem( newnessKey ) === false ||
				isExpirableItemActive( newnessKey )
			);
		}
	),

	/**
	 * Determines whether a feature is new and has not been shown yet.
	 *
	 * @since 1.188.0
	 *
	 * @param {Object} state Data store's state.
	 * @param {string} slug  Feature slug.
	 * @return {(boolean|undefined)} Whether the feature is unread, or `undefined` while user state is loading.
	 */
	isFeatureUnread: createRegistrySelector(
		( select: Select ) => ( state: FeatureDiscoveryState, slug: string ) => {
			const isInProgress = select(
				CORE_FEATURE_DISCOVERY
			).isFeatureInProgress( slug );

			if ( isInProgress === undefined ) {
				return undefined;
			}

			if ( isInProgress ) {
				return false;
			}

			const isFeatureNew = select( CORE_FEATURE_DISCOVERY ).isFeatureNew(
				slug
			);

			if ( isFeatureNew === undefined ) {
				return undefined;
			}

			return (
				isFeatureNew &&
				select( CORE_USER ).hasExpirableItem(
					getFeatureNewnessKey( slug )
				) === false
			);
		}
	),

	/**
	 * Gets new features that should appear in the What's new list.
	 *
	 * @since 1.188.0
	 * @since n.e.x.t Checks the setup state of new, undismissed features only.
	 *
	 * @return {(Array.<Object>|undefined)} New available features, or `undefined` while user state or the features' setup state is loading.
	 */
	getWhatsNewFeatures: createRegistrySelector(
		( select: Select ) => (): Feature[] | undefined => {
			if ( ! hasNewnessState( select ) ) {
				return undefined;
			}

			const {
				getFeatures,
				isFeatureAvailable,
				isFeatureConnected,
				isFeatureInProgress,
				isFeatureNew,
				isFeaturePrerequisiteMet,
				isFeatureUnread,
			} = select( CORE_FEATURE_DISCOVERY );

			// Wait for the setup state of every candidate feature, so a
			// feature whose state loads late is not left out of the list
			// or sorted into the wrong place.
			const isSetupStateLoading = getFeatures().some(
				( feature: Feature ) => {
					if (
						! isFeatureNew( feature.slug ) ||
						select( CORE_USER ).isItemDismissed(
							getFeatureDismissalKey( feature.slug )
						)
					) {
						return false;
					}

					const isPrerequisiteMet = isFeaturePrerequisiteMet(
						feature.slug
					);

					if ( isPrerequisiteMet === undefined ) {
						return true;
					}

					// `isFeatureAvailable()` leaves this feature out, so
					// its own state does not matter.
					if ( ! isPrerequisiteMet ) {
						return false;
					}

					return (
						isFeatureConnected( feature.slug ) === undefined ||
						isFeatureInProgress( feature.slug ) === undefined
					);
				}
			);

			if ( isSetupStateLoading ) {
				return undefined;
			}

			// Newness and dismissal are checked first, so the setup state of a
			// feature that can't be in the list is never loaded.
			return getFeatures()
				.filter(
					( feature: Feature ) =>
						isFeatureNew( feature.slug ) &&
						! select( CORE_USER ).isItemDismissed(
							getFeatureDismissalKey( feature.slug )
						) &&
						isFeatureAvailable( feature.slug )
				)
				.sort( ( first: Feature, second: Feature ) => {
					const firstInProgress =
						isFeatureInProgress( first.slug ) === true;
					const secondInProgress =
						isFeatureInProgress( second.slug ) === true;

					if ( firstInProgress !== secondInProgress ) {
						return firstInProgress ? -1 : 1;
					}

					const firstUnread = isFeatureUnread( first.slug );
					const secondUnread = isFeatureUnread( second.slug );

					if ( firstUnread !== secondUnread ) {
						return firstUnread ? -1 : 1;
					}

					return compareVersions(
						second.addedInVersion,
						first.addedInVersion
					);
				} );
		}
	),

	/**
	 * Gets the number of unread features in the What's new list.
	 *
	 * @since 1.188.0
	 *
	 * @return {(number|undefined)} Number of unread features, or `undefined` while user state is loading.
	 */
	getNewFeatureCount: createRegistrySelector(
		( select: Select ) => (): number | undefined => {
			const features = select(
				CORE_FEATURE_DISCOVERY
			).getWhatsNewFeatures();

			if ( features === undefined ) {
				return undefined;
			}

			return features.filter( ( feature: Feature ) =>
				select( CORE_FEATURE_DISCOVERY ).isFeatureUnread( feature.slug )
			).length;
		}
	),
};

export default {
	actions,
	selectors,
};
