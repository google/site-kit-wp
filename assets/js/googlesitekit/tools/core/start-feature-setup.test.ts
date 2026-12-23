/**
 * Start feature setup tool tests.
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
import { type Select } from 'googlesitekit-data';
import { type Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { getFeatureSetupCommandLabels } from './start-feature-setup';

describe( 'getFeatureSetupCommandLabels', () => {
	function createSelect( inProgress: string[] = [] ) {
		return ( () => ( {
			isFeatureInProgress: ( slug: string ) =>
				inProgress.includes( slug ),
		} ) ) as unknown as Select;
	}

	function createFeature(
		slug: string,
		setup: Partial< Feature[ 'setup' ] >,
		names: { name?: string; title?: string } = {}
	) {
		return { slug, setup, ...names } as unknown as Feature;
	}

	it( 'should use each feature CTA label when unique', () => {
		const features = [
			createFeature( 'siwg', { ctaLabel: 'Set up Sign in with Google' } ),
		];

		expect(
			getFeatureSetupCommandLabels( features, createSelect() )
		).toEqual( { siwg: 'Set up Sign in with Google' } );
	} );

	it( 'should add the feature name to duplicate labels and fall back to the title', () => {
		const features = [
			createFeature(
				'a',
				{ ctaLabel: 'Try it now' },
				{ name: 'Dashboard sharing' }
			),
			createFeature(
				'b',
				{ ctaLabel: 'Try it now' },
				{ title: 'PDF export' }
			),
		];

		expect(
			getFeatureSetupCommandLabels( features, createSelect() )
		).toEqual( {
			a: 'Try it now: Dashboard sharing',
			b: 'Try it now: PDF export',
		} );
	} );

	it( 'should use the resume label for an in-progress feature', () => {
		const features = [
			createFeature( 'rrm', {
				ctaLabel: 'Set up Reader Revenue Manager',
				resumeCTALabel: 'Finish sign-up form',
			} ),
		];

		expect(
			getFeatureSetupCommandLabels( features, createSelect( [ 'rrm' ] ) )
		).toEqual( { rrm: 'Finish sign-up form' } );
	} );
} );
