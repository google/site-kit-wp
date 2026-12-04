/**
 * Site Goals BreakdownNoticeArea tests.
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
import { deleteItem, setItem } from '@/js/googlesitekit/api/cache';
import { VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY } from '@/js/googlesitekit/constants';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import {
	CORE_USER,
	PERMISSION_MANAGE_OPTIONS,
} from '@/js/googlesitekit/datastore/user/constants';
import {
	BREAKDOWN_ORIGIN_FORM_KEY,
	BREAKDOWN_ORIGIN_PANEL,
	BREAKDOWN_ORIGIN_WIDGET,
	BREAKDOWN_SCOPE_BOTH,
	BREAKDOWN_SCOPE_FORM_KEY,
	SITE_GOALS_BREAKDOWN_NOTICE,
} from '@/js/modules/analytics-4/components/site-goals/constants';
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { SITE_GOALS_INTRO_MODAL_BANNER } from '@/js/modules/analytics-4/components/site-goals/notifications/IntroModalBanner';
import { provideSiteGoalsBreakdownInUse } from '@/js/modules/analytics-4/components/site-goals/test-utils';
import {
	ALL_CUSTOM_DIMENSIONS,
	EDIT_SCOPE,
	FORM_CUSTOM_DIMENSIONS_CREATE,
	MODULES_ANALYTICS_4,
} from '@/js/modules/analytics-4/datastore/constants';
import { provideCustomDimensionError } from '@/js/modules/analytics-4/utils/custom-dimensions';
import * as tracking from '@/js/util/tracking';
import { mockIntersectionObserver } from '@tests/js/mock-browser-utils';
import { act, fireEvent, render, waitFor } from '@tests/js/test-utils';
import {
	createTestRegistry,
	freezeFetch,
	provideModules,
	provideSiteInfo,
	provideUserAuthentication,
	provideUserCapabilities,
} from '@tests/js/utils';
import BreakdownNoticeArea, {
	AVAILABILITY_SYNC_CACHE_KEY,
} from './BreakdownNoticeArea';

describe( 'BreakdownNoticeArea', () => {
	let registry: WPDataRegistry;

	function seedAvailableCustomDimensions(
		availableCustomDimensions: string[]
	) {
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			propertyID: '12345',
			availableCustomDimensions,
			detectedEvents: [],
		} );
	}

	const conversionTrackingEndpoint = new RegExp(
		'^/google-site-kit/v1/core/site/data/conversion-tracking'
	);

	// `loading` leaves a request unresolved.
	async function setUpRegistry( {
		conversionTracking = true,
	}: {
		conversionTracking?: boolean | 'loading';
	} = {} ) {
		registry = createTestRegistry();

		if ( conversionTracking === 'loading' ) {
			freezeFetch( conversionTrackingEndpoint );
		} else {
			// `true` keeps a test on the existing notice, without the
			// conversion tracking disclosure.
			registry
				.dispatch( CORE_SITE )
				.receiveGetConversionTrackingSettings( {
					enabled: conversionTracking,
				} );
		}

		provideSiteInfo( registry );
		provideUserAuthentication( registry );
		provideUserCapabilities( registry );
		provideModules( registry, [
			{ slug: 'analytics-4', active: true, connected: true },
		] );
		// The "New" notice gating requires the intro modal to be dismissed.
		registry
			.dispatch( CORE_USER )
			.receiveGetDismissedItems( [ SITE_GOALS_INTRO_MODAL_BANNER ] );
		registry.dispatch( CORE_USER ).receiveGetKeyMetricsSettings( {
			widgetSlugs: [],
			isWidgetHidden: false,
		} );
		registry.dispatch( CORE_USER ).receiveGetUserInputSettings( {} );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetAdvancedDataBreakdownsSettings( {} );
		// No Site Goals widget renders by default, so none shows breakdown
		// tabs and the conversion tracking disabled notice never applies
		// (tests that need it set up the widgets).
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetSiteGoalsSettings( { activeWidgets: [] } );
		// Mark the throttled availability sync as already done, so the mount
		// effect doesn't schedule one (tests that need it clear this).
		await setItem( AVAILABILITY_SYNC_CACHE_KEY, true );
	}

	beforeEach( async () => {
		await setUpRegistry();
	} );

	it( 'renders the "New" notice when dimensions are missing and nothing is in progress', () => {
		seedAvailableCustomDimensions( [] );

		const { getByText } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		expect( getByText( 'Get breakdown' ) ).toBeInTheDocument();
		expect( getByText( 'No thanks' ) ).toBeInTheDocument();
	} );

	it( 'gates each section on its own breakdown dimension', () => {
		// The ecommerce (plugin source) dimension exists; the lead (form)
		// dimension does not.
		seedAvailableCustomDimensions( [ 'googlesitekit_event_provider' ] );

		const lead = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);
		// The lead section's dimension is missing, so it shows the notice.
		expect( lead.getByText( 'Get breakdown' ) ).toBeInTheDocument();
		lead.unmount();

		const ecommerce = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.ECOMMERCE ] }
			/>,
			{ registry }
		);
		// The ecommerce section's dimension exists, so it shows nothing.
		expect( ecommerce.queryByText( 'Get breakdown' ) ).toBeNull();
	} );

	it( 'does not fall back to the "New" notice for a goal type enabled this session', () => {
		// The dimension is missing, but this goal type was triggered this session
		// (e.g. creation just finished and availability has not settled yet), so
		// the notice must not flash back to "New".
		seedAvailableCustomDimensions( [] );
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
			} );

		const { queryByText } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		expect( queryByText( 'Get breakdown' ) ).toBeNull();
	} );

	it( 'keeps the notice visible in a loading state once the CTA starts the OAuth flow', async () => {
		// No edit scope, so the CTA starts the OAuth redirect instead of creating
		// dimensions directly.
		provideUserAuthentication( registry, { grantedScopes: [] } );
		seedAvailableCustomDimensions( [] );

		const { getByRole, getByText } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		fireEvent.click( getByRole( 'button', { name: 'Get breakdown' } ) );

		// The notice persists (loading) rather than disappearing while the
		// redirect is pending, and the CTA is busy/disabled.
		await waitFor( () => {
			expect(
				getByRole( 'button', { name: 'Get breakdown' } )
			).toBeDisabled();
		} );
		expect(
			getByText( 'Want to see results for each form?' )
		).toBeInTheDocument();
	} );

	it( 'syncs available custom dimensions on mount (throttled) so a deleted dimension is detected', async () => {
		seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );
		// Not synced within the throttle window yet.
		await deleteItem( AVAILABILITY_SYNC_CACHE_KEY );

		const syncEndpoint = new RegExp(
			'^/google-site-kit/v1/modules/analytics-4/data/sync-custom-dimensions'
		);
		fetchMock.postOnce( syncEndpoint, {
			body: ALL_CUSTOM_DIMENSIONS,
			status: 200,
		} );

		render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		// A refresh is scheduled (the cached list is otherwise never re-synced).
		await waitFor( () => {
			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.isSyncingAvailableCustomDimensions()
			).toBe( true );
		} );

		// Wait for the scheduled sync to run. The datastore schedules it two
		// seconds out, and its timer outlives this test, so it would otherwise
		// fire during a later test, after `fetchMock` has been reset.
		await waitFor(
			() => {
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isSyncingAvailableCustomDimensions()
				).toBe( false );
			},
			{ timeout: 5000 }
		);

		expect( fetchMock ).toHaveFetched( syncEndpoint );
	} );

	it( 'does not sync for users who cannot manage the module (e.g. view-only)', async () => {
		seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );
		// Outside the throttle window, so a managing user would sync here.
		await deleteItem( AVAILABILITY_SYNC_CACHE_KEY );
		// The sync endpoint 403s without manage-options, so it must not be
		// scheduled at all for these users.
		provideUserCapabilities( registry, {
			[ PERMISSION_MANAGE_OPTIONS ]: false,
		} );

		render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		// Allow the cache-gated effect to run; it should bail without syncing.
		await waitFor( () => {
			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.isSyncingAvailableCustomDimensions()
			).toBe( false );
		} );
	} );

	it( 'does not sync again on mount while within the throttle window', async () => {
		seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );
		// The throttle cache is set in beforeEach, so no sync should be scheduled.

		render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		// Allow the (cache-gated) effect to run; it should bail without syncing.
		await waitFor( () => {
			expect(
				registry
					.select( MODULES_ANALYTICS_4 )
					.isSyncingAvailableCustomDimensions()
			).toBe( false );
		} );
	} );

	it( 'clears the loading state and shows the success notice when the required dimensions already exist on the property', async () => {
		// Edit scope granted, so the CTA creates directly instead of redirecting
		// to OAuth.
		provideUserAuthentication( registry, {
			grantedScopes: [ EDIT_SCOPE ],
		} );
		// The saved setting lacks the breakdown dimension, so the "New" notice
		// shows; the property itself already has every required dimension.
		seedAvailableCustomDimensions( [] );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetCustomDimensions( ALL_CUSTOM_DIMENSIONS, {
				propertyID: '12345',
			} );

		// Nothing is created; the "already exists" path syncs the available
		// dimensions, and the synced list includes the lead breakdown dimension.
		fetchMock.postOnce(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/sync-custom-dimensions'
			),
			{ body: ALL_CUSTOM_DIMENSIONS, status: 200 }
		);

		const { getByRole, findByText } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		fireEvent.click( getByRole( 'button', { name: 'Get breakdown' } ) );

		// The CTA resolves to the success notice instead of spinning forever.
		expect(
			await findByText( /Individual form tracking is now active/ )
		).toBeInTheDocument();
	} );

	it( 'returns to the "New" notice (not a stuck spinner or a vanished notice) when the confirming sync fails on the already-exists path', async () => {
		provideUserAuthentication( registry, {
			grantedScopes: [ EDIT_SCOPE ],
		} );
		seedAvailableCustomDimensions( [] );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveGetCustomDimensions( ALL_CUSTOM_DIMENSIONS, {
				propertyID: '12345',
			} );

		// The confirming sync fails, so `availableCustomDimensions` stays stale
		// and the success notice cannot render.
		fetchMock.postOnce(
			new RegExp(
				'^/google-site-kit/v1/modules/analytics-4/data/sync-custom-dimensions'
			),
			{ body: { code: 'error', message: 'Sync failed' }, status: 500 }
		);

		const { getByRole } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		fireEvent.click( getByRole( 'button', { name: 'Get breakdown' } ) );

		// The attempt resets, so the CTA settles back to the enabled "New"
		// notice — a retry path — instead of spinning forever or disappearing.
		await waitFor( () => {
			expect(
				getByRole( 'button', { name: 'Get breakdown' } )
			).toBeEnabled();
		} );
		expect( console ).toHaveErrored();
	} );

	it( 'renders the success notice at the triggering instance once the breakdown dimensions exist', () => {
		seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_ORIGIN_FORM_KEY ]: BREAKDOWN_ORIGIN_WIDGET,
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
			} );

		const { getByText } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		expect(
			getByText( /Individual form tracking is now active/ )
		).toBeInTheDocument();
	} );

	it( 'renders a single success notice only at the clicked instance', () => {
		seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );
		// The ecommerce widget notice was clicked.
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_ORIGIN_FORM_KEY ]: BREAKDOWN_ORIGIN_WIDGET,
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.ECOMMERCE,
			} );

		// Success at the clicked instance (ecommerce widget).
		const ecommerce = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.ECOMMERCE ] }
			/>,
			{ registry }
		);
		expect(
			ecommerce.getByText( /Sales plugin breakdown is now active/ )
		).toBeInTheDocument();
		ecommerce.unmount();

		// The other widget section (not clicked) shows nothing.
		const lead = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);
		expect( lead.container ).toBeEmptyDOMElement();
		lead.unmount();

		// The Side Panel (different origin) shows nothing.
		const panel = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_PANEL }
				goalTypes={ [ GOAL_TYPES.ECOMMERCE ] }
			/>,
			{ registry }
		);
		expect( panel.container ).toBeEmptyDOMElement();
	} );

	it( 'renders nothing at a non-origin location on success', () => {
		seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_ORIGIN_FORM_KEY ]: BREAKDOWN_ORIGIN_PANEL,
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
			} );

		const { container } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders nothing at a same-origin instance with a different goal type on success', () => {
		seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );
		// Both performance widgets share origin 'widget'; success triggered from
		// the lead widget must not also render in the ecommerce widget.
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_ORIGIN_FORM_KEY ]: BREAKDOWN_ORIGIN_WIDGET,
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
			} );

		const { container } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.ECOMMERCE ] }
			/>,
			{ registry }
		);

		expect( container ).toBeEmptyDOMElement();
	} );

	it( 'renders the generic error notice in both locations on creation failure', () => {
		seedAvailableCustomDimensions( [] );
		provideCustomDimensionError( registry, {
			customDimension: ALL_CUSTOM_DIMENSIONS[ 0 ],
			error: {
				code: 'internal_server_error',
				message: 'Internal server error',
				data: { status: 500 },
			},
		} );
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
			} );

		[ BREAKDOWN_ORIGIN_WIDGET, BREAKDOWN_ORIGIN_PANEL ].forEach(
			( origin ) => {
				const { getByText, getByRole, unmount } = render(
					<BreakdownNoticeArea
						origin={ origin }
						goalTypes={ [ GOAL_TYPES.LEAD ] }
					/>,
					{ registry }
				);

				expect(
					getByText( /Analytics update failed/ )
				).toBeInTheDocument();
				expect(
					getByRole( 'button', { name: 'Retry' } )
				).toBeInTheDocument();

				unmount();
			}
		);
	} );

	it( 'renders "Individual form tracking setup failed" title for LEAD permissions error in widget and panel', () => {
		seedAvailableCustomDimensions( [] );
		provideCustomDimensionError( registry, {
			customDimension: ALL_CUSTOM_DIMENSIONS[ 0 ],
			error: {
				code: 'insufficient_permissions',
				message: 'Insufficient permissions',
				data: { status: 403, reason: 'insufficientPermissions' },
			},
		} );
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
			} );

		[ BREAKDOWN_ORIGIN_WIDGET, BREAKDOWN_ORIGIN_PANEL ].forEach(
			( origin ) => {
				const { getByText, unmount } = render(
					<BreakdownNoticeArea
						origin={ origin }
						goalTypes={ [ GOAL_TYPES.LEAD ] }
					/>,
					{ registry }
				);

				expect(
					getByText( 'Individual form tracking setup failed' )
				).toBeInTheDocument();

				unmount();
			}
		);
	} );

	it( 'renders the permissions error notice and clears the loading state when the property custom dimensions load fails', () => {
		seedAvailableCustomDimensions( [] );

		const propertyID = registry
			.select( MODULES_ANALYTICS_4 )
			.getPropertyID();
		registry.dispatch( MODULES_ANALYTICS_4 ).setErrorForSelector(
			{
				code: 'insufficient_permissions',
				message: 'Insufficient permissions',
				data: { status: 403, reason: 'insufficientPermissions' },
			},
			'getCustomDimensions',
			[ propertyID ]
		);
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
			} );

		const { getByText, getByRole } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		// The permissions error notice replaces the otherwise-stuck loading state.
		expect(
			getByText( 'Individual form tracking setup failed' )
		).toBeInTheDocument();
		// Retry and dismiss are available, so the CTA is not stuck loading.
		expect( getByRole( 'button', { name: 'Retry' } ) ).toBeInTheDocument();
		expect( getByRole( 'button', { name: 'Got it' } ) ).toBeInTheDocument();
	} );

	it( 'puts the Retry CTA into its loading state while the enable flow runs', async () => {
		// No edit scope, so the retry starts the OAuth redirect and stays busy.
		provideUserAuthentication( registry, { grantedScopes: [] } );
		seedAvailableCustomDimensions( [] );

		const propertyID = registry
			.select( MODULES_ANALYTICS_4 )
			.getPropertyID();
		registry.dispatch( MODULES_ANALYTICS_4 ).setErrorForSelector(
			{
				code: 'insufficient_permissions',
				message: 'Insufficient permissions',
				data: { status: 403, reason: 'insufficientPermissions' },
			},
			'getCustomDimensions',
			[ propertyID ]
		);
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
			} );

		const { getByRole } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		fireEvent.click( getByRole( 'button', { name: 'Retry' } ) );

		// The notice stays on its error variant, with the CTA showing the retry is
		// underway and no longer re-triggerable.
		await waitFor( () => {
			const retryButton = getByRole( 'button', { name: 'Retry' } );

			expect( retryButton ).toHaveClass(
				'googlesitekit-notice__cta--spinner__running'
			);
			expect( retryButton ).toBeDisabled();
		} );
	} );

	it( 'should render "Sales plugin breakdown setup failed" title for ECOMMERCE permissions error in widget and panel', () => {
		seedAvailableCustomDimensions( [] );
		provideCustomDimensionError( registry, {
			customDimension: ALL_CUSTOM_DIMENSIONS[ 0 ],
			error: {
				code: 'insufficient_permissions',
				message: 'Insufficient permissions',
				data: { status: 403, reason: 'insufficientPermissions' },
			},
		} );
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.ECOMMERCE,
			} );

		[ BREAKDOWN_ORIGIN_WIDGET, BREAKDOWN_ORIGIN_PANEL ].forEach(
			( origin ) => {
				const { getByText, unmount } = render(
					<BreakdownNoticeArea
						origin={ origin }
						goalTypes={ [ GOAL_TYPES.ECOMMERCE ] }
					/>,
					{ registry }
				);

				expect(
					getByText( 'Sales plugin breakdown setup failed' )
				).toBeInTheDocument();

				unmount();
			}
		);
	} );

	it( 'should render "Event breakdown setup failed" title for BREAKDOWN_SCOPE_BOTH permissions error in the panel', () => {
		seedAvailableCustomDimensions( [] );
		provideCustomDimensionError( registry, {
			customDimension: ALL_CUSTOM_DIMENSIONS[ 0 ],
			error: {
				code: 'insufficient_permissions',
				message: 'Insufficient permissions',
				data: { status: 403, reason: 'insufficientPermissions' },
			},
		} );
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_SCOPE_FORM_KEY ]: BREAKDOWN_SCOPE_BOTH,
			} );

		const { getByText } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_PANEL }
				goalTypes={ [ GOAL_TYPES.ECOMMERCE, GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		expect(
			getByText( 'Event breakdown setup failed' )
		).toBeInTheDocument();
	} );

	it( 'should render each widget the error title of its own scope after a Side Panel permissions error', () => {
		seedAvailableCustomDimensions( [] );
		provideCustomDimensionError( registry, {
			customDimension: ALL_CUSTOM_DIMENSIONS[ 0 ],
			error: {
				code: 'insufficient_permissions',
				message: 'Insufficient permissions',
				data: { status: 403, reason: 'insufficientPermissions' },
			},
		} );
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_ORIGIN_FORM_KEY ]: BREAKDOWN_ORIGIN_PANEL,
				[ BREAKDOWN_SCOPE_FORM_KEY ]: BREAKDOWN_SCOPE_BOTH,
			} );

		[
			{
				goalType: GOAL_TYPES.ECOMMERCE,
				title: 'Sales plugin breakdown setup failed',
			},
			{
				goalType: GOAL_TYPES.LEAD,
				title: 'Individual form tracking setup failed',
			},
		].forEach( ( { goalType, title } ) => {
			const { getByText, queryByText, unmount } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ goalType ] }
				/>,
				{ registry }
			);

			expect( getByText( title ) ).toBeInTheDocument();
			expect(
				queryByText( 'Event breakdown setup failed' )
			).not.toBeInTheDocument();

			unmount();
		} );
	} );

	it( 'does not render the error notice for a section whose dimension already exists', () => {
		// The lead (form) dimension already exists; only the ecommerce one is
		// missing.
		seedAvailableCustomDimensions( [ 'googlesitekit_form_id' ] );
		provideCustomDimensionError( registry, {
			customDimension: ALL_CUSTOM_DIMENSIONS[ 0 ],
			error: {
				code: 'internal_server_error',
				message: 'Internal server error',
				data: { status: 500 },
			},
		} );
		registry
			.dispatch( CORE_FORMS )
			.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
				[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.ECOMMERCE,
			} );

		// The lead section's dimension exists, so it is not eligible for the
		// error even though creation failed overall.
		const { queryByText } = render(
			<BreakdownNoticeArea
				origin={ BREAKDOWN_ORIGIN_WIDGET }
				goalTypes={ [ GOAL_TYPES.LEAD ] }
			/>,
			{ registry }
		);

		expect( queryByText( /Analytics update failed/ ) ).toBeNull();
	} );

	describe( 'combined Side Panel notice', () => {
		it( 'renders the "both" New copy when both breakdown dimensions are missing', () => {
			seedAvailableCustomDimensions( [] );
			provideSiteInfo( registry, {
				hasMultipleActiveEcommerceEventProviders: true,
			} );

			const { getByText } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_PANEL }
					goalTypes={ [ GOAL_TYPES.ECOMMERCE, GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect(
				getByText(
					/Have multiple forms, or using both WooCommerce and Easy Digital Downloads/
				)
			).toBeInTheDocument();
		} );

		it( 'scopes the combined notice to the goal type still missing its dimension', () => {
			// The lead (form) dimension exists; only the ecommerce one is missing.
			seedAvailableCustomDimensions( [ 'googlesitekit_form_id' ] );
			provideSiteInfo( registry, {
				hasMultipleActiveEcommerceEventProviders: true,
			} );

			const { getByText } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_PANEL }
					goalTypes={ [ GOAL_TYPES.ECOMMERCE, GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect(
				getByText(
					'See how different plugins contribute to your goals'
				)
			).toBeInTheDocument();
		} );

		it( 'renders the combined success notice once both dimensions exist', () => {
			seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );
			registry
				.dispatch( CORE_FORMS )
				.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
					[ BREAKDOWN_ORIGIN_FORM_KEY ]: BREAKDOWN_ORIGIN_PANEL,
					[ BREAKDOWN_SCOPE_FORM_KEY ]: BREAKDOWN_SCOPE_BOTH,
				} );

			const { getByText } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_PANEL }
					goalTypes={ [ GOAL_TYPES.ECOMMERCE, GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect(
				getByText( /Event breakdown is now active/ )
			).toBeInTheDocument();
		} );
	} );

	describe( 'gating', () => {
		it( 'renders nothing for view-only dashboard users', () => {
			seedAvailableCustomDimensions( [] );

			const { container } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{
					registry,
					viewContext: VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
				}
			);

			expect( container ).toBeEmptyDOMElement();
		} );

		it( 'renders nothing before the intro modal has been dismissed', () => {
			seedAvailableCustomDimensions( [] );
			registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

			const { container } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect( container ).toBeEmptyDOMElement();
		} );

		it( 'renders nothing once the "New" notice has been dismissed', () => {
			seedAvailableCustomDimensions( [] );
			registry
				.dispatch( CORE_USER )
				.receiveGetDismissedItems( [
					SITE_GOALS_INTRO_MODAL_BANNER,
					SITE_GOALS_BREAKDOWN_NOTICE,
				] );

			const { container } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect( container ).toBeEmptyDOMElement();
		} );
	} );

	describe( 'on page reload (form state cleared)', () => {
		it( 'renders the "New" notice when dimensions are still missing', () => {
			seedAvailableCustomDimensions( [] );

			const { getByText } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect( getByText( 'Get breakdown' ) ).toBeInTheDocument();
		} );

		it( 'renders nothing when all dimensions already exist', () => {
			seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );

			const { container } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect( container ).toBeEmptyDOMElement();
		} );
	} );

	describe( '"view_notification" tracking', () => {
		// Spying on `trackEventOnce` (not `trackEvent`) matters here: it is the
		// one routed to `handleNewNoticeView`/`handleSuccessView`/
		// `handleErrorView`, and it dedupes on the full call signature at the
		// module level. That module-level dedup is what makes the "once ever"
		// guarantee survive the wrapping widget remounting this notice (e.g. its
		// data briefly resolves to a loading/error/null branch and back) — the
		// `withIntersectionObserver` HOC's own once-per-mount guard cannot do
		// that on its own, since a remount gives it a fresh instance.
		let mockTrackEventOnce: jest.SpiedFunction<
			typeof tracking.trackEventOnce
		>;

		const { getObservedElements, simulateAllIntersections } =
			mockIntersectionObserver();

		beforeEach( () => {
			mockTrackEventOnce = jest.spyOn( tracking, 'trackEventOnce' );
		} );

		afterEach( () => {
			mockTrackEventOnce.mockRestore();
		} );

		function simulateInView() {
			expect( getObservedElements().length ).toBeGreaterThan( 0 );

			act( () => {
				simulateAllIntersections( true );
			} );
		}

		it( 'does not track the "New" notice view until it is scrolled into view, and not again once it moves into a loading state', async () => {
			// No edit scope, so the CTA starts the OAuth redirect rather than
			// creating dimensions directly, keeping the notice in a loading
			// state without unmounting it.
			provideUserAuthentication( registry, { grantedScopes: [] } );
			seedAvailableCustomDimensions( [] );

			const { getByRole } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			// Rendering (mounting) alone must not fire the view event.
			expect( mockTrackEventOnce ).not.toHaveBeenCalledWith(
				expect.stringContaining( '_site-goals-breakdown-notice' ),
				'view_notification',
				expect.anything()
			);

			simulateInView();

			expect( mockTrackEventOnce ).toHaveBeenCalledWith(
				expect.stringContaining( '_site-goals-breakdown-notice' ),
				'view_notification',
				'widget_lead'
			);

			fireEvent.click( getByRole( 'button', { name: 'Get breakdown' } ) );

			await waitFor( () => {
				expect(
					getByRole( 'button', { name: 'Get breakdown' } )
				).toBeDisabled();
			} );

			// The "loading" state reuses the same mounted notice instance (and
			// its already-disconnected observer), so it must not track a
			// second "view" once the CTA starts the OAuth flow.
			const viewNotificationCalls = mockTrackEventOnce.mock.calls.filter(
				( [ , action ] ) => action === 'view_notification'
			);
			expect( viewNotificationCalls ).toHaveLength( 1 );
		} );

		it( 'does not track the error notice view until it is scrolled into view', () => {
			seedAvailableCustomDimensions( [] );
			provideCustomDimensionError( registry, {
				customDimension: ALL_CUSTOM_DIMENSIONS[ 0 ],
				error: {
					code: 'internal_server_error',
					message: 'Internal server error',
					data: { status: 500 },
				},
			} );
			registry
				.dispatch( CORE_FORMS )
				.setValues( FORM_CUSTOM_DIMENSIONS_CREATE, {
					[ BREAKDOWN_SCOPE_FORM_KEY ]: GOAL_TYPES.LEAD,
				} );

			render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect( mockTrackEventOnce ).not.toHaveBeenCalledWith(
				expect.stringContaining( '_site-goals-breakdown-error-notice' ),
				'view_notification',
				expect.anything()
			);

			simulateInView();

			expect( mockTrackEventOnce ).toHaveBeenCalledWith(
				expect.stringContaining( '_site-goals-breakdown-error-notice' ),
				'view_notification',
				'setup_error'
			);
		} );

		it( 'routes the view through `trackEventOnce` with the same arguments even if the wrapping widget remounts the notice', () => {
			// Regression test: the notice can legitimately remount while the
			// page stays open (its containing widget's data can briefly
			// resolve to a different branch and back), which resets the
			// `withIntersectionObserver` HOC's own per-mount "already viewed"
			// guard. Relying on that guard alone would re-track the view on
			// every such remount; routing through `trackEventOnce` keeps the
			// call signature identical across remounts so its own module-level
			// dedup — not this component — is what prevents a second real
			// analytics ping.
			seedAvailableCustomDimensions( [] );

			const { unmount } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			simulateInView();
			unmount();

			render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			simulateInView();

			const viewNotificationCalls = mockTrackEventOnce.mock.calls.filter(
				( [ , action ] ) => action === 'view_notification'
			);
			expect( viewNotificationCalls ).toHaveLength( 2 );
			expect( viewNotificationCalls[ 0 ] ).toEqual(
				viewNotificationCalls[ 1 ]
			);
		} );
	} );

	describe( 'against the conversion tracking setting', () => {
		it.each( [
			[ 'the dimensions are missing and it is on', [], true, true ],
			[ 'the dimensions are missing and it is off', [], false, true ],
			[
				'the dimensions exist but it is off',
				ALL_CUSTOM_DIMENSIONS,
				false,
				true,
			],
			[
				'the dimensions exist and it is on',
				ALL_CUSTOM_DIMENSIONS,
				true,
				false,
			],
		] )(
			'shows the "New" notice only while the breakdown is not enabled, when %s',
			async (
				_,
				availableCustomDimensions,
				conversionTracking,
				showsNotice
			) => {
				await setUpRegistry( { conversionTracking } );
				seedAvailableCustomDimensions( availableCustomDimensions );

				const { queryByText } = render(
					<BreakdownNoticeArea
						origin={ BREAKDOWN_ORIGIN_WIDGET }
						goalTypes={ [ GOAL_TYPES.LEAD ] }
					/>,
					{ registry }
				);

				expect( !! queryByText( 'Get breakdown' ) ).toBe( showsNotice );
			}
		);

		it( 'tells a site that already has the dimensions that conversion tracking will be enabled', async () => {
			// The dimensions came from another custom dimensions CTA, which
			// leaves conversion tracking alone.
			await setUpRegistry( { conversionTracking: false } );
			seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );

			const { getByText } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect(
				getByText(
					/Enabling this breakdown will also enable conversion tracking for your forms\./
				)
			).toBeInTheDocument();
		} );

		it( 'enables the breakdown once "Get breakdown" switches conversion tracking on for a site that already has the dimensions', async () => {
			await setUpRegistry( { conversionTracking: false } );
			provideUserAuthentication( registry, {
				grantedScopes: [ EDIT_SCOPE ],
			} );
			seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );
			registry
				.dispatch( MODULES_ANALYTICS_4 )
				.receiveGetCustomDimensions( ALL_CUSTOM_DIMENSIONS, {
					propertyID: '12345',
				} );

			fetchMock.postOnce( conversionTrackingEndpoint, {
				body: { enabled: true },
				status: 200,
			} );
			// Nothing is left to create, so the action only syncs.
			fetchMock.postOnce(
				new RegExp(
					'^/google-site-kit/v1/modules/analytics-4/data/sync-custom-dimensions'
				),
				{ body: ALL_CUSTOM_DIMENSIONS, status: 200 }
			);

			const { getByRole, findByText } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			fireEvent.click( getByRole( 'button', { name: 'Get breakdown' } ) );

			expect(
				await findByText( /Individual form tracking is now active/ )
			).toBeInTheDocument();
			expect(
				registry.select( CORE_SITE ).isConversionTrackingEnabled()
			).toBe( true );
			expect( fetchMock ).not.toHaveFetched(
				new RegExp(
					'^/google-site-kit/v1/modules/analytics-4/data/create-custom-dimension'
				)
			);
		} );

		it( 'shows no notice while the setting is still loading, even when the dimensions exist', async () => {
			await setUpRegistry( { conversionTracking: 'loading' } );
			seedAvailableCustomDimensions( ALL_CUSTOM_DIMENSIONS );

			const { queryByText } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect( queryByText( 'Get breakdown' ) ).not.toBeInTheDocument();
		} );

		it( 'leaves conversion tracking off when the notice is dismissed', async () => {
			await setUpRegistry( { conversionTracking: false } );
			seedAvailableCustomDimensions( [] );
			fetchMock.post(
				new RegExp(
					'^/google-site-kit/v1/core/user/data/dismiss-item'
				),
				{ body: [ SITE_GOALS_BREAKDOWN_NOTICE ], status: 200 }
			);

			const { getByText, waitForRegistry } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			fireEvent.click( getByText( 'No thanks' ) );

			await waitForRegistry();

			expect(
				registry.select( CORE_SITE ).isConversionTrackingEnabled()
			).toBe( false );
			expect( fetchMock ).not.toHaveFetched( conversionTrackingEndpoint, {
				method: 'POST',
			} );
		} );

		it( 'shows no notice while the setting is still loading', async () => {
			await setUpRegistry( { conversionTracking: 'loading' } );
			seedAvailableCustomDimensions( [] );

			const { queryByText } = render(
				<BreakdownNoticeArea
					origin={ BREAKDOWN_ORIGIN_WIDGET }
					goalTypes={ [ GOAL_TYPES.LEAD ] }
				/>,
				{ registry }
			);

			expect( queryByText( 'Get breakdown' ) ).not.toBeInTheDocument();
		} );

		describe( 'once conversion tracking is switched off after the breakdown was in use', () => {
			// Puts a widget in the state where it shows breakdown tabs: the
			// widget renders, its dimension exists and holds values.
			function provideBreakdownInUse( leadBreakdownValues: string[] ) {
				registry.dispatch( CORE_USER ).setReferenceDate( '2020-09-08' );
				provideSiteGoalsBreakdownInUse( registry, leadBreakdownValues );
			}

			it.each( [
				[ 'a widget', BREAKDOWN_ORIGIN_WIDGET, [ GOAL_TYPES.LEAD ] ],
				[
					'the Side Panel',
					BREAKDOWN_ORIGIN_PANEL,
					[ GOAL_TYPES.ECOMMERCE, GOAL_TYPES.LEAD ],
				],
			] )(
				'should render nothing in %s while a widget shows breakdown tabs',
				async ( _, origin, goalTypes ) => {
					await setUpRegistry( { conversionTracking: false } );
					provideBreakdownInUse( [ '5' ] );

					const { container } = render(
						<BreakdownNoticeArea
							origin={ origin }
							goalTypes={ goalTypes }
						/>,
						{ registry }
					);

					expect( container ).toBeEmptyDOMElement();
				}
			);

			it( 'should show the "Get breakdown" notice with the conversion tracking disclosure when no widget has shown breakdown tabs', async () => {
				await setUpRegistry( { conversionTracking: false } );
				provideBreakdownInUse( [] );

				const { getByText } = render(
					<BreakdownNoticeArea
						origin={ BREAKDOWN_ORIGIN_WIDGET }
						goalTypes={ [ GOAL_TYPES.LEAD ] }
					/>,
					{ registry }
				);

				expect( getByText( 'Get breakdown' ) ).toBeInTheDocument();
				expect(
					getByText(
						/Enabling this breakdown will also enable conversion tracking for your forms\./
					)
				).toBeInTheDocument();
			} );

			it( 'should render nothing while the breakdown values report loads', async () => {
				await setUpRegistry( { conversionTracking: false } );
				registry.dispatch( CORE_USER ).setReferenceDate( '2020-09-08' );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetSiteGoalsSettings( {
						activeWidgets: [ GOAL_TYPES.LEAD ],
					} );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
					propertyID: '12345',
					availableCustomDimensions: ALL_CUSTOM_DIMENSIONS,
					detectedEvents: [ 'contact' ],
				} );
				freezeFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/analytics-4/data/report'
					)
				);

				const { container } = render(
					<BreakdownNoticeArea
						origin={ BREAKDOWN_ORIGIN_WIDGET }
						goalTypes={ [ GOAL_TYPES.LEAD ] }
					/>,
					{ registry }
				);

				expect( container ).toBeEmptyDOMElement();
			} );
		} );
	} );
} );
