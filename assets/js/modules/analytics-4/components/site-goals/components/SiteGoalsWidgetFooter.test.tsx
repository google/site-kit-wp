/**
 * Site Goals widget footer tests.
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
import { GOAL_TYPES } from '@/js/modules/analytics-4/components/site-goals/goal-drivers/constants';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import * as tracking from '@/js/util/tracking';
import { mockResizeObserver } from '@tests/js/mock-browser-utils';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import {
	act,
	createTestRegistry,
	fireEvent,
	provideUserCapabilities,
	render,
} from '@tests/js/test-utils';
import SiteGoalsWidgetFooter from './SiteGoalsWidgetFooter';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'SiteGoalsWidgetFooter', () => {
	const { getObservedElements, simulateResize } = mockResizeObserver();
	const originalWindowWidth = global.innerWidth;

	afterEach( () => {
		global.innerWidth = originalWindowWidth;
	} );

	it.each( [
		[ 'top-start', 'wraps below', 44 ],
		[ 'top-end', 'sits next to', 2 ],
	] )(
		'should open the "Help us improve" menu with the `%s` placement when the feedback prompt %s the AI disclosure line',
		async ( placement, _position, promptTop ) => {
			global.innerWidth = 768;

			const registry = createTestRegistry();
			registry.dispatch( CORE_USER ).setReferenceDate( '2026-11-25' );
			provideUserCapabilities( registry );
			registry.dispatch( MODULES_ANALYTICS_4 ).receiveConversionInsight(
				{
					interactionID: '01M4ZDVWTA3J4SBF8QX8NVXT93',
					scenario: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
					code: 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
					text: 'Leads are up 60% over the past 28 days.',
					actionableRecommendation: null,
				},
				{ goalType: GOAL_TYPES.LEAD, tabID: '', endDate: '2026-11-24' }
			);

			fetchMock.post( feedbackEndpoint, {
				status: 200,
				body: { success: true },
			} );

			const { container, getByRole, waitForRegistry } = render(
				<SiteGoalsWidgetFooter
					goalType={ GOAL_TYPES.LEAD }
					tabID=""
					isInsightEnabled
				/>,
				{ registry }
			);

			const footer = container.querySelector(
				'.googlesitekit-site-goals-widget__footer'
			) as Element;

			jest.spyOn(
				container.querySelector(
					'.googlesitekit-ai-disclosure'
				) as Element,
				'getBoundingClientRect'
			).mockReturnValue( { top: 0, bottom: 36 } as DOMRect );
			jest.spyOn(
				container.querySelector(
					'.googlesitekit-feedback-prompt'
				) as Element,
				'getBoundingClientRect'
			).mockReturnValue( { top: promptTop } as DOMRect );

			act( () => {
				simulateResize( footer );
			} );

			fireEvent.click(
				getByRole( 'button', { name: 'No, this was not helpful' } )
			);

			expect(
				getByRole( 'menu' ).closest( '.googlesitekit-feedback-menu' )
			).toHaveClass( `googlesitekit-feedback-menu--${ placement }` );

			await waitForRegistry();
		}
	);

	it( 'should open the "Help us improve" menu with the `top-end` placement when there is no insight, so the feedback prompt is the only item in the footer, even while the prompt has no height', async () => {
		global.innerWidth = 768;

		const registry = createTestRegistry();
		registry.dispatch( CORE_USER ).setReferenceDate( '2026-11-25' );
		provideUserCapabilities( registry );
		registry
			.dispatch( MODULES_ANALYTICS_4 )
			.receiveConversionInsight( null, {
				goalType: GOAL_TYPES.LEAD,
				tabID: '',
				endDate: '2026-11-24',
			} );

		fetchMock.post( feedbackEndpoint, {
			status: 200,
			body: { success: true },
		} );

		const { container, getByRole, waitForRegistry } = render(
			<SiteGoalsWidgetFooter
				goalType={ GOAL_TYPES.LEAD }
				tabID=""
				isInsightEnabled
			/>,
			{ registry }
		);

		const footer = container.querySelector(
			'.googlesitekit-site-goals-widget__footer'
		) as Element;

		jest.spyOn(
			container.querySelector(
				'.googlesitekit-feedback-prompt'
			) as Element,
			'getBoundingClientRect'
		).mockReturnValue( { top: 0, bottom: 0 } as DOMRect );

		act( () => {
			simulateResize( footer );
		} );

		fireEvent.click(
			getByRole( 'button', { name: 'No, this was not helpful' } )
		);

		expect(
			getByRole( 'menu' ).closest( '.googlesitekit-feedback-menu' )
		).toHaveClass( 'googlesitekit-feedback-menu--top-end' );

		await waitForRegistry();
	} );

	it( 'should not watch for size changes without the `siteGoalsInsights` feature flag, as there is no footer element to watch', () => {
		const registry = createTestRegistry();
		provideUserCapabilities( registry );

		render(
			<SiteGoalsWidgetFooter
				goalType={ GOAL_TYPES.LEAD }
				tabID=""
				isInsightEnabled={ false }
			/>,
			{ registry }
		);

		expect( getObservedElements() ).toEqual( [] );
	} );
} );
