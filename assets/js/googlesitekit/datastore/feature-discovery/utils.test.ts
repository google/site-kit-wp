/**
 * `core/feature-discovery` data store: utils tests.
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
	FEATURE_CATEGORIES,
	FEATURE_EFFORTS,
	FEATURE_SETUP_TYPES,
} from './constants';
import type { Feature, FeatureSetup } from './types';
import {
	getFeatureDismissalKey,
	getFeatureIncompleteSetupReminderKey,
	getFeatureNewnessKey,
	getFeatureResumeSurveyTriggerID,
	getFeatureSetupModuleSlug,
	isFeatureIncompleteSetupReminderKey,
} from './utils';

function createFeature( setup: FeatureSetup ): Feature {
	return {
		slug: 'test-feature',
		title: 'Test feature',
		shortDescription: 'Test feature description.',
		effort: FEATURE_EFFORTS.LOW,
		goalCategories: [ FEATURE_CATEGORIES.AUDIENCE ],
		addedInVersion: '1.186.0',
		prerequisiteModules: [],
		badges: [],
		setup,
	};
}

describe( 'core/feature-discovery utils', () => {
	describe( 'getFeatureResumeSurveyTriggerID', () => {
		it( 'should return the resume survey trigger ID for the feature', () => {
			expect( getFeatureResumeSurveyTriggerID( 'test-feature' ) ).toBe(
				'setup:feature_resume_test-feature'
			);
		} );
	} );

	describe( 'isFeatureIncompleteSetupReminderKey', () => {
		it.each( [ 'test-feature', 'another_feature', 'feature-123' ] )(
			'should return true for the incomplete setup reminder key of feature "%s"',
			( slug ) => {
				expect(
					isFeatureIncompleteSetupReminderKey(
						getFeatureIncompleteSetupReminderKey( slug )
					)
				).toBe( true );
			}
		);

		it.each( [
			[ 'a feature dismissal key', getFeatureDismissalKey( 'test' ) ],
			[ 'a feature newness key', getFeatureNewnessKey( 'test' ) ],
			[ 'an unrelated key', 'some-other-key' ],
			[ 'an empty string', '' ],
			[
				'a key with the prefix not at the start',
				`prefix-${ getFeatureIncompleteSetupReminderKey( 'test' ) }`,
			],
		] )( 'should return false for %s', ( _, key ) => {
			expect( isFeatureIncompleteSetupReminderKey( key ) ).toBe( false );
		} );
	} );

	describe( 'getFeatureSetupModuleSlug', () => {
		it( 'should return the module slug for a setup-flow feature that sets one', () => {
			expect(
				getFeatureSetupModuleSlug(
					createFeature( {
						type: FEATURE_SETUP_TYPES.SETUP_FLOW,
						moduleSlug: 'ads',
					} )
				)
			).toBe( 'ads' );
		} );

		it( 'should return undefined for a setup-flow feature without a module slug', () => {
			expect(
				getFeatureSetupModuleSlug(
					createFeature( { type: FEATURE_SETUP_TYPES.SETUP_FLOW } )
				)
			).toBeUndefined();
		} );

		it( 'should return undefined for a feature of another setup type', () => {
			expect(
				getFeatureSetupModuleSlug(
					createFeature( {
						type: FEATURE_SETUP_TYPES.BACKGROUND_TOGGLE,
						moduleSlug: 'ads',
					} )
				)
			).toBeUndefined();
		} );

		it( 'should return undefined for null', () => {
			expect( getFeatureSetupModuleSlug( null ) ).toBeUndefined();
		} );
	} );
} );
