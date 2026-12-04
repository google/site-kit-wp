/**
 * FeatureSetupRequirementsNotice component tests.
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
import { Registry } from '@/js/googlesitekit-data';
import { FEATURE_SETUP_TYPES } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { provideFeatures } from '@/js/googlesitekit/datastore/feature-discovery/test-utils';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import { MODULE_SLUG_ADS } from '@/js/modules/ads/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import {
	createTestRegistry,
	provideModuleRegistrations,
	provideModules,
	provideSiteInfo,
	render,
	untilResolved,
} from '@tests/js/test-utils';
import FeatureSetupRequirementsNotice from './FeatureSetupRequirementsNotice';

describe( 'FeatureSetupRequirementsNotice', () => {
	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		provideSiteInfo( registry, { homeURL: 'https://example.com' } );
		provideModuleRegistrations( registry );
		provideModules( registry, [
			{ slug: MODULE_SLUG_ADS, name: 'Ads' },
			{
				slug: MODULE_SLUG_READER_REVENUE_MANAGER,
				name: 'Reader Revenue Manager',
			},
		] );

		registry.dispatch( CORE_USER ).receiveIsAdBlockerActive( false );

		provideFeatures( registry, [
			{
				slug: 'ads',
				setup: {
					type: FEATURE_SETUP_TYPES.SETUP_FLOW,
					ctaLabel: 'Set up Ads',
					moduleSlug: MODULE_SLUG_ADS,
				},
			},
			{
				slug: 'reader-revenue-manager',
				setup: {
					type: FEATURE_SETUP_TYPES.SETUP_FLOW,
					ctaLabel: 'Set up Reader Revenue Manager',
					moduleSlug: MODULE_SLUG_READER_REVENUE_MANAGER,
				},
			},
			{
				slug: 'background-feature',
				setup: {
					type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
					ctaLabel: 'Turn on',
				},
			},
		] );
	} );

	it( 'should render the ad blocker message with a "Learn more" link when an ad blocker is active', async () => {
		registry.dispatch( CORE_USER ).receiveIsAdBlockerActive( true );

		const { findByText, getByRole } = render(
			<FeatureSetupRequirementsNotice slug="ads" />,
			{ registry }
		);

		expect(
			await findByText(
				/To set up Ads you will need to disable your Ad blocker\./
			)
		).toBeInTheDocument();

		const link = getByRole( 'link', { name: /Learn more/ } );

		expect( link ).toHaveAttribute(
			'href',
			'https://sitekit.withgoogle.com/support/?doc=ads-ad-blocker-detected'
		);
		expect( link ).toHaveAttribute( 'target', '_blank' );
	} );

	it( 'should render the HTTPS message without a link when the site does not use HTTPS', async () => {
		provideSiteInfo( registry, { homeURL: 'http://example.com' } );

		const { findByText, queryByRole } = render(
			<FeatureSetupRequirementsNotice slug="reader-revenue-manager" />,
			{ registry }
		);

		expect(
			await findByText(
				'The site should use HTTPS to set up Reader Revenue Manager'
			)
		).toBeInTheDocument();

		expect( queryByRole( 'link' ) ).not.toBeInTheDocument();
	} );

	it( 'should render nothing when the requirements check passes', async () => {
		const { container } = render(
			<FeatureSetupRequirementsNotice slug="ads" />,
			{ registry }
		);

		await untilResolved( registry, CORE_MODULES ).canActivateModule(
			MODULE_SLUG_ADS
		);

		expect(
			registry.select( CORE_MODULES ).canActivateModule( MODULE_SLUG_ADS )
		).toBe( true );
		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'should render nothing while the requirements check is resolving', () => {
		// Hold the check in its resolving state.
		registry
			.dispatch( CORE_MODULES )
			.startResolution( 'canActivateModule', [ MODULE_SLUG_ADS ] );

		const { container } = render(
			<FeatureSetupRequirementsNotice slug="ads" />,
			{ registry }
		);

		expect(
			registry.select( CORE_MODULES ).canActivateModule( MODULE_SLUG_ADS )
		).toBeUndefined();
		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'should render nothing for a feature whose setup activates no module', () => {
		const { container } = render(
			<FeatureSetupRequirementsNotice slug="background-feature" />,
			{ registry }
		);

		expect( container ).toBeEmptyDOMElement();
	} );
} );
