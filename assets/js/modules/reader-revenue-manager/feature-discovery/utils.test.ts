/**
 * Reader Revenue Manager feature discovery utilities tests.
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
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { EDIT_SCOPE } from '@/js/modules/analytics-4/datastore/constants';
import { EXPRESS_SETUP_SCOPES } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import {
	EXPRESS_SETUP_CTAS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { createTestRegistryWithFeatures } from '@tests/js/feature-flag-utils';
import {
	freezeFetch,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
} from '@tests/js/utils';
import {
	createResolveReminderRequirements,
	getExpressSetupCTAID,
	getExpressSetupDocumentationURL,
	getExpressSetupReauthOptions,
	getExpressSetupResumeURL,
	getExpressSetupURL,
	isExpressSetupEnabled,
	isExpressSetupInProgress,
} from './utils';

const modulesEndpoint = /^\/google-site-kit\/v1\/core\/modules\/data\/list/;
const settingsEndpoint =
	/^\/google-site-kit\/v1\/modules\/reader-revenue-manager\/data\/settings/;
const userSettingsEndpoint =
	/^\/google-site-kit\/v1\/modules\/reader-revenue-manager\/data\/user-settings/;
const authenticationEndpoint =
	/^\/google-site-kit\/v1\/core\/user\/data\/authentication/;

describe( 'Reader Revenue Manager feature discovery utils', () => {
	let registry: Registry;

	beforeEach( () => {
		// `configuredCTAs` is a setting only with `rrmExpressSetup` enabled.
		registry = createTestRegistryWithFeatures( [
			'rrmExpressSetup',
		] ) as Registry;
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

	describe( 'isExpressSetupInProgress', () => {
		it( 'should return undefined while the modules load', () => {
			freezeFetch( modulesEndpoint );

			expect(
				isExpressSetupInProgress(
					registry.select as Select,
					EXPRESS_SETUP_CTAS.SURVEY
				)
			).toBeUndefined();
		} );

		it( 'should return false without loading user settings when the module is inactive', () => {
			provideRRM( false );

			expect(
				isExpressSetupInProgress(
					registry.select as Select,
					EXPRESS_SETUP_CTAS.SURVEY
				)
			).toBe( false );

			expect( fetchMock ).not.toHaveFetched();
		} );

		it( 'should return undefined while the user settings load', () => {
			provideRRM( true );
			freezeFetch( userSettingsEndpoint );

			expect(
				isExpressSetupInProgress(
					registry.select as Select,
					EXPRESS_SETUP_CTAS.SURVEY
				)
			).toBeUndefined();
		} );

		it.each( [
			[ {}, false ],
			[ { 'newsletter-signup:new': 123 }, false ],
			[ { 'newsletter-signup:abc': 123 }, false ],
			[ { surveys: 123 }, false ],
			[ { 'survey:new': 123 }, true ],
			[ { 'survey:abc': 123 }, true ],
		] )(
			'should derive progress for the survey from %j',
			( lastActionedExpressSetups, expected ) => {
				provideRRM( true );

				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetUserSettings( { lastActionedExpressSetups } );

				expect(
					isExpressSetupInProgress(
						registry.select as Select,
						EXPRESS_SETUP_CTAS.SURVEY
					)
				).toBe( expected );
			}
		);
	} );

	describe( 'isExpressSetupEnabled', () => {
		function provideCTAs(
			configuredCTAs: Record< string, { type: string; state: string } >,
			lastActionedExpressSetups?: Record< string, number >
		) {
			registry
				.dispatch( MODULES_READER_REVENUE_MANAGER )
				.receiveGetSettings( {
					configuredCTAs: Object.fromEntries(
						Object.entries( configuredCTAs ).map(
							( [ id, cta ] ) => [
								id,
								{ ...cta, displayName: 'CTA' },
							]
						)
					),
				} );

			if ( lastActionedExpressSetups ) {
				registry
					.dispatch( MODULES_READER_REVENUE_MANAGER )
					.receiveGetUserSettings( { lastActionedExpressSetups } );
			}
		}

		it( 'should return undefined while the modules load', () => {
			freezeFetch( modulesEndpoint );

			expect(
				isExpressSetupEnabled(
					registry.select as Select,
					EXPRESS_SETUP_CTAS.SURVEY
				)
			).toBeUndefined();
		} );

		it( 'should return false without loading module data when the module is inactive', () => {
			provideRRM( false );

			expect(
				isExpressSetupEnabled(
					registry.select as Select,
					EXPRESS_SETUP_CTAS.SURVEY
				)
			).toBe( false );
			expect( fetchMock ).not.toHaveFetched();
		} );

		it( 'should return undefined while the settings load', () => {
			provideRRM( true );
			freezeFetch( settingsEndpoint );

			expect(
				isExpressSetupEnabled(
					registry.select as Select,
					EXPRESS_SETUP_CTAS.SURVEY
				)
			).toBeUndefined();
		} );

		it( 'should return undefined while the user settings load, when only a draft of the type exists', () => {
			provideRRM( true );
			freezeFetch( userSettingsEndpoint );
			provideCTAs( { a: { type: 'survey', state: 'DRAFT' } } );

			expect(
				isExpressSetupEnabled(
					registry.select as Select,
					EXPRESS_SETUP_CTAS.SURVEY
				)
			).toBeUndefined();
		} );

		describe.each( Object.values( EXPRESS_SETUP_CTAS ) )(
			'for %s',
			( ctaType ) => {
				const otherType = Object.values( EXPRESS_SETUP_CTAS ).find(
					( type ) => type !== ctaType
				)!;

				it.each( [
					[ 'there is no CTA', {}, {}, false ],
					[
						'there is only a CTA of another type',
						{ a: { type: otherType, state: 'ACTIVE' } },
						{},
						false,
					],
					[
						'the only CTA of the type is the user’s own draft',
						{ a: { type: ctaType, state: 'DRAFT' } },
						{ [ `${ ctaType }:a` ]: 123 },
						false,
					],
					[
						'a draft of the type was created elsewhere',
						{ a: { type: ctaType, state: 'DRAFT' } },
						{ [ `${ ctaType }:new` ]: 123 },
						true,
					],
					[
						'the draft entry is for another type',
						{ a: { type: ctaType, state: 'DRAFT' } },
						{ [ `${ otherType }:a` ]: 123 },
						true,
					],
					[
						'a CTA of the type is active',
						{ a: { type: ctaType, state: 'ACTIVE' } },
						{ [ `${ ctaType }:a` ]: 123 },
						true,
					],
					[
						'the user’s own draft sits next to an active CTA of the type',
						{
							a: { type: ctaType, state: 'DRAFT' },
							b: { type: ctaType, state: 'ACTIVE' },
						},
						{ [ `${ ctaType }:a` ]: 123 },
						true,
					],
				] )(
					'should derive whether it is enabled when %s',
					(
						_,
						configuredCTAs,
						lastActionedExpressSetups,
						expected
					) => {
						provideRRM( true );
						provideCTAs(
							configuredCTAs as Record<
								string,
								{ type: string; state: string }
							>,
							lastActionedExpressSetups
						);

						expect(
							isExpressSetupEnabled(
								registry.select as Select,
								ctaType
							)
						).toBe( expected );
					}
				);
			}
		);
	} );

	describe( 'getExpressSetupCTAID', () => {
		it.each( [
			[ undefined, undefined ],
			[ {}, undefined ],
			[ { 'survey:new': 123 }, undefined ],
			[ { 'newsletter-signup:abc': 123 }, undefined ],
			[ { 'survey:abc': 123 }, 'abc' ],
			[ { 'survey:new': 123, 'survey:abc': 456 }, 'abc' ],
		] )(
			'should get the survey CTA ID from %j',
			( lastActionedExpressSetups, expected ) => {
				expect(
					getExpressSetupCTAID(
						lastActionedExpressSetups,
						EXPRESS_SETUP_CTAS.SURVEY
					)
				).toBe( expected );
			}
		);
	} );

	describe( 'getExpressSetupDocumentationURL', () => {
		const legacyData = _googlesitekitLegacyData as { locale?: string };
		const originalLocale = legacyData.locale;

		beforeEach( () => {
			provideSiteInfo( registry );
		} );

		afterEach( () => {
			legacyData.locale = originalLocale;
		} );

		it.each( [
			[
				EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP,
				'https://support.google.com/news/publisher-center/answer/12813936?hl=en-US#zippy=%2Ccreate-a-newsletter-sign-up-form:~:text=Create%20a%20newsletter%20sign%2Dup%20form',
			],
			[
				EXPRESS_SETUP_CTAS.SURVEY,
				'https://support.google.com/news/publisher-center/answer/12813936?hl=en-US#zippy=%2Ccollect-first-party-data-using-surveys:~:text=Collect%20first%2Dparty%20data%20using%20surveys',
			],
		] )(
			'should open the %s section of the English page',
			( ctaType, expected ) => {
				legacyData.locale = 'en_US';

				expect(
					getExpressSetupDocumentationURL(
						registry.select as Select,
						ctaType
					)
				).toBe( expected );
			}
		);

		it.each( Object.values( EXPRESS_SETUP_CTAS ) )(
			'should open the top of the %s page in another language',
			( ctaType ) => {
				legacyData.locale = 'de_DE';

				expect(
					getExpressSetupDocumentationURL(
						registry.select as Select,
						ctaType
					)
				).toBe(
					'https://support.google.com/news/publisher-center/answer/12813936?hl=de-DE'
				);
			}
		);
	} );

	describe( 'getExpressSetupReauthOptions', () => {
		it.each( [
			[ EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP, EXPRESS_SETUP_SCOPES ],
			[
				EXPRESS_SETUP_CTAS.SURVEY,
				[ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
			],
		] )(
			'should open the %s express setup with its scopes',
			( ctaType, additionalScopes ) => {
				expect( getExpressSetupReauthOptions( ctaType ) ).toEqual( {
					additionalScopes,
					redirectQueryArgs: { cta: ctaType, expressSetup: 'true' },
				} );
			}
		);

		it( 'should add the ctaID when there is one', () => {
			expect(
				getExpressSetupReauthOptions( EXPRESS_SETUP_CTAS.SURVEY, 'abc' )
					.redirectQueryArgs
			).toEqual( { cta: 'survey', expressSetup: 'true', ctaID: 'abc' } );
		} );
	} );

	describe( 'express setup URLs', () => {
		beforeEach( () => {
			provideSiteInfo( registry );
			registry
				.dispatch( CORE_USER )
				.receiveConnectURL( 'https://example.com/connect' );
		} );

		function getRequestedScopes( url: string ) {
			return [ ...new URL( url ).searchParams.entries() ]
				.filter( ( [ key ] ) => key.startsWith( 'additional_scopes' ) )
				.map( ( [ , scope ] ) => scope.replace( /^gttps:/, 'https:' ) );
		}

		function getRedirectQueryArgs( url: string ) {
			const params = new URL( url ).searchParams;
			const redirect = params.get( 'redirect' );

			return Object.fromEntries(
				new URL( redirect || url ).searchParams
			);
		}

		describe( 'getExpressSetupURL', () => {
			it( 'should be undefined while the authentication loads', () => {
				freezeFetch( authenticationEndpoint );

				expect(
					getExpressSetupURL(
						registry.select as Select,
						EXPRESS_SETUP_CTAS.SURVEY
					)
				).toBeUndefined();
			} );

			it.each( [
				[
					EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP,
					[],
					EXPRESS_SETUP_SCOPES,
				],
				[
					EXPRESS_SETUP_CTAS.SURVEY,
					[],
					[ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
				],
				[
					EXPRESS_SETUP_CTAS.SURVEY,
					[ EDIT_SCOPE ],
					EXPRESS_SETUP_SCOPES,
				],
			] )(
				'should ask for the %s setup’s missing scopes, with %j granted',
				( ctaType, grantedScopes, requestedScopes ) => {
					provideUserAuthentication( registry, { grantedScopes } );

					const url = getExpressSetupURL(
						registry.select as Select,
						ctaType
					)!;

					expect( getRequestedScopes( url ) ).toEqual(
						requestedScopes
					);
					expect( getRedirectQueryArgs( url ) ).toEqual( {
						page: 'googlesitekit-dashboard',
						slug: 'reader-revenue-manager',
						reAuth: 'true',
						expressSetup: 'true',
						cta: ctaType,
					} );
				}
			);

			it( 'should open the setup directly when every scope is granted', () => {
				provideUserAuthentication( registry, {
					grantedScopes: [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
				} );

				const url = getExpressSetupURL(
					registry.select as Select,
					EXPRESS_SETUP_CTAS.SURVEY
				)!;

				expect( url ).toMatch( /^http:\/\/example\.com\/wp-admin\// );
				expect( getRequestedScopes( url ) ).toEqual( [] );
			} );
		} );

		describe( 'getExpressSetupResumeURL', () => {
			beforeEach( () => {
				provideUserAuthentication( registry, {
					grantedScopes: [ ...EXPRESS_SETUP_SCOPES, EDIT_SCOPE ],
				} );
			} );

			it( 'should be undefined while the user settings load', () => {
				provideRRM( true );
				freezeFetch( userSettingsEndpoint );

				expect(
					getExpressSetupResumeURL(
						registry.select as Select,
						EXPRESS_SETUP_CTAS.SURVEY
					)
				).toBeUndefined();
			} );

			it.each( Object.values( EXPRESS_SETUP_CTAS ) )(
				'should carry the ctaID of the user’s %s entry',
				( ctaType ) => {
					provideRRM( true );
					registry
						.dispatch( MODULES_READER_REVENUE_MANAGER )
						.receiveGetUserSettings( {
							lastActionedExpressSetups: {
								[ `${ ctaType }:abc` ]: 123,
							},
						} );

					expect(
						getRedirectQueryArgs(
							getExpressSetupResumeURL(
								registry.select as Select,
								ctaType
							)!
						)
					).toMatchObject( { cta: ctaType, ctaID: 'abc' } );
				}
			);

			it.each( [
				[ 'only a new entry', { 'survey:new': 123 } ],
				[
					'only another CTA’s entry',
					{ 'newsletter-signup:abc': 123 },
				],
			] )(
				'should carry no ctaID with %s',
				( _, lastActionedExpressSetups ) => {
					provideRRM( true );
					registry
						.dispatch( MODULES_READER_REVENUE_MANAGER )
						.receiveGetUserSettings( {
							lastActionedExpressSetups,
						} );

					expect(
						getRedirectQueryArgs(
							getExpressSetupResumeURL(
								registry.select as Select,
								EXPRESS_SETUP_CTAS.SURVEY
							)!
						)
					).not.toHaveProperty( 'ctaID' );
				}
			);

			it( 'should carry no ctaID, without loading user settings, when the module is inactive', () => {
				provideRRM( false );

				expect(
					getRedirectQueryArgs(
						getExpressSetupResumeURL(
							registry.select as Select,
							EXPRESS_SETUP_CTAS.SURVEY
						)!
					)
				).not.toHaveProperty( 'ctaID' );
				expect( fetchMock ).not.toHaveFetched( userSettingsEndpoint );
			} );
		} );
	} );

	describe( 'createResolveReminderRequirements', () => {
		it( 'should resolve the modules and skip module requests when inactive', async () => {
			fetchMock.getOnce( modulesEndpoint, {
				body: [
					{
						slug: MODULE_SLUG_READER_REVENUE_MANAGER,
						active: false,
						connected: false,
					},
				],
			} );

			await createResolveReminderRequirements(
				EXPRESS_SETUP_CTAS.SURVEY
			)( registry );

			expect(
				registry
					.select( CORE_MODULES )
					.isModuleActive( MODULE_SLUG_READER_REVENUE_MANAGER )
			).toBe( false );

			expect( fetchMock ).toHaveFetchedTimes( 1 );
		} );

		it( 'should resolve the settings, user settings, and setup URL, with the granted scopes', async () => {
			provideRRM( true );
			provideSiteInfo( registry );
			registry
				.dispatch( CORE_USER )
				.receiveConnectURL( 'https://example.com/connect' );

			fetchMock.getOnce( authenticationEndpoint, {
				body: {
					authenticated: true,
					requiredScopes: [],
					grantedScopes: EXPRESS_SETUP_SCOPES,
					unsatisfiedScopes: [],
					needsReauthentication: false,
				},
			} );
			fetchMock.getOnce( settingsEndpoint, {
				body: { configuredCTAs: {} },
			} );
			fetchMock.getOnce( userSettingsEndpoint, {
				body: { lastActionedExpressSetups: {} },
			} );

			await createResolveReminderRequirements(
				EXPRESS_SETUP_CTAS.SURVEY
			)( registry );

			expect( fetchMock ).toHaveFetched( authenticationEndpoint );
			expect( fetchMock ).toHaveFetched( settingsEndpoint );
			expect( fetchMock ).toHaveFetched( userSettingsEndpoint );
			expect( registry.select( CORE_USER ).getGrantedScopes() ).toEqual(
				EXPRESS_SETUP_SCOPES
			);
			expect(
				getExpressSetupURL(
					registry.select as Select,
					EXPRESS_SETUP_CTAS.SURVEY
				)
			).toEqual( expect.any( String ) );
		} );
	} );
} );
