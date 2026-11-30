/**
 * Reader Revenue Manager survey CTA `useSaveSurveyQuestions` hook tests.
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
 * Internal dependencies
 */
import { Registry } from '@/js/googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { SURVEY_FORM } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import { publications } from '@/js/modules/reader-revenue-manager/datastore/__fixtures__';
import {
	EXPRESS_SETUP_CTA_FORMS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA_STATES,
	CTA_TYPES,
	type IdentifiedSurveyQuestion,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { mockLocation } from '@tests/js/mock-browser-utils';
import {
	actHook as act,
	createTestRegistry,
	renderHook,
} from '@tests/js/test-utils';
import useSaveSurveyQuestions from './useSaveSurveyQuestions';

const createCTAEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/create-cta'
);
const updateCTAEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/cta(?:\\?|$)'
);
const publicationEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/publication(?:\\?|$)'
);
const ctasEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/ctas'
);
const settingsEndpoint = new RegExp(
	'^/google-site-kit/v1/modules/reader-revenue-manager/data/settings'
);

const surveyCTA = {
	name: 'organizations/ABCD1234/publications/ABCDEFGH/ctas/1',
	type: CTA_TYPES.SURVEY,
	state: CTA_STATES.DRAFT,
	displayName: 'Survey',
};

const selectedQuestions: IdentifiedSurveyQuestion[] = [
	{
		id: 'custom-question-1',
		question: {
			customQuestion: {
				displayText: 'How did you find us?',
				answerChoices: [
					{ displayText: 'Search' },
					{ displayText: 'Social media' },
				],
				categoryLabel: 'Interests',
			},
		},
	},
	{
		id: 'preset-1',
		question: {
			presetQuestion: { questionId: 1, answerIds: [ 3, 1 ] },
		},
	},
];

const features = [ 'rrmExpressSetup', 'rrmSurveyCTA' ];

describe( 'useSaveSurveyQuestions', () => {
	mockLocation();

	let registry: Registry;

	beforeEach( () => {
		registry = createTestRegistry() as Registry;

		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.receiveGetSettings( {
				publicationID: 'ABCDEFGH',
				organizationID: 'ABCD1234',
			} );
		registry
			.dispatch( MODULES_READER_REVENUE_MANAGER )
			.finishResolution( 'getSettings', [] );

		registry
			.dispatch( CORE_FORMS )
			.setValues( EXPRESS_SETUP_CTA_FORMS.SURVEY, {
				[ SURVEY_FORM.SELECTED_QUESTIONS ]: selectedQuestions,
			} );
	} );

	function mockRefreshRequests() {
		fetchMock.getOnce( publicationEndpoint, {
			body: publications[ 0 ],
			status: 200,
		} );
		fetchMock.getOnce( ctasEndpoint, {
			body: [ surveyCTA ],
			status: 200,
		} );
		fetchMock.postOnce( settingsEndpoint, ( _url, opts ) => ( {
			body: JSON.parse( opts.body as string ).data,
			status: 200,
		} ) );
	}

	function getRequestData( endpoint: RegExp ) {
		const [ , options ] = fetchMock.lastCall( endpoint ) as [
			string,
			{ body: string }
		];

		return JSON.parse( options.body ).data;
	}

	it( 'should create a draft survey CTA with the questions in order, the default survey text and no display name when there is no ctaID', async () => {
		global.location.href = 'http://example.com/?cta=survey';

		fetchMock.postOnce( createCTAEndpoint, {
			body: surveyCTA,
			status: 200,
		} );
		mockRefreshRequests();

		const { result } = renderHook( () => useSaveSurveyQuestions(), {
			registry,
			features,
		} );

		let saveResult;

		await act( async () => {
			saveResult = await result.current();
		} );

		expect( saveResult ).toEqual( {
			response: surveyCTA,
			error: undefined,
		} );
		expect( fetchMock ).toHaveFetchedTimes( 1, createCTAEndpoint );
		expect( fetchMock ).not.toHaveFetched( updateCTAEndpoint );

		const { data } = getRequestData( createCTAEndpoint );

		expect( data ).toEqual( {
			type: CTA_TYPES.SURVEY,
			state: CTA_STATES.DRAFT,
			config: {
				questions: [
					selectedQuestions[ 0 ].question,
					selectedQuestions[ 1 ].question,
				],
				customMessage:
					'Help us learn more about you by answering a few questions',
			},
		} );
		expect( data ).not.toHaveProperty( 'displayName' );
		expect( global.location.href ).toContain( 'ctaID=1' );
	} );

	it( 'should update the CTA with only its type and configuration when there is a ctaID', async () => {
		global.location.href = 'http://example.com/?cta=survey&ctaID=1';

		registry
			.dispatch( CORE_FORMS )
			.setValues( EXPRESS_SETUP_CTA_FORMS.SURVEY, {
				[ SURVEY_FORM.SURVEY_TEXT ]: '  Tell us about yourself  ',
				[ SURVEY_FORM.DISPLAY_NAME ]: 'My survey',
			} );

		fetchMock.postOnce( updateCTAEndpoint, {
			body: surveyCTA,
			status: 200,
		} );
		mockRefreshRequests();

		const { result } = renderHook( () => useSaveSurveyQuestions(), {
			registry,
			features,
		} );

		await act( async () => {
			await result.current();
		} );

		expect( fetchMock ).toHaveFetchedTimes( 1, updateCTAEndpoint );
		expect( fetchMock ).not.toHaveFetched( createCTAEndpoint );

		const { ctaID, data } = getRequestData( updateCTAEndpoint );

		expect( ctaID ).toBe( '1' );
		expect( data ).toEqual( {
			type: CTA_TYPES.SURVEY,
			config: {
				questions: [
					selectedQuestions[ 0 ].question,
					selectedQuestions[ 1 ].question,
				],
				customMessage: 'Tell us about yourself',
			},
		} );
	} );

	it( 'should resolve to the error when the request fails', async () => {
		global.location.href = 'http://example.com/?cta=survey';

		const error = {
			code: 'internal_server_error',
			message: 'CTA creation failed',
			data: { status: 500 },
		};

		fetchMock.postOnce( createCTAEndpoint, { body: error, status: 500 } );

		const { result } = renderHook( () => useSaveSurveyQuestions(), {
			registry,
			features,
		} );

		let saveResult: { error?: unknown } = {};

		await act( async () => {
			saveResult = await result.current();
		} );

		expect( saveResult.error ).toMatchObject( error );
		expect( fetchMock ).toHaveFetchedTimes( 1 );
		expect( global.location.href ).not.toContain( 'ctaID' );
		expect( console ).toHaveErrored();
	} );
} );
