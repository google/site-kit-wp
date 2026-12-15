/**
 * `core/feature-discovery` data store: newness tests.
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
 * WordPress dependencies
 */
import { WPDataRegistry } from '@wordpress/data/build-types/registry';

/**
 * Internal dependencies
 */
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { WEEK_IN_SECONDS } from '@/js/util';
import {
	createTestRegistry,
	freezeFetch,
	provideModules,
} from '@tests/js/utils';
import {
	CORE_FEATURE_DISCOVERY,
	FEATURE_CATEGORIES,
	FEATURE_EFFORTS,
	FEATURE_SETUP_TYPES,
} from './constants';
import type { FeatureSettings } from './types';
import { getFeatureDismissalKey, getFeatureNewnessKey } from './utils';

function createSettings(
	overrides: Partial< FeatureSettings > = {}
): FeatureSettings {
	return {
		title: 'Test feature',
		shortDescription: 'A feature used in tests.',
		effort: FEATURE_EFFORTS.LOW,
		goalCategories: [ FEATURE_CATEGORIES.AUDIENCE ],
		addedInVersion: '1.159.0',
		setup: {
			type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
			isEnabled: () => false,
		},
		...overrides,
	};
}

describe( 'core/feature-discovery newness', () => {
	let registry: WPDataRegistry;

	function registerFeature(
		slug: string,
		overrides: Partial< FeatureSettings > = {}
	) {
		registry
			.dispatch( CORE_FEATURE_DISCOVERY )
			.registerFeature( slug, createSettings( overrides ) );
	}

	function provideNewnessState( {
		initialVersion = '1.160.0',
		dismissedItems = [],
		expirableItems = {},
	}: {
		initialVersion?: string;
		dismissedItems?: string[];
		expirableItems?: Record< string, number >;
	} = {} ) {
		registry
			.dispatch( CORE_USER )
			.receiveInitialSiteKitVersion( initialVersion );
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( dismissedItems );
		registry
			.dispatch( CORE_USER )
			.receiveGetExpirableItems( expirableItems );
	}

	beforeEach( () => {
		registry = createTestRegistry();
		provideModules( registry, [] );
	} );

	describe( 'isFeatureNew', () => {
		it( 'should return undefined while user state is loading', () => {
			freezeFetch(
				new RegExp(
					'^/google-site-kit/v1/core/user/data/expirable-items'
				)
			);
			registerFeature( 'feature' );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureNew( 'feature' )
			).toBeUndefined();
		} );

		it( 'should exclude a feature added before the user floor', () => {
			provideNewnessState();
			registerFeature( 'baseline-feature', {
				addedInVersion: '1.158.0',
			} );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureNew( 'baseline-feature' )
			).toBe( false );
		} );

		it( 'should include a feature added at or after the user floor', () => {
			provideNewnessState();
			registerFeature( 'new-feature' );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureNew( 'new-feature' )
			).toBe( true );
		} );

		it( 'should consider a feature without a timer new and unread', () => {
			provideNewnessState();
			registerFeature( 'unread-feature' );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureUnread( 'unread-feature' )
			).toBe( true );
		} );

		it( 'should not throw for an initial version with no preceding minor release', () => {
			provideNewnessState( { initialVersion: '1.0.0' } );
			registerFeature( 'new-feature', { addedInVersion: '1.186.0' } );

			expect( () =>
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureNew( 'new-feature' )
			).not.toThrow();
		} );

		it( 'should exclude a feature whose timer has lapsed', () => {
			provideNewnessState( {
				expirableItems: {
					[ getFeatureNewnessKey( 'lapsed-feature' ) ]:
						Math.floor( Date.now() / 1000 ) - 1, // eslint-disable-line sitekit/no-direct-date -- Timers are evaluated against the current time.
				},
			} );
			registerFeature( 'lapsed-feature' );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureNew( 'lapsed-feature' )
			).toBe( false );
			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureUnread( 'lapsed-feature' )
			).toBe( false );
		} );
	} );

	describe( 'getWhatsNewFeatures', () => {
		it( 'should return undefined while user state is loading', () => {
			freezeFetch(
				new RegExp(
					'^/google-site-kit/v1/core/user/data/expirable-items'
				)
			);
			registerFeature( 'feature' );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getWhatsNewFeatures()
			).toBeUndefined();
		} );

		it( 'should include only available, new, and undismissed features in the required order', () => {
			provideModules( registry, [
				{ slug: 'analytics-4', active: false, connected: false },
			] );
			provideNewnessState( {
				dismissedItems: [ getFeatureDismissalKey( 'dismissed' ) ],
				expirableItems: {
					[ getFeatureNewnessKey( 'read-newest' ) ]:
						Math.floor( Date.now() / 1000 ) + 100, // eslint-disable-line sitekit/no-direct-date -- Timers are evaluated against the current time.
				},
			} );
			registerFeature( 'read-newest', { addedInVersion: '1.161.0' } );
			registerFeature( 'unread-oldest', { addedInVersion: '1.159.0' } );
			registerFeature( 'unread-newer-first', {
				addedInVersion: '1.160.0',
			} );
			registerFeature( 'unread-newer-second', {
				addedInVersion: '1.160.0',
			} );
			registerFeature( 'in-progress-old', {
				addedInVersion: '1.159.0',
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => false,
					isInProgress: () => true,
				},
			} );
			registerFeature( 'in-progress-new', {
				addedInVersion: '1.160.0',
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => false,
					isInProgress: () => true,
				},
			} );
			registerFeature( 'dismissed' );
			registerFeature( 'set-up', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => true,
				},
			} );
			registerFeature( 'unmet-prerequisite', {
				prerequisiteModules: [ 'analytics-4' ],
			} );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.getWhatsNewFeatures()
					.map( ( { slug }: { slug: string } ) => slug )
			).toEqual( [
				'in-progress-new',
				'in-progress-old',
				'unread-newer-first',
				'unread-newer-second',
				'unread-oldest',
				'read-newest',
			] );
		} );

		it( 'should preserve existing order when no features provide isInProgress', () => {
			provideNewnessState( {
				expirableItems: {
					[ getFeatureNewnessKey( 'read-newest' ) ]:
						Math.floor( Date.now() / 1000 ) + 100,
				},
			} );

			registerFeature( 'read-newest', { addedInVersion: '1.161.0' } );
			registerFeature( 'unread-oldest', { addedInVersion: '1.159.0' } );
			registerFeature( 'unread-newer-first', {
				addedInVersion: '1.160.0',
			} );
			registerFeature( 'unread-newer-second', {
				addedInVersion: '1.160.0',
			} );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.getWhatsNewFeatures()
					.map( ( { slug }: { slug: string } ) => slug )
			).toEqual( [
				'unread-newer-first',
				'unread-newer-second',
				'unread-oldest',
				'read-newest',
			] );
		} );

		it( 'should not restore features excluded for other reasons when they are in progress', () => {
			provideModules( registry, [
				{ slug: 'analytics-4', active: false, connected: false },
			] );
			provideNewnessState( {
				dismissedItems: [
					getFeatureDismissalKey( 'dismissed-in-progress' ),
				],
				expirableItems: {
					[ getFeatureNewnessKey( 'expired-in-progress' ) ]:
						Math.floor( Date.now() / 1000 ) - 10,
				},
			} );

			const inProgressSetup = {
				type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
				isEnabled: () => false,
				isInProgress: () => true,
			};

			registerFeature( 'eligible-in-progress', {
				setup: inProgressSetup,
				addedInVersion: '1.160.0',
			} );
			registerFeature( 'dismissed-in-progress', {
				setup: inProgressSetup,
				addedInVersion: '1.160.0',
			} );
			registerFeature( 'expired-in-progress', {
				setup: inProgressSetup,
				addedInVersion: '1.160.0',
			} );
			registerFeature( 'too-old-in-progress', {
				setup: inProgressSetup,
				addedInVersion: '1.100.0',
			} );
			registerFeature( 'unavailable-in-progress', {
				setup: inProgressSetup,
				addedInVersion: '1.160.0',
				prerequisiteModules: [ 'analytics-4' ],
			} );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.getWhatsNewFeatures()
					.map( ( { slug }: { slug: string } ) => slug )
			).toEqual( [ 'eligible-in-progress' ] );
		} );

		it( 'should return undefined while a new, undismissed feature’s isEnabled() is undefined', () => {
			provideNewnessState();
			registerFeature( 'loading-feature', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => undefined,
				},
			} );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getWhatsNewFeatures()
			).toBeUndefined();
		} );

		it( 'should include a new, undismissed feature once its isEnabled() returns false', () => {
			provideNewnessState();
			registerFeature( 'loaded-feature', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => false,
				},
			} );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.getWhatsNewFeatures()
					.map( ( { slug }: { slug: string } ) => slug )
			).toEqual( [ 'loaded-feature' ] );
		} );

		it( 'should return undefined while a new, undismissed feature’s isInProgress() is undefined', () => {
			provideNewnessState();
			registerFeature( 'loading-progress', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => false,
					isInProgress: () => undefined,
				},
			} );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getWhatsNewFeatures()
			).toBeUndefined();
		} );

		it( 'should return undefined while a new, undismissed feature’s prerequisite module state is loading', () => {
			// Use a registry without the modules `beforeEach()` provides.
			registry = createTestRegistry();
			freezeFetch(
				new RegExp( '^/google-site-kit/v1/core/modules/data/list' )
			);
			provideNewnessState();
			registerFeature( 'needs-module', {
				prerequisiteModules: [ 'analytics-4' ],
			} );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getWhatsNewFeatures()
			).toBeUndefined();
		} );

		it( 'should not wait on features that are dismissed, not new, or missing prerequisite modules', () => {
			provideModules( registry, [
				{ slug: 'analytics-4', active: false, connected: false },
			] );
			provideNewnessState( {
				dismissedItems: [ getFeatureDismissalKey( 'dismissed' ) ],
			} );
			const loadingSetup = {
				type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
				isEnabled: () => undefined,
				isInProgress: () => undefined,
			};

			registerFeature( 'ready' );
			registerFeature( 'dismissed', { setup: loadingSetup } );
			registerFeature( 'not-new', {
				setup: loadingSetup,
				addedInVersion: '1.100.0',
			} );
			registerFeature( 'no-prerequisite', {
				setup: loadingSetup,
				prerequisiteModules: [ 'analytics-4' ],
			} );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.getWhatsNewFeatures()
					.map( ( { slug }: { slug: string } ) => slug )
			).toEqual( [ 'ready' ] );
		} );
	} );

	describe( 'isFeatureUnread', () => {
		it( 'should return false for an unseen in-progress feature', () => {
			provideNewnessState();
			registerFeature( 'in-progress-unseen', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => false,
					isInProgress: () => true,
				},
			} );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureUnread( 'in-progress-unseen' )
			).toBe( false );
		} );

		it( 'should return false for a seen in-progress feature', () => {
			provideNewnessState( {
				expirableItems: {
					[ getFeatureNewnessKey( 'in-progress-seen' ) ]:
						Math.floor( Date.now() / 1000 ) + 100,
				},
			} );
			registerFeature( 'in-progress-seen', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => false,
					isInProgress: () => true,
				},
			} );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureUnread( 'in-progress-seen' )
			).toBe( false );
		} );

		it( 'should return undefined when in-progress state is unresolved', () => {
			provideNewnessState();
			registerFeature( 'in-progress-unresolved', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => false,
					isInProgress: () => undefined,
				},
			} );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureUnread( 'in-progress-unresolved' )
			).toBeUndefined();
		} );
	} );

	describe( 'getNewFeatureCount', () => {
		it( 'should return undefined while user state is loading', () => {
			freezeFetch(
				new RegExp(
					'^/google-site-kit/v1/core/user/data/expirable-items'
				)
			);
			registerFeature( 'feature' );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getNewFeatureCount()
			).toBeUndefined();
		} );

		it( 'should count only unread Whats new features', () => {
			provideNewnessState( {
				expirableItems: {
					[ getFeatureNewnessKey( 'read' ) ]:
						Math.floor( Date.now() / 1000 ) + 100, // eslint-disable-line sitekit/no-direct-date -- Timers are evaluated against the current time.
				},
			} );
			registerFeature( 'unread' );
			registerFeature( 'read' );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getNewFeatureCount()
			).toBe( 1 );
		} );

		it( 'should not count unseen in-progress features', () => {
			provideNewnessState();
			registerFeature( 'in-progress-unseen', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: () => false,
					isInProgress: () => true,
				},
			} );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getNewFeatureCount()
			).toBe( 0 );
		} );

		it( 'should not check the setup state of features that are not new or are dismissed', () => {
			provideNewnessState( {
				dismissedItems: [ getFeatureDismissalKey( 'dismissed' ) ],
			} );

			const isNewFeatureEnabled = jest.fn( () => false );
			const isOldFeatureEnabled = jest.fn( () => false );
			const isDismissedFeatureEnabled = jest.fn( () => false );

			registerFeature( 'new', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: isNewFeatureEnabled,
				},
			} );
			registerFeature( 'old', {
				addedInVersion: '1.113.0',
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: isOldFeatureEnabled,
				},
			} );
			registerFeature( 'dismissed', {
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					isEnabled: isDismissedFeatureEnabled,
				},
			} );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getNewFeatureCount()
			).toBe( 1 );

			expect( isNewFeatureEnabled ).toHaveBeenCalled();
			expect( isOldFeatureEnabled ).not.toHaveBeenCalled();
			expect( isDismissedFeatureEnabled ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'dismissFeature', () => {
		it( 'should permanently dismiss a feature, remove it from "What’s new" and its count, and keep it available', async () => {
			const endpoint = new RegExp(
				'^/google-site-kit/v1/core/user/data/dismiss-item'
			);

			const dismissalKey = getFeatureDismissalKey( 'feature' );

			provideNewnessState();

			registerFeature( 'feature' );

			fetchMock.postOnce( endpoint, [ dismissalKey ] );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getNewFeatureCount()
			).toBe( 1 );

			await registry
				.dispatch( CORE_FEATURE_DISCOVERY )
				.dismissFeature( 'feature' );

			expect( fetchMock ).toHaveFetched( endpoint, {
				body: {
					data: {
						slug: dismissalKey,
						expiration: 0,
					},
				},
			} );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getWhatsNewFeatures()
			).toEqual( [] );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getNewFeatureCount()
			).toBe( 0 );

			expect(
				registry.select( CORE_FEATURE_DISCOVERY ).getAvailableFeatures()
			).toEqual( [ expect.objectContaining( { slug: 'feature' } ) ] );
		} );
	} );

	describe( 'markFeaturesSeen', () => {
		it( 'should seed timers for several features in one request', async () => {
			const endpoint = new RegExp(
				'^/google-site-kit/v1/core/user/data/set-expirable-item-timers'
			);

			provideNewnessState();

			fetchMock.postOnce( endpoint, {
				body: {},
				status: 200,
			} );

			await registry
				.dispatch( CORE_FEATURE_DISCOVERY )
				.markFeaturesSeen( [ 'first', 'second' ] );

			expect( fetchMock ).toHaveFetchedTimes( 1 );
			expect( fetchMock ).toHaveFetched( endpoint, {
				body: {
					data: [
						{
							expiration: WEEK_IN_SECONDS * 4,
							slug: getFeatureNewnessKey( 'first' ),
						},
						{
							expiration: WEEK_IN_SECONDS * 4,
							slug: getFeatureNewnessKey( 'second' ),
						},
					],
				},
			} );
		} );

		it( 'should not re-seed a timer for a feature that has already been seen', async () => {
			const endpoint = new RegExp(
				'^/google-site-kit/v1/core/user/data/set-expirable-item-timers'
			);

			provideNewnessState( {
				expirableItems: {
					[ getFeatureNewnessKey( 'seen' ) ]:
						Math.floor( Date.now() / 1000 ) + WEEK_IN_SECONDS * 4, // eslint-disable-line sitekit/no-direct-date -- Timers are evaluated against the current time.
				},
			} );

			fetchMock.postOnce( endpoint, {
				body: {},
				status: 200,
			} );

			await registry
				.dispatch( CORE_FEATURE_DISCOVERY )
				.markFeaturesSeen( [ 'seen', 'unseen' ] );

			// Re-seeding a seen feature would restart its 28 days, so it would
			// never age out of the list.
			expect( fetchMock ).toHaveFetched( endpoint, {
				body: {
					data: [
						{
							expiration: WEEK_IN_SECONDS * 4,
							slug: getFeatureNewnessKey( 'unseen' ),
						},
					],
				},
			} );
		} );

		it( 'should not request anything when every feature has been seen', async () => {
			const endpoint = new RegExp(
				'^/google-site-kit/v1/core/user/data/set-expirable-item-timers'
			);

			provideNewnessState( {
				expirableItems: {
					[ getFeatureNewnessKey( 'seen' ) ]:
						Math.floor( Date.now() / 1000 ) + WEEK_IN_SECONDS * 4, // eslint-disable-line sitekit/no-direct-date -- Timers are evaluated against the current time.
				},
			} );

			await registry
				.dispatch( CORE_FEATURE_DISCOVERY )
				.markFeaturesSeen( [ 'seen' ] );

			expect( fetchMock ).not.toHaveFetched( endpoint );
		} );

		it( 'should leave a seen feature listed but read while its timer is active', () => {
			provideNewnessState( {
				expirableItems: {
					[ getFeatureNewnessKey( 'seen-feature' ) ]:
						Math.floor( Date.now() / 1000 ) + WEEK_IN_SECONDS * 4, // eslint-disable-line sitekit/no-direct-date -- Timers are evaluated against the current time.
				},
			} );
			registerFeature( 'seen-feature' );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.getWhatsNewFeatures()
					.map( ( { slug }: { slug: string } ) => slug )
			).toEqual( [ 'seen-feature' ] );
			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.isFeatureUnread( 'seen-feature' )
			).toBe( false );
		} );
	} );
} );
