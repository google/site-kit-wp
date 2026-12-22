/**
 * TopPagesGoalDriver component tests.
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
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { decodeServiceURL } from '@tests/js/mock-accountChooserURL-utils';
import {
	createTestRegistry,
	provideUserInfo,
	render,
} from '@tests/js/test-utils';
import TopPagesGoalDriver from './TopPagesGoalDriver';

describe( 'TopPagesGoalDriver', () => {
	it( 'should link "Sample page" to an Analytics report that ends on the day before the reference date', () => {
		const registry = createTestRegistry();

		provideUserInfo( registry );
		registry.dispatch( CORE_USER ).setReferenceDate( '2020-09-08' );
		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetSettings( {
			accountID: '12345',
			propertyID: '34567',
		} );

		const { getByRole } = render(
			<TopPagesGoalDriver
				goalType="ecommerce"
				title="Top pages driving sales"
				rows={ [
					{
						label: 'Sample page',
						value: '10',
						pagePath: '/sample-page/',
					},
				] }
				loading={ false }
			/>,
			{ registry }
		);

		const href = getByRole( 'link', { name: /Sample page/ } ).getAttribute(
			'href'
		);

		expect( decodeServiceURL( href as string ) ).toContain(
			'_u.date00=20200811&_u.date01=20200907'
		);
	} );
} );
