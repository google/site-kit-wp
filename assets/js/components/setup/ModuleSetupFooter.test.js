/**
 * ModuleSetupFooter component tests.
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
 * Internal dependencies
 */
import Modules from 'googlesitekit-modules';
import { ALL_SERVICES_TAB_PATH } from '@/js/components/feature-discovery/constants';
import { setItem } from '@/js/googlesitekit/api/cache';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import {
	FEATURE_DISCOVERY_SETUP_CACHE_KEY,
	consumePendingSetup,
	setPendingSetup,
} from '@/js/googlesitekit/feature-discovery/pending-setup';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ADSENSE } from '@/js/modules/adsense/constants';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	act,
	createTestRegistry,
	provideModules,
	provideSiteInfo,
	render,
} from '@tests/js/test-utils';
import ModuleSetupFooter from './ModuleSetupFooter';

describe( 'ModuleSetupFooter', () => {
	mockLocation();

	let registry;
	const slug = 'test-module';
	const storeName = `test/${ slug }`;
	const module = {
		slug,
		storeName,
	};
	let validateIsSetupBlockedError = false;

	beforeEach( () => {
		registry = createTestRegistry();

		registry.registerStore(
			storeName,
			Modules.createModuleStore( slug, {
				storeName,
				validateIsSetupBlocked: () => {
					if ( validateIsSetupBlockedError ) {
						throw new Error( validateIsSetupBlockedError );
					}
				},
			} )
		);

		registry.dispatch( CORE_MODULES ).registerModule( slug, { storeName } );

		provideModules( registry );
		provideSiteInfo( registry );
	} );

	it.each( [
		[ 'Cancel', 'is', false ],
		[ 'Back', 'is not', true ],
	] )(
		'should render the %s label when setup %s blocked',
		( label, _, isBlocked ) => {
			validateIsSetupBlockedError = isBlocked;
			const { container } = render(
				<ModuleSetupFooter module={ module } onCancel={ () => {} } />,
				{
					registry,
				}
			);

			expect(
				container.querySelector( `#setup-${ slug }-cancel` ).textContent
			).toEqual( label );
		}
	);

	it( 'should include forwardable params in the cancel/back URL', () => {
		global.location.href =
			'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&panel=email-reporting';

		const { container } = render(
			<ModuleSetupFooter module={ module } onCancel={ () => {} } />,
			{
				registry,
			}
		);

		const link = container.querySelector( `#setup-${ slug }-cancel` );
		const url = new URL( link.href );

		expect( url.searchParams.get( 'page' ) ).toEqual(
			'googlesitekit-settings'
		);
		expect( url.searchParams.get( 'panel' ) ).toEqual( 'email-reporting' );
	} );

	describe( 'when the setup was started from the hub', () => {
		// AdSense's setup is a plain activation of the `adsense` feature.
		const hubModule = {
			slug: MODULE_SLUG_ADSENSE,
			storeName: 'modules/adsense',
		};

		beforeEach( () => {
			global.location.href =
				'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&slug=adsense&reAuth=true&featureDiscoverySetup=adsense';
		} );

		afterEach( async () => {
			await consumePendingSetup();
		} );

		async function renderFooterAndGetCancelHref() {
			const { container } = render(
				<ModuleSetupFooter
					module={ hubModule }
					onCancel={ () => {} }
				/>,
				{
					registry,
				}
			);

			// Let the pending setup lookup, which runs on mount, settle.
			// eslint-disable-next-line require-await
			await act( async () => {
				await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
			} );

			return container.querySelector(
				`#setup-${ hubModule.slug }-cancel`
			).href;
		}

		it( "should point the cancel/back link to the hub when the pending setup belongs to the module's feature", async () => {
			await setPendingSetup( 'adsense', ALL_SERVICES_TAB_PATH );

			expect( await renderFooterAndGetCancelHref() ).toBe(
				registry
					.select( CORE_SITE )
					.getAdminURL( 'googlesitekit-features' )
			);
		} );

		it.each( [
			[ 'there is no pending setup', () => Promise.resolve() ],
			[
				'the pending setup has expired',
				() =>
					setItem(
						FEATURE_DISCOVERY_SETUP_CACHE_KEY,
						{
							featureSlug: 'adsense',
							returnTab: ALL_SERVICES_TAB_PATH,
						},
						{
							// Saved two hours ago, with a TTL of one hour.
							timestamp: Math.round( Date.now() / 1000 ) - 7200, // eslint-disable-line sitekit/no-direct-date
							ttl: 3600,
						}
					),
			],
			[
				'the pending setup belongs to another feature',
				() => setPendingSetup( 'ads', ALL_SERVICES_TAB_PATH ),
			],
			[
				'the URL does not mark the setup as launched from the hub',
				() => {
					global.location.href =
						'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&slug=adsense&reAuth=true';
					return setPendingSetup( 'adsense', ALL_SERVICES_TAB_PATH );
				},
			],
		] )(
			'should point the cancel/back link to the Settings screen when %s',
			async ( _, providePendingSetup ) => {
				await providePendingSetup();

				expect( await renderFooterAndGetCancelHref() ).toBe(
					registry
						.select( CORE_SITE )
						.getAdminURL( 'googlesitekit-settings' )
				);
			}
		);
	} );
} );
