/**
 * Tab component tests.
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
 * External dependencies
 */
import TabBar from '@material/react-tab-bar';
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { fireEvent, render } from '@tests/js/test-utils';
import Tab from './Tab';

const TestTabBar: FC = () => {
	const [ activeIndex, setActiveIndex ] = useState( 0 );

	return (
		<TabBar
			activeIndex={ activeIndex }
			handleActiveIndexUpdate={ setActiveIndex }
		>
			<Tab>
				<span className="mdc-tab__text-label">First</span>
			</Tab>
			<Tab>
				<span className="mdc-tab__text-label">Second</span>
			</Tab>
		</TabBar>
	);
};

describe( 'Tab', () => {
	it( 'should not focus the active tab when the tab bar mounts', () => {
		const { getAllByRole } = render( <TestTabBar /> );

		const [ firstTab ] = getAllByRole( 'tab' );

		expect( firstTab ).toHaveAttribute( 'aria-selected', 'true' );
		expect( firstTab ).not.toHaveFocus();
	} );

	it( 'should make a clicked tab the active tab', () => {
		const { getAllByRole } = render( <TestTabBar /> );

		const [ firstTab, secondTab ] = getAllByRole( 'tab' );

		fireEvent.click( secondTab );

		expect( secondTab ).toHaveAttribute( 'aria-selected', 'true' );
		expect( firstTab ).toHaveAttribute( 'aria-selected', 'false' );
	} );

	it( 'should focus the active tab on mount when `focusOnActivate` is passed', () => {
		const { getAllByRole } = render(
			<TabBar activeIndex={ 0 }>
				<Tab focusOnActivate>
					<span className="mdc-tab__text-label">First</span>
				</Tab>
				<Tab focusOnActivate>
					<span className="mdc-tab__text-label">Second</span>
				</Tab>
			</TabBar>
		);

		const [ firstTab ] = getAllByRole( 'tab' );

		expect( firstTab ).toHaveFocus();
	} );
} );
