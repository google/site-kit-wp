/**
 * Reader Revenue Manager Feature Discovery registrations tests.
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
import { Registry, Select } from 'googlesitekit-data';
import { enabledFeatures } from '@/js/features';
import { CORE_FEATURE_DISCOVERY } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { createFeatureDiscovery } from '@/js/googlesitekit/feature-discovery';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { EDIT_SCOPE } from '@/js/modules/analytics-4/datastore/constants';
import { EXPRESS_SETUP_SCOPES } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import { createTestRegistryWithFeatures } from '@tests/js/feature-flag-utils';
import {
	freezeFetch,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
} from '@tests/js/utils';
import { registerFeatures } from './index';

describe( 'Reader Revenue Manager feature discovery', () => {
	let registry: Registry;

	beforeEach( () => {
		// `registerFeatures()` reads this instance, not the one reloaded by
		// `createTestRegistryWithFeatures()`.
		enabledFeatures.add( 'rrmExpressSetup' );
		registry = createTestRegistryWithFeatures( [ 'rrmExpressSetup' ] );
		provideSiteInfo( registry );
		registerFeatures( createFeatureDiscovery( registry ) );
	} );

	afterEach( () => {
		enabledFeatures.delete( 'rrmExpressSetup' );
	} );

	function provideRRM( active: boolean ) {
		provideModules( registry, [
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				active,
				connected: active,
			},
		] );
	}

	function isNewsletterFeatureConnected() {
		return registry
			.select( CORE_FEATURE_DISCOVERY )
			.isFeatureConnected( 'newsletter-signup' );
	}

	describe( 'documentation URLs', () => {
		const legacyData = _googlesitekitLegacyData as { locale?: string };
		const originalLocale = legacyData.locale;

		afterEach( () => {
			legacyData.locale = originalLocale;
		} );

		function getDocumentationURL( slug: string ) {
			const url = registry
				.select( CORE_FEATURE_DISCOVERY )
				.getFeature( slug )!.detail!.requirements!.documentationURL;

			return ( url as ( select: Select ) => string )(
				registry.select as Select
			);
		}

		it( 'should return the locale-aware addresses for en-US', () => {
			legacyData.locale = 'en_US';

			expect( getDocumentationURL( 'reader-revenue-manager' ) ).toBe(
				'https://support.google.com/news/publisher-center/answer/11449914?hl=en-US'
			);
			expect( getDocumentationURL( 'newsletter-signup' ) ).toBe(
				'https://support.google.com/news/publisher-center/answer/12813936?hl=en-US#zippy=%2Ccreate-a-newsletter-sign-up-form:~:text=Create%20a%20newsletter%20sign%2Dup%20form'
			);
		} );

		it( 'should return the survey address with its hash for en-US', () => {
			enabledFeatures.add( 'rrmSurveyCTA' );

			registry = createTestRegistryWithFeatures( [
				'rrmExpressSetup',
				'rrmSurveyCTA',
			] ) as Registry;

			provideSiteInfo( registry );
			registerFeatures( createFeatureDiscovery( registry ) );

			enabledFeatures.delete( 'rrmSurveyCTA' );

			legacyData.locale = 'en_US';

			expect( getDocumentationURL( 'survey' ) ).toBe(
				'https://support.google.com/news/publisher-center/answer/12813936?hl=en-US#zippy=%2Ccollect-first-party-data-using-surveys:~:text=Collect%20first%2Dparty%20data%20using%20surveys'
			);

			legacyData.locale = 'de_DE';

			expect( getDocumentationURL( 'survey' ) ).toBe(
				'https://support.google.com/news/publisher-center/answer/12813936?hl=de-DE'
			);
		} );

		it( 'should omit the newsletter hash for a non-English locale', () => {
			legacyData.locale = 'de_DE';

			expect( getDocumentationURL( 'newsletter-signup' ) ).toBe(
				'https://support.google.com/news/publisher-center/answer/12813936?hl=de-DE'
			);
		} );
	} );

	describe( 'newsletter-signup', () => {
		it( 'should not be registered unless the `rrmExpressSetup` feature is enabled', () => {
			enabledFeatures.delete( 'rrmExpressSetup' );
			registry = createTestRegistryWithFeatures( [] );
			registerFeatures( createFeatureDiscovery( registry ) );

			expect(
				registry
					.select( CORE_FEATURE_DISCOVERY )
					.getFeature( 'newsletter-signup' )
			).toBeNull();
		} );

		it( 'should show a success notice once the sign-up form is set up', () => {
			const { successNotice } = registry
				.select( CORE_FEATURE_DISCOVERY )
				.getFeature( 'newsletter-signup' );

			expect( successNotice ).toMatchObject( {
				title: 'Success! Your newsletter sign-up form by Reader Revenue Manager is set up',
				description:
					'You can always update your sign-up form settings in Publisher Center',
				cta: { label: 'Go to Publisher Center' },
			} );
		} );

		it( 'should be undefined while the settings are unresolved', () => {
			provideRRM( true );
			freezeFetch(
				new RegExp(
					'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
				)
			);

			expect( isNewsletterFeatureConnected() ).toBeUndefined();
		} );

		it( 'should not count as set up when RRM is connected without a newsletter sign-up form', () => {
			provideRRM( true );
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( { configuredCTAs: {} } );

			expect( isNewsletterFeatureConnected() ).toBe( false );
		} );

		it( 'should count as set up once a newsletter sign-up form is configured', () => {
			provideRRM( true );
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					configuredCTAs: {
						'cta-1': {
							type: 'newsletter-signup',
							state: 'ACTIVE',
							displayName: 'Weekly newsletter',
						},
					},
				} );

			expect( isNewsletterFeatureConnected() ).toBe( true );
		} );

		describe( 'setup state', () => {
			it.each( [ 'isEnabled', 'isInProgress' ] )(
				'should leave %s unresolved while activation loads',
				( callback ) => {
					freezeFetch(
						/^\/google-site-kit\/v1\/core\/modules\/data\/list/
					);

					const feature = registry
						.select( CORE_FEATURE_DISCOVERY )
						.getFeature( 'newsletter-signup' )!;

					expect(
						feature.setup[
							callback as 'isEnabled' | 'isInProgress'
						]!( registry.select )
					).toBeUndefined();
				}
			);

			it( 'should return false without loading module data when RRM is inactive', () => {
				provideRRM( false );

				expect( isNewsletterFeatureConnected() ).toBe( false );

				expect(
					registry
						.select( CORE_FEATURE_DISCOVERY )
						.isFeatureInProgress( 'newsletter-signup' )
				).toBe( false );

				expect( fetchMock ).not.toHaveFetched();
			} );

			it( 'should leave progress unresolved while user settings load', () => {
				provideRRM( true );

				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( { configuredCTAs: {} } );

				freezeFetch(
					/^\/google-site-kit\/v1\/modules\/reader-revenue-manager\/data\/user-settings/
				);

				expect(
					registry
						.select( CORE_FEATURE_DISCOVERY )
						.isFeatureInProgress( 'newsletter-signup' )
				).toBeUndefined();
			} );

			it.each( [
				[ {}, {}, false ],
				[ { 'survey:new': 123 }, {}, false ],
				[ { 'newsletter-signup:new': 123 }, {}, true ],
				[ { 'newsletter-signup:cta-1': 123 }, {}, true ],
				[
					{ 'newsletter-signup:new': 123 },
					{
						cta: {
							type: 'newsletter-signup',
							state: 'ACTIVE',
							displayName: 'Weekly newsletter',
						},
					},
					false,
				],
			] )(
				'should derive progress from user entries %j and configured CTAs %j',
				( lastActionedExpressSetups, configuredCTAs, expected ) => {
					provideRRM( true );

					registry
						.dispatch( MODULES_READER_REVENUE_MANAGER )
						.receiveGetSettings( { configuredCTAs } );

					registry
						.dispatch( MODULES_READER_REVENUE_MANAGER )
						.receiveGetUserSettings( {
							lastActionedExpressSetups,
						} );

					expect(
						registry
							.select( CORE_FEATURE_DISCOVERY )
							.isFeatureInProgress( 'newsletter-signup' )
					).toBe( expected );
				}
			);
		} );

		describe( 'resume URL', () => {
			beforeEach( () => {
				provideRRM( true );

				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetUserSettings( {
						lastActionedExpressSetups: {
							'newsletter-signup:new': 123,
						},
					} );
			} );

			it( 'should open newsletter express setup without a hub return destination', () => {
				provideUserAuthentication( registry, {
					grantedScopes: EXPRESS_SETUP_SCOPES,
				} );

				const url = registry
					.select( CORE_FEATURE_DISCOVERY )
					.getFeatureResumeURL( 'newsletter-signup' );

				const setupURL = new URL( url! );

				expect( setupURL.origin + setupURL.pathname ).toBe(
					'http://example.com/wp-admin/admin.php'
				);

				expect( Object.fromEntries( setupURL.searchParams ) ).toEqual( {
					page: 'googlesitekit-dashboard',
					slug: 'reader-revenue-manager',
					reAuth: 'true',
					expressSetup: 'true',
					cta: 'newsletter-signup',
				} );
			} );

			it( 'should add the query args to the newsletter express setup URL', () => {
				provideUserAuthentication( registry, {
					grantedScopes: EXPRESS_SETUP_SCOPES,
				} );

				const url = registry
					.select( CORE_FEATURE_DISCOVERY )
					.getFeatureResumeURL( 'newsletter-signup', {
						featureDiscoverySetup: 'newsletter-signup',
					} );

				expect(
					Object.fromEntries( new URL( url! ).searchParams )
				).toEqual( {
					page: 'googlesitekit-dashboard',
					slug: 'reader-revenue-manager',
					reAuth: 'true',
					expressSetup: 'true',
					cta: 'newsletter-signup',
					featureDiscoverySetup: 'newsletter-signup',
				} );
			} );

			it( 'should request the express setup scopes when permissions are missing', () => {
				provideUserAuthentication( registry );

				registry
					.dispatch( CORE_USER )
					.receiveConnectURL( 'https://example.com/connect' );

				const url = registry
					.select( CORE_FEATURE_DISCOVERY )
					.getFeatureResumeURL( 'newsletter-signup' );

				expect( url?.startsWith( 'https://example.com/connect' ) ).toBe(
					true
				);
				const params = new URL( url! ).searchParams;

				EXPRESS_SETUP_SCOPES.forEach( ( scope, index ) => {
					expect(
						params.get( `additional_scopes[${ index }]` )
					).toBe( scope.replace( /^https:/, 'gttps:' ) );
				} );

				const redirectURL = new URL( params.get( 'redirect' )! );

				expect( redirectURL.origin + redirectURL.pathname ).toBe(
					'http://example.com/wp-admin/admin.php'
				);

				expect(
					Object.fromEntries( redirectURL.searchParams )
				).toEqual( {
					page: 'googlesitekit-dashboard',
					slug: 'reader-revenue-manager',
					reAuth: 'true',
					expressSetup: 'true',
					cta: 'newsletter-signup',
				} );
			} );
		} );

		describe( 'setup URL', () => {
			it( 'should keep the query args through Google sign-in', () => {
				provideRRM( true );
				provideUserAuthentication( registry );

				registry
					.dispatch( CORE_USER )
					.receiveConnectURL( 'https://example.com/connect' );

				const url = registry
					.select( CORE_FEATURE_DISCOVERY )
					.getFeature( 'newsletter-signup' )!.setup.getSetupURL!(
					registry.select as Select,
					{
						featureDiscoverySetup: 'newsletter-signup',
					}
				);

				const redirectURL = new URL(
					new URL( url! ).searchParams.get( 'redirect' )!
				);

				expect(
					redirectURL.searchParams.get( 'featureDiscoverySetup' )
				).toBe( 'newsletter-signup' );
			} );
		} );

		describe( 'reminder requirements', () => {
			it( 'should resolve activation and skip module requests when inactive', async () => {
				const modulesEndpoint =
					/^\/google-site-kit\/v1\/core\/modules\/data\/list/;

				fetchMock.getOnce( modulesEndpoint, {
					body: [
						{
							slug: MODULE_SLUG_READER_REVENUE_MANAGER,
							active: false,
							connected: false,
						},
					],
				} );

				await registry
					.select( CORE_FEATURE_DISCOVERY )
					.getFeature( 'newsletter-signup' )!
					.incompleteSetupReminder!.resolveRequirements( registry );

				expect(
					registry
						.select( CORE_MODULES )
						.isModuleActive( MODULE_SLUG_READER_REVENUE_MANAGER )
				).toBe( false );

				expect( fetchMock ).toHaveFetchedTimes( 1 );
			} );

			it( 'should resolve user settings, module settings, and the resume URL', async () => {
				provideRRM( true );

				provideUserAuthentication( registry, {
					grantedScopes: EXPRESS_SETUP_SCOPES,
				} );

				registry
					.dispatch( CORE_USER )
					.receiveConnectURL( 'https://example.com/connect' );

				const userSettingsEndpoint =
					/^\/google-site-kit\/v1\/modules\/reader-revenue-manager\/data\/user-settings/;

				const settingsEndpoint =
					/^\/google-site-kit\/v1\/modules\/reader-revenue-manager\/data\/settings/;

				fetchMock.getOnce( userSettingsEndpoint, {
					body: {
						lastActionedExpressSetups: {
							'newsletter-signup:new': 123,
						},
					},
				} );

				fetchMock.getOnce( settingsEndpoint, {
					body: { configuredCTAs: {} },
				} );

				await registry
					.select( CORE_FEATURE_DISCOVERY )
					.getFeature( 'newsletter-signup' )!
					.incompleteSetupReminder!.resolveRequirements( registry );

				expect( fetchMock ).toHaveFetched( userSettingsEndpoint );
				expect( fetchMock ).toHaveFetched( settingsEndpoint );

				expect(
					registry
						.select( CORE_FEATURE_DISCOVERY )
						.isFeatureInProgress( 'newsletter-signup' )
				).toBe( true );

				expect(
					registry
						.select( CORE_FEATURE_DISCOVERY )
						.getFeatureResumeURL( 'newsletter-signup' )
				).toContain( 'expressSetup=true' );
			} );
		} );
	} );
	describe( 'survey', () => {
		const CTA_ID = 'cta-1';

		const surveyCTA = {
			type: 'survey',
			state: 'ACTIVE',
			displayName: 'Reader survey',
		};

		const userSettingsEndpoint =
			/^\/google-site-kit\/v1\/modules\/reader-revenue-manager\/data\/user-settings/;

		const settingsEndpoint =
			/^\/google-site-kit\/v1\/modules\/reader-revenue-manager\/data\/settings/;

		beforeEach( () => {
			enabledFeatures.add( 'rrmSurveyCTA' );

			registry = createTestRegistryWithFeatures( [
				'rrmExpressSetup',
				'rrmSurveyCTA',
			] ) as Registry;

			provideSiteInfo( registry );
			registerFeatures( createFeatureDiscovery( registry ) );
		} );

		afterEach( () => {
			enabledFeatures.delete( 'rrmSurveyCTA' );
		} );

		function provideModulesWithAnalytics( {
			rrmActive = true,
			analyticsConnected = true,
		}: { rrmActive?: boolean; analyticsConnected?: boolean } = {} ) {
			provideModules( registry, [
				{
					slug: MODULE_SLUG_READER_REVENUE_MANAGER,
					active: rrmActive,
					connected: rrmActive,
				},
				{
					slug: MODULE_SLUG_ANALYTICS_4,
					active: analyticsConnected,
					connected: analyticsConnected,
				},
			] );
		}

		function provideAnalyticsAccess( access: boolean ) {
			registry
				.dispatch( CORE_MODULES )
				.receiveCheckModuleAccess(
					{ access },
					{ slug: MODULE_SLUG_ANALYTICS_4 }
				);
		}

		function provideSurveyState(
			lastActionedExpressSetups: Record< string, number >,
			configuredCTAs: Record< string, typeof surveyCTA > = {}
		) {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( { configuredCTAs } );

			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetUserSettings( { lastActionedExpressSetups } );
		}

		function getFeature() {
			return registry
				.select( CORE_FEATURE_DISCOVERY )
				.getFeature( 'survey' )!;
		}

		function isSurveyListed() {
			return registry
				.select( CORE_FEATURE_DISCOVERY )
				.getAvailableFeatures()
				.some( ( { slug }: { slug: string } ) => slug === 'survey' );
		}

		function getURLParams( url: string | undefined ) {
			const params = new URL( url! ).searchParams;
			const redirectURL = new URL( params.get( 'redirect' )! );

			return {
				additionalScopes: [ ...params.entries() ]
					.filter( ( [ key ] ) =>
						key.startsWith( 'additional_scopes' )
					)
					.map( ( [ , scope ] ) =>
						scope.replace( /^gttps:/, 'https:' )
					),
				redirectQueryArgs: Object.fromEntries(
					redirectURL.searchParams
				),
			};
		}

		it.each( [
			[ 'rrmExpressSetup', [ 'rrmSurveyCTA' ] ],
			[ 'rrmSurveyCTA', [ 'rrmExpressSetup' ] ],
		] )(
			'should not be registered without the `%s` feature flag',
			( disabledFlag, enabledFlags ) => {
				enabledFeatures.delete( disabledFlag );

				registry = createTestRegistryWithFeatures(
					enabledFlags
				) as Registry;

				registerFeatures( createFeatureDiscovery( registry ) );

				expect(
					registry
						.select( CORE_FEATURE_DISCOVERY )
						.getFeature( 'survey' )
				).toBeNull();
			}
		);

		it( 'should show a success notice once the survey is set up', () => {
			expect( getFeature().successNotice ).toMatchObject( {
				title: 'Success! Your survey by Reader Revenue Manager is set up',
				description:
					'You can always update your survey settings in Publisher Center',
				cta: { label: 'Go to Publisher Center' },
				dismissLabel: 'Got it',
			} );
		} );

		describe( 'availability', () => {
			it( 'should not be listed without Analytics connected', () => {
				provideModulesWithAnalytics( { analyticsConnected: false } );
				provideAnalyticsAccess( true );
				provideSurveyState( {} );

				expect( isSurveyListed() ).toBe( false );
			} );

			it( 'should not be listed without access to the Analytics property', () => {
				provideModulesWithAnalytics();
				provideAnalyticsAccess( false );
				provideSurveyState( {} );

				expect( isSurveyListed() ).toBe( false );
			} );

			it.each( [
				[ 'connected', true ],
				[ 'not connected', false ],
			] )(
				'should be listed with access to the Analytics property when RRM is %s',
				( _, rrmActive ) => {
					provideModulesWithAnalytics( { rrmActive } );
					provideAnalyticsAccess( true );

					if ( rrmActive ) {
						provideSurveyState( {} );
					}

					expect( isSurveyListed() ).toBe( true );
				}
			);
		} );

		describe( 'isEnabled', () => {
			function isEnabled() {
				return getFeature().setup.isEnabled!(
					registry.select as Select
				);
			}

			it( 'should return false when RRM is inactive, without loading module data', () => {
				provideModulesWithAnalytics( { rrmActive: false } );

				expect( isEnabled() ).toBe( false );
				expect( fetchMock ).not.toHaveFetched();
			} );

			it( 'should return undefined while the settings load', () => {
				provideModulesWithAnalytics();
				freezeFetch( settingsEndpoint );

				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetUserSettings( {
						lastActionedExpressSetups: {},
					} );

				expect( isEnabled() ).toBeUndefined();
			} );

			it( 'should return undefined while the user settings load, when it depends on whose the survey draft is', () => {
				provideModulesWithAnalytics();
				freezeFetch( userSettingsEndpoint );

				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetSettings( {
						configuredCTAs: {
							[ CTA_ID ]: { ...surveyCTA, state: 'DRAFT' },
						},
					} );

				expect( isEnabled() ).toBeUndefined();
			} );

			it.each( [
				[ 'there is no survey CTA', {} ],
				[ 'the survey is active', { [ CTA_ID ]: surveyCTA } ],
			] )(
				'should not wait for the user settings when %s',
				( _, configuredCTAs ) => {
					provideModulesWithAnalytics();

					registry
						.dispatch( MODULES_READER_REVENUE_MANAGER )
						.receiveGetSettings( { configuredCTAs } );

					expect( isEnabled() ).toBe(
						Object.keys( configuredCTAs ).length > 0
					);

					expect( fetchMock ).not.toHaveFetched(
						userSettingsEndpoint
					);
				}
			);

			it.each( [
				[ 'there is no survey CTA', {}, {}, false ],
				[
					'there is only a newsletter sign-up CTA',
					{},
					{
						[ CTA_ID ]: {
							...surveyCTA,
							type: 'newsletter-signup',
						},
					},
					false,
				],
				[
					'the survey draft was created by the user’s unfinished setup',
					{ [ `survey:${ CTA_ID }` ]: 123 },
					{ [ CTA_ID ]: { ...surveyCTA, state: 'DRAFT' } },
					false,
				],
				[
					'the survey draft was created elsewhere',
					{},
					{ [ CTA_ID ]: { ...surveyCTA, state: 'DRAFT' } },
					true,
				],
				[
					'the survey draft was created by another unfinished setup',
					{ 'survey:new': 123, 'survey:other-cta': 123 },
					{ [ CTA_ID ]: { ...surveyCTA, state: 'DRAFT' } },
					true,
				],
				[ 'the survey is active', {}, { [ CTA_ID ]: surveyCTA }, true ],
				[
					'the survey is active, with an entry for its setup',
					{ [ `survey:${ CTA_ID }` ]: 123 },
					{ [ CTA_ID ]: surveyCTA },
					true,
				],
			] )(
				'should derive whether it is enabled when %s',
				( _, lastActionedExpressSetups, configuredCTAs, expected ) => {
					provideModulesWithAnalytics();
					provideSurveyState(
						lastActionedExpressSetups,
						configuredCTAs as Record< string, typeof surveyCTA >
					);

					expect( isEnabled() ).toBe( expected );
				}
			);
		} );

		describe( 'progress', () => {
			it.each( [
				[ {}, false ],
				[ { 'newsletter-signup:new': 123 }, false ],
				[ { 'survey:new': 123 }, true ],
				[ { [ `survey:${ CTA_ID }` ]: 123 }, true ],
			] )(
				'should derive progress from user entries %j',
				( lastActionedExpressSetups, expected ) => {
					provideModulesWithAnalytics();
					provideSurveyState( lastActionedExpressSetups );

					expect(
						registry
							.select( CORE_FEATURE_DISCOVERY )
							.isFeatureInProgress( 'survey' )
					).toBe( expected );
				}
			);
		} );

		describe( 'setup URL', () => {
			beforeEach( () => {
				registry
					.dispatch( CORE_USER )
					.receiveConnectURL( 'https://example.com/connect' );
			} );

			it( 'should be undefined while the granted scopes load', () => {
				freezeFetch(
					/^\/google-site-kit\/v1\/core\/user\/data\/authentication/
				);

				expect(
					getFeature().setup.getSetupURL!( registry.select as Select )
				).toBeUndefined();
			} );

			it( 'should request the Analytics edit scope when it has not been granted', () => {
				provideUserAuthentication( registry );

				const url = getFeature().setup.getSetupURL!(
					registry.select as Select
				);

				expect( getURLParams( url ) ).toEqual( {
					additionalScopes: [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
					redirectQueryArgs: {
						page: 'googlesitekit-dashboard',
						slug: 'reader-revenue-manager',
						reAuth: 'true',
						expressSetup: 'true',
						cta: 'survey',
					},
				} );
			} );

			it( 'should not request the Analytics edit scope when it has been granted', () => {
				provideUserAuthentication( registry, {
					grantedScopes: [ EDIT_SCOPE ],
				} );

				const url = getFeature().setup.getSetupURL!(
					registry.select as Select
				);

				expect( getURLParams( url ).additionalScopes ).toEqual(
					EXPRESS_SETUP_SCOPES
				);
			} );

			it( 'should add the query args to the survey express setup URL', () => {
				provideUserAuthentication( registry, {
					grantedScopes: [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
				} );

				const url = getFeature().setup.getSetupURL!(
					registry.select as Select,
					{ featureDiscoverySetup: 'survey' }
				);

				expect(
					new URL( url! ).searchParams.get( 'featureDiscoverySetup' )
				).toBe( 'survey' );
			} );

			it( 'should open the survey express setup when every scope has been granted', () => {
				provideUserAuthentication( registry, {
					grantedScopes: [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
				} );

				const url = getFeature().setup.getSetupURL!(
					registry.select as Select
				);

				expect(
					Object.fromEntries( new URL( url! ).searchParams )
				).toEqual( {
					page: 'googlesitekit-dashboard',
					slug: 'reader-revenue-manager',
					reAuth: 'true',
					expressSetup: 'true',
					cta: 'survey',
				} );
			} );
		} );

		describe( 'resume URL', () => {
			beforeEach( () => {
				provideModulesWithAnalytics();

				provideUserAuthentication( registry, {
					grantedScopes: [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
				} );
			} );

			function getResumeQueryArgs() {
				const url = registry
					.select( CORE_FEATURE_DISCOVERY )
					.getFeatureResumeURL( 'survey' );

				return Object.fromEntries( new URL( url! ).searchParams );
			}

			it( 'should be undefined while the user settings load', () => {
				freezeFetch( userSettingsEndpoint );

				expect(
					registry
						.select( CORE_FEATURE_DISCOVERY )
						.getFeatureResumeURL( 'survey' )
				).toBeUndefined();
			} );

			it( 'should carry the ctaID of the user’s survey draft', () => {
				provideSurveyState( { [ `survey:${ CTA_ID }` ]: 123 } );

				expect( getResumeQueryArgs() ).toEqual( {
					page: 'googlesitekit-dashboard',
					slug: 'reader-revenue-manager',
					reAuth: 'true',
					expressSetup: 'true',
					cta: 'survey',
					ctaID: CTA_ID,
				} );
			} );

			it( 'should carry no ctaID with only a survey:new entry', () => {
				provideSurveyState( { 'survey:new': 123 } );

				expect( getResumeQueryArgs() ).not.toHaveProperty( 'ctaID' );

				expect( getResumeQueryArgs() ).toMatchObject( {
					cta: 'survey',
					expressSetup: 'true',
				} );
			} );
		} );

		describe( 'reminder requirements', () => {
			it( 'should resolve the granted scopes along with the module data and resume URL', async () => {
				provideModulesWithAnalytics();
				registry
					.dispatch( CORE_USER )
					.receiveConnectURL( 'https://example.com/connect' );

				const authenticationEndpoint =
					/^\/google-site-kit\/v1\/core\/user\/data\/authentication/;

				fetchMock.getOnce( authenticationEndpoint, {
					body: {
						authenticated: true,
						requiredScopes: [],
						grantedScopes: [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
						unsatisfiedScopes: [],
						needsReauthentication: false,
					},
				} );

				fetchMock.getOnce( userSettingsEndpoint, {
					body: {
						lastActionedExpressSetups: {
							[ `survey:${ CTA_ID }` ]: 123,
						},
					},
				} );

				fetchMock.getOnce( settingsEndpoint, {
					body: {
						configuredCTAs: {
							[ CTA_ID ]: { ...surveyCTA, state: 'DRAFT' },
						},
					},
				} );

				await getFeature().incompleteSetupReminder!.resolveRequirements(
					registry
				);

				expect( fetchMock ).toHaveFetched( authenticationEndpoint );
				expect( fetchMock ).toHaveFetched( userSettingsEndpoint );
				expect( fetchMock ).toHaveFetched( settingsEndpoint );

				expect(
					registry
						.select( CORE_FEATURE_DISCOVERY )
						.isFeatureInProgress( 'survey' )
				).toBe( true );

				expect(
					registry
						.select( CORE_FEATURE_DISCOVERY )
						.getFeatureResumeURL( 'survey' )
				).toContain( `ctaID=${ CTA_ID }` );
			} );
		} );
	} );
} );
