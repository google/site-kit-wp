/**
 * Reader Revenue Manager express setup `useRecordExpressSetupProgress` hook tests.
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
import {
	EXPRESS_SETUP_CTAS,
	EXPRESS_SETUP_STEPS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { getProgressUpdate } from '@/js/modules/reader-revenue-manager/utils/progress';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	actHook as act,
	createTestRegistry,
	renderHook,
	waitFor,
	waitForDefaultTimeouts,
} from '@tests/js/test-utils';
import useCTAID from './useCTAID';
import useRecordExpressSetupProgress from './useRecordExpressSetupProgress';

describe( 'useRecordExpressSetupProgress', () => {
	mockLocation();

	const userSettingsEndpoint = new RegExp(
		'^/google-site-kit/v1/modules/reader-revenue-manager/data/user-settings'
	);

	const CTA_TYPE = EXPRESS_SETUP_CTAS.NEWSLETTER_SIGNUP;
	const CTA_ID = 'a1b2c3';
	const SETTINGS_RESPONSE = {
		body: { lastActionedExpressSetups: {} },
		status: 200,
	};

	// 2026-01-01 00:00:00.500 UTC, so flooring to seconds is observable.
	const NOW_IN_MS = 1767225600500;
	const NOW_IN_SECONDS = Math.floor( NOW_IN_MS / 1000 );

	type HookProps = { stepSlug?: EXPRESS_SETUP_STEPS };

	let registry: Registry;
	let dateNowSpy: jest.SpyInstance;

	function getSavedData(): Record< string, Record< string, unknown > >[] {
		return fetchMock
			.calls( userSettingsEndpoint )
			.map( ( call ) => JSON.parse( String( call[ 1 ]?.body ) ).data );
	}

	function renderProgressHook() {
		return renderHook(
			( { stepSlug }: HookProps ) => ( {
				ctaIDState: useCTAID(),
				progress: useRecordExpressSetupProgress( CTA_TYPE, stepSlug ),
			} ),
			{ registry, initialProps: {} as HookProps }
		);
	}

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		dateNowSpy = jest.spyOn( Date, 'now' ).mockReturnValue( NOW_IN_MS );

		global.location.href = `http://example.com/?cta=${ CTA_TYPE }`;

		fetchMock.post( userSettingsEndpoint, SETTINGS_RESPONSE );
	} );

	afterEach( () => {
		dateNowSpy.mockRestore();
	} );

	it( 'should not save anything while the step is undefined', async () => {
		renderProgressHook();

		await waitForDefaultTimeouts();

		expect( fetchMock ).not.toHaveFetched( userSettingsEndpoint );
	} );

	it( 'should save what getProgressUpdate() returns', async () => {
		const { rerender } = renderProgressHook();

		rerender( { stepSlug: EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE } );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetchedTimes( 1, userSettingsEndpoint );
		} );

		expect( getSavedData() ).toEqual( [
			getProgressUpdate( {
				ctaType: CTA_TYPE,
				stepSlug: EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE,
				now: NOW_IN_SECONDS,
			} ),
		] );
	} );

	it( 'should not save again on the same step', async () => {
		const { rerender } = renderProgressHook();

		rerender( { stepSlug: EXPRESS_SETUP_STEPS.CONNECT_PUBLICATION } );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetchedTimes( 1, userSettingsEndpoint );
		} );

		rerender( { stepSlug: EXPRESS_SETUP_STEPS.CONNECT_PUBLICATION } );
		await waitForDefaultTimeouts();

		expect( fetchMock ).toHaveFetchedTimes( 1, userSettingsEndpoint );
	} );

	it( 'should start saves in the order requested, each after the previous one finished', async () => {
		const release: { first?: () => void } = {};

		fetchMock.reset();
		fetchMock.postOnce( userSettingsEndpoint, () => {
			return new Promise( ( resolve ) => {
				release.first = () => resolve( SETTINGS_RESPONSE );
			} );
		} );
		fetchMock.post( userSettingsEndpoint, SETTINGS_RESPONSE, {
			overwriteRoutes: false,
		} );

		const { rerender } = renderProgressHook();

		rerender( { stepSlug: EXPRESS_SETUP_STEPS.CONNECT_PUBLICATION } );
		rerender( { stepSlug: EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE } );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetchedTimes( 1, userSettingsEndpoint );
		} );
		await waitForDefaultTimeouts();

		// The second save has not started while the first is pending.
		expect( fetchMock ).toHaveFetchedTimes( 1, userSettingsEndpoint );

		release.first?.();

		await waitFor( () => {
			expect( fetchMock ).toHaveFetchedTimes( 2, userSettingsEndpoint );
		} );
	} );

	it( 'should keep saving after a save fails, and show no error', async () => {
		fetchMock.reset();
		fetchMock.postOnce( userSettingsEndpoint, {
			body: {
				code: 'internal_server_error',
				message: 'Internal server error',
				data: { status: 500 },
			},
			status: 500,
		} );
		fetchMock.post( userSettingsEndpoint, SETTINGS_RESPONSE, {
			overwriteRoutes: false,
		} );

		const { rerender } = renderProgressHook();

		rerender( { stepSlug: EXPRESS_SETUP_STEPS.CONNECT_PUBLICATION } );
		rerender( { stepSlug: EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE } );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetchedTimes( 2, userSettingsEndpoint );
		} );

		expect( console ).toHaveErroredWith(
			'Google Site Kit API Error',
			'method:POST',
			'datapoint:user-settings',
			'type:modules',
			'identifier:reader-revenue-manager',
			'error:"Internal server error"'
		);

		expect(
			registry
				.select( MODULES_READER_REVENUE_MANAGER )
				.getErrorForAction( 'saveUserSettings', [] )
		).not.toBeDefined();
	} );

	it( 'should save a ctaID removed while the step is undefined once the step resolves', async () => {
		global.location.href = `http://example.com/?cta=${ CTA_TYPE }&ctaID=${ CTA_ID }`;

		const { result, rerender } = renderProgressHook();

		act( () => {
			result.current.ctaIDState[ 1 ]();
		} );
		await waitForDefaultTimeouts();

		expect( fetchMock ).not.toHaveFetched( userSettingsEndpoint );

		rerender( { stepSlug: EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE } );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetchedTimes( 1, userSettingsEndpoint );
		} );

		expect( getSavedData() ).toEqual( [
			getProgressUpdate( {
				ctaType: CTA_TYPE,
				stepSlug: EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE,
				previousCTAID: CTA_ID,
				now: NOW_IN_SECONDS,
			} ),
		] );
	} );

	it( 'should not treat a ctaID already set at mount as added', async () => {
		global.location.href = `http://example.com/?cta=${ CTA_TYPE }&ctaID=${ CTA_ID }`;

		const { rerender } = renderProgressHook();

		rerender( { stepSlug: EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE } );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetchedTimes( 1, userSettingsEndpoint );
		} );

		expect( getSavedData() ).toEqual( [
			{
				lastActionedExpressSetups: {
					[ `${ CTA_TYPE }:${ CTA_ID }` ]: NOW_IN_SECONDS,
				},
			},
		] );
	} );

	it( 'should send one save when a ctaID is added on the same step', async () => {
		const { result, rerender } = renderProgressHook();

		rerender( { stepSlug: EXPRESS_SETUP_STEPS.NEWSLETTER_SIGNUP_FORM } );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetchedTimes( 1, userSettingsEndpoint );
		} );

		act( () => {
			result.current.ctaIDState[ 1 ]( CTA_ID );
		} );

		await waitFor( () => {
			expect( fetchMock ).toHaveFetchedTimes( 2, userSettingsEndpoint );
		} );

		expect( getSavedData()[ 1 ] ).toEqual( {
			lastActionedExpressSetups: {
				[ `${ CTA_TYPE }:new` ]: null,
				[ `${ CTA_TYPE }:${ CTA_ID }` ]: NOW_IN_SECONDS,
			},
		} );
	} );
} );
