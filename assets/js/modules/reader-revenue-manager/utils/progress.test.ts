/**
 * Express setup progress utilities tests.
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
import {
	EXPRESS_SETUP_CTAS,
	EXPRESS_SETUP_STEPS,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { getProgressUpdate } from './progress';

describe( 'getProgressUpdate', () => {
	const ctaType = EXPRESS_SETUP_CTAS.SURVEY;
	const now = Math.floor( Date.now() / 1000 ); // eslint-disable-line sitekit/no-direct-date
	const ctaID = 'a1b2c3';
	const stepSlug = EXPRESS_SETUP_STEPS.TERMS_OF_SERVICE;

	describe( 'when a step begins', () => {
		it( 'should set the :new entry without a ctaID', () => {
			expect( getProgressUpdate( { ctaType, stepSlug, now } ) ).toEqual( {
				lastActionedExpressSetups: { 'survey:new': now },
			} );
		} );

		it( 'should set the ctaID entry with a ctaID', () => {
			expect(
				getProgressUpdate( {
					ctaType,
					stepSlug,
					ctaID,
					previousCTAID: ctaID,
					now,
				} )
			).toEqual( {
				lastActionedExpressSetups: { 'survey:a1b2c3': now },
			} );
		} );
	} );

	it( 'should swap the :new entry for the ctaID entry when the ctaID is added', () => {
		expect(
			getProgressUpdate( { ctaType, stepSlug, ctaID, now } )
		).toEqual( {
			lastActionedExpressSetups: {
				'survey:new': null,
				'survey:a1b2c3': now,
			},
		} );
	} );

	it( 'should swap the ctaID entry for the :new entry when the ctaID is removed', () => {
		expect(
			getProgressUpdate( {
				ctaType,
				stepSlug,
				previousCTAID: ctaID,
				now,
			} )
		).toEqual( {
			lastActionedExpressSetups: {
				'survey:a1b2c3': null,
				'survey:new': now,
			},
		} );
	} );

	describe( 'on the setup complete step', () => {
		const completeSlug = EXPRESS_SETUP_STEPS.SETUP_COMPLETE;

		it( 'should remove both entries and record the completion with a ctaID', () => {
			expect(
				getProgressUpdate( {
					ctaType,
					stepSlug: completeSlug,
					ctaID,
					previousCTAID: ctaID,
					now,
				} )
			).toEqual( {
				lastActionedExpressSetups: {
					'survey:new': null,
					'survey:a1b2c3': null,
				},
				completedExpressSetups: { 'survey:a1b2c3': now },
			} );
		} );

		it( 'should only remove the :new entry without a ctaID', () => {
			expect(
				getProgressUpdate( { ctaType, stepSlug: completeSlug, now } )
			).toEqual( { lastActionedExpressSetups: { 'survey:new': null } } );
		} );
	} );

	describe( 'on the existing CTA step', () => {
		const existingSlug = EXPRESS_SETUP_STEPS.EXISTING_CTA;

		it( 'should remove the :new entry without a ctaID', () => {
			expect(
				getProgressUpdate( { ctaType, stepSlug: existingSlug, now } )
			).toEqual( { lastActionedExpressSetups: { 'survey:new': null } } );
		} );

		it( 'should remove the ctaID entry with a ctaID, without a completion', () => {
			expect(
				getProgressUpdate( {
					ctaType,
					stepSlug: existingSlug,
					ctaID,
					previousCTAID: ctaID,
					now,
				} )
			).toEqual( {
				lastActionedExpressSetups: { 'survey:a1b2c3': null },
			} );
		} );

		it( 'should remove both entries when the ctaID was removed', () => {
			expect(
				getProgressUpdate( {
					ctaType,
					stepSlug: existingSlug,
					previousCTAID: ctaID,
					now,
				} )
			).toEqual( {
				lastActionedExpressSetups: {
					'survey:new': null,
					'survey:a1b2c3': null,
				},
			} );
		} );
	} );
} );
