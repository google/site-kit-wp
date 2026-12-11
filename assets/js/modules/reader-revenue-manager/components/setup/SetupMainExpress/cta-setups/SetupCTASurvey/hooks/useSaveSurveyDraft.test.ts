/**
 * Reader Revenue Manager survey CTA `useSaveSurveyDraft` hook tests.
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

// The survey configuration uses the field names of the `webcontentpublisher` API.
/* eslint-disable sitekit/acronym-case */

/**
 * External dependencies
 */
import type { MouseEvent } from 'react';

/**
 * Internal dependencies
 */
import { Registry } from '@/js/googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { RRM_SURVEY_DRAFT_SAVED_NOTICE_DISMISSED_KEY } from '@/js/modules/reader-revenue-manager/constants';
import {
	draftSurveyCTA,
	publications,
} from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	type CTA,
	type SurveyConfig,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { providePublications } from '@/js/modules/reader-revenue-manager/utils/test-utils';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	actHook as act,
	createTestRegistry,
	renderHook,
} from '@tests/js/test-utils';
import useSaveSurveyDraft, {
	DRAFT_SAVED_CONFIRMATION_TIMEOUT,
	type SurveyDraftValues,
} from './useSaveSurveyDraft';

const CTA_ID = '5c3027196-gh6d';

const PUBLICATION_PARAMS = {
	organizationID: publications[ 0 ].organizationId,
	publicationID: publications[ 0 ].publicationId,
};

const createCTAEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/create-cta'
);
const updateCTAEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/cta(?:\\?|$)'
);
const ctasEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
);
const publicationEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/publication(?:\\?|$)'
);
const settingsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
);
const dismissItemEndpoint = new RegExp(
	'^/google-site-kit/v1/core/user/data/dismiss-item'
);

// The draft's survey configuration, as the survey form sends it.
const savedConfig: SurveyConfig = {
	customMessage: 'Tell us a little about yourself',
	questions: [
		{ presetQuestion: { questionId: 4, answerIds: [ 3, 1, 2 ] } },
		{
			customQuestion: {
				displayText: 'Which section do you read most?',
				categoryLabel: 'Sections',
				answerChoices: [
					{ displayText: 'News' },
					{ displayText: 'Sport' },
				],
			},
		},
		{ presetQuestion: { questionId: 1 } },
	],
};

const changedConfig: SurveyConfig = {
	...savedConfig,
	customMessage: 'Tell us more about yourself',
};

const serverError = {
	code: 'internal_server_error',
	message: 'Internal server error',
	data: { status: 500 },
};

describe( 'useSaveSurveyDraft', () => {
	mockLocation();

	let registry: Registry;

	function provideCTA( cta: CTA ) {
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTA( cta, {
				...PUBLICATION_PARAMS,
				ctaID: CTA_ID,
			} );
	}

	function renderUseSaveSurveyDraft( values: SurveyDraftValues ) {
		return renderHook(
			( props: { values: SurveyDraftValues } ) =>
				useSaveSurveyDraft( props.values ),
			{
				registry,
				features: [ 'rrmSurveyCTA' ],
				initialProps: { values },
			}
		);
	}

	function hasErrors() {
		return registry.select( MODULES_READER_REVENUE_MANAGER ).hasErrors();
	}

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( PUBLICATION_PARAMS );
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );

		providePublications( registry, [ publications[ 0 ] ] );

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetPublicationCTAs(
				[ draftSurveyCTA ],
				PUBLICATION_PARAMS
			);

		registry.dispatch( CORE_USER ).receiveGetDismissedItems( [] );

		fetchMock.post( dismissItemEndpoint, {
			body: [ RRM_SURVEY_DRAFT_SAVED_NOTICE_DISMISSED_KEY ],
			status: 200,
		} );

		global.location.href = `http://example.com/?cta=survey&ctaID=${ CTA_ID }`;
	} );

	describe( 'saving', () => {
		it( 'should create the survey CTA as a draft with no ctaID', async () => {
			global.location.href = 'http://example.com/?cta=survey';

			fetchMock.postOnce( createCTAEndpoint, {
				body: draftSurveyCTA,
				status: 200,
			} );
			fetchMock.getOnce( publicationEndpoint, {
				body: publications[ 0 ],
				status: 200,
			} );
			fetchMock.getOnce( ctasEndpoint, {
				body: [ draftSurveyCTA ],
				status: 200,
			} );
			fetchMock.postOnce( settingsEndpoint, ( _url, opts ) => ( {
				body: JSON.parse( opts.body as string ).data,
				status: 200,
			} ) );

			const { result } = renderUseSaveSurveyDraft( {
				config: savedConfig,
			} );

			await act( async () => {
				await result.current.onSaveDraft?.();
			} );

			expect( fetchMock ).toHaveFetched( createCTAEndpoint, {
				body: {
					data: {
						...PUBLICATION_PARAMS,
						data: {
							type: 'SURVEY',
							state: 'DRAFT',
							config: savedConfig,
						},
					},
				},
			} );
			expect( global.location.href ).toContain( `ctaID=${ CTA_ID }` );
		} );

		it( 'should update the CTA and load the CTAs again, without saving the settings, with a ctaID', async () => {
			provideCTA( draftSurveyCTA );

			const updatedCTA = {
				...draftSurveyCTA,
				displayName: 'Renamed survey',
				surveyConfig: changedConfig,
			};

			fetchMock.postOnce( updateCTAEndpoint, {
				body: updatedCTA,
				status: 200,
			} );
			fetchMock.getOnce( ctasEndpoint, {
				body: [ updatedCTA ],
				status: 200,
			} );

			const { result } = renderUseSaveSurveyDraft( {
				displayName: 'Renamed survey',
				config: changedConfig,
			} );

			await act( async () => {
				await result.current.onSaveDraft?.();
			} );

			expect( fetchMock ).toHaveFetched( updateCTAEndpoint, {
				body: {
					data: {
						...PUBLICATION_PARAMS,
						ctaID: CTA_ID,
						data: {
							type: 'SURVEY',
							config: changedConfig,
							displayName: 'Renamed survey',
						},
					},
				},
			} );
			expect( fetchMock ).toHaveFetched( ctasEndpoint );
			expect( fetchMock ).not.toHaveFetched( settingsEndpoint );
			expect( fetchMock ).not.toHaveFetched( createCTAEndpoint );
		} );

		it( 'should not send a display name when the step does not change it', async () => {
			provideCTA( draftSurveyCTA );

			fetchMock.postOnce( updateCTAEndpoint, {
				body: draftSurveyCTA,
				status: 200,
			} );
			fetchMock.getOnce( ctasEndpoint, {
				body: [ draftSurveyCTA ],
				status: 200,
			} );

			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			await act( async () => {
				await result.current.onSaveDraft?.();
			} );

			expect( fetchMock ).toHaveFetched( updateCTAEndpoint, {
				body: {
					data: {
						...PUBLICATION_PARAMS,
						ctaID: CTA_ID,
						data: { type: 'SURVEY', config: changedConfig },
					},
				},
			} );
		} );
	} );

	describe( 'availability', () => {
		it( 'should return no onSaveDraft for an ACTIVE CTA', () => {
			provideCTA( { ...draftSurveyCTA, state: 'ACTIVE' } );

			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			expect( result.current.onSaveDraft ).toBeUndefined();
		} );

		it.each( [
			[ 'a DRAFT CTA', true ],
			[ 'no ctaID', false ],
		] )( 'should return onSaveDraft for %s', ( _, hasCTAID ) => {
			if ( hasCTAID ) {
				provideCTA( draftSurveyCTA );
			} else {
				global.location.href = 'http://example.com/?cta=survey';
			}

			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			expect( result.current.onSaveDraft ).toBeInstanceOf( Function );
		} );
	} );

	describe( 'canSaveDraft', () => {
		beforeEach( () => {
			provideCTA( draftSurveyCTA );
		} );

		it( 'should be false while the values match the CTA, and true after a change', () => {
			const { result, rerender } = renderUseSaveSurveyDraft( {
				displayName: draftSurveyCTA.displayName,
				config: savedConfig,
			} );

			expect( result.current.canSaveDraft ).toBe( false );

			rerender( {
				values: { displayName: 'Renamed survey', config: savedConfig },
			} );

			expect( result.current.canSaveDraft ).toBe( true );

			rerender( {
				values: {
					displayName: draftSurveyCTA.displayName,
					config: changedConfig,
				},
			} );

			expect( result.current.canSaveDraft ).toBe( true );
		} );

		it.each( [
			[ 'the display name is empty', { displayName: '' } ],
			[ 'the display name is only spaces', { displayName: '   ' } ],
			[
				'the survey text is empty',
				{ config: { ...changedConfig, customMessage: '' } },
			],
			[
				'the survey text is only spaces',
				{ config: { ...changedConfig, customMessage: '   ' } },
			],
		] )( 'should be false when %s', ( _, values ) => {
			const { result } = renderUseSaveSurveyDraft( {
				displayName: 'Renamed survey',
				config: changedConfig,
				...values,
			} );

			expect( result.current.canSaveDraft ).toBe( false );
		} );

		it( 'should not require a display name when the values leave it out', () => {
			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			expect( result.current.canSaveDraft ).toBe( true );
		} );

		it( 'should be true with no ctaID', () => {
			global.location.href = 'http://example.com/?cta=survey';

			const { result } = renderUseSaveSurveyDraft( {
				config: { ...savedConfig, questions: [] },
			} );

			expect( result.current.canSaveDraft ).toBe( true );
		} );
	} );

	describe( 'isSavingDraft', () => {
		beforeEach( () => {
			provideCTA( draftSurveyCTA );
		} );

		it( 'should be true while saving', async () => {
			const update: { resolve?: ( response: unknown ) => void } = {};

			fetchMock.postOnce(
				updateCTAEndpoint,
				new Promise( ( resolve ) => {
					update.resolve = resolve;
				} )
			);
			fetchMock.getOnce( ctasEndpoint, {
				body: [ draftSurveyCTA ],
				status: 200,
			} );

			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			expect( result.current.isSavingDraft ).toBe( false );

			let savePromise: Promise< void > | undefined;

			act( () => {
				savePromise = result.current.onSaveDraft?.();
			} );

			expect( result.current.isSavingDraft ).toBe( true );

			await act( async () => {
				update.resolve?.( { body: draftSurveyCTA, status: 200 } );
				await savePromise;
			} );

			expect( result.current.isSavingDraft ).toBe( false );
		} );
	} );

	describe( 'notice', () => {
		beforeEach( () => {
			provideCTA( draftSurveyCTA );

			fetchMock.post( updateCTAEndpoint, {
				body: draftSurveyCTA,
				status: 200,
			} );
			fetchMock.get( ctasEndpoint, {
				body: [ draftSurveyCTA ],
				status: 200,
			} );
		} );

		it( 'should show the first-save notice and dismiss the item on the first success', async () => {
			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			expect( result.current.draftSavedNoticeProps ).toBeUndefined();

			await act( async () => {
				await result.current.onSaveDraft?.();
			} );

			expect( result.current.draftSavedNoticeProps ).toMatchObject( {
				title: 'Your draft was saved',
				description:
					'You can continue the setup without publishing to your site and edit the question later from the “Add features” page.',
			} );
			// The first-save notice stays until it is closed.
			expect(
				result.current.draftSavedNoticeProps?.autoDismissAfter
			).toBeUndefined();
			expect( result.current.draftSavedNoticeProps?.id ).toBe( 1 );
			expect( fetchMock ).toHaveFetched( dismissItemEndpoint );
			expect(
				registry
					.select( CORE_USER )
					.isItemDismissed(
						RRM_SURVEY_DRAFT_SAVED_NOTICE_DISMISSED_KEY
					)
			).toBe( true );
		} );

		it( 'should show the confirmation, without the text, on a later success', async () => {
			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			await act( async () => {
				await result.current.onSaveDraft?.();
			} );
			await act( async () => {
				await result.current.onSaveDraft?.();
			} );

			expect( result.current.draftSavedNoticeProps ).toMatchObject( {
				title: 'Your draft was saved',
				// Each save shows a new notice, which hides after 5 seconds.
				id: 2,
				autoDismissAfter: DRAFT_SAVED_CONFIRMATION_TIMEOUT,
			} );
			expect(
				result.current.draftSavedNoticeProps?.description
			).toBeUndefined();
			expect( fetchMock ).toHaveFetchedTimes( 1, dismissItemEndpoint );
		} );

		it( 'should show the confirmation on a save made before the first-save notice is recorded as dismissed', async () => {
			const dismissItem: { resolve?: ( response: unknown ) => void } = {};

			fetchMock.post(
				dismissItemEndpoint,
				new Promise( ( resolve ) => {
					dismissItem.resolve = resolve;
				} ),
				{ overwriteRoutes: true }
			);

			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			let firstSave: Promise< void > | undefined;

			act( () => {
				firstSave = result.current.onSaveDraft?.();
			} );

			// The first save shows its notice, then waits for the dismissed item.
			await act( async () => {
				for (
					let tick = 0;
					tick < 50 && ! result.current.draftSavedNoticeProps;
					tick++
				) {
					await new Promise( ( resolve ) =>
						setTimeout( resolve, 0 )
					);
				}
			} );

			expect( result.current.draftSavedNoticeProps?.id ).toBe( 1 );
			expect(
				result.current.draftSavedNoticeProps?.description
			).toBeDefined();

			await act( async () => {
				await result.current.onSaveDraft?.();
			} );

			expect( result.current.draftSavedNoticeProps ).toMatchObject( {
				id: 2,
				autoDismissAfter: DRAFT_SAVED_CONFIRMATION_TIMEOUT,
			} );
			expect(
				result.current.draftSavedNoticeProps?.description
			).toBeUndefined();

			await act( async () => {
				dismissItem.resolve?.( {
					body: [ RRM_SURVEY_DRAFT_SAVED_NOTICE_DISMISSED_KEY ],
					status: 200,
				} );
				await firstSave;
			} );

			expect( fetchMock ).toHaveFetchedTimes( 1, dismissItemEndpoint );
		} );

		it( 'should hide the notice when dismissed', async () => {
			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			await act( async () => {
				await result.current.onSaveDraft?.();
			} );

			act( () => {
				result.current.draftSavedNoticeProps?.dismissButton?.onClick?.(
					{} as MouseEvent< HTMLButtonElement >
				);
			} );

			expect( result.current.draftSavedNoticeProps ).toBeUndefined();
		} );
	} );

	describe( 'errors', () => {
		beforeEach( () => {
			provideCTA( draftSurveyCTA );
		} );

		it( 'should keep the error and show no notice when saving fails, then clear the error when a later save succeeds', async () => {
			fetchMock.postOnce( updateCTAEndpoint, {
				body: serverError,
				status: 500,
			} );

			const { result } = renderUseSaveSurveyDraft( {
				config: changedConfig,
			} );

			await act( async () => {
				await result.current.onSaveDraft?.();
			} );

			expect( console ).toHaveErrored();
			expect( hasErrors() ).toBe( true );
			expect( result.current.draftSavedNoticeProps ).toBeUndefined();
			expect( fetchMock ).not.toHaveFetched( ctasEndpoint );

			fetchMock.postOnce( updateCTAEndpoint, {
				body: draftSurveyCTA,
				status: 200,
			} );
			fetchMock.getOnce( ctasEndpoint, {
				body: [ draftSurveyCTA ],
				status: 200,
			} );

			await act( async () => {
				await result.current.onSaveDraft?.();
			} );

			expect( hasErrors() ).toBe( false );
			expect( result.current.draftSavedNoticeProps ).toBeDefined();
		} );
	} );
} );
