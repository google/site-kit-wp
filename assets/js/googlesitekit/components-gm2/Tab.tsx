/**
 * Tab component.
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
import MaterialTab, { TabProps as MaterialTabProps } from '@material/react-tab';
import { FC, RefAttributes } from 'react';

/**
 * WordPress dependencies
 */
import { forwardRef } from '@wordpress/element';

// `MaterialTabProps` extends the HTML props, which type `ref` for the DOM
// element. The ref of this component is the Material `Tab` instance instead.
type TabProps = Omit< MaterialTabProps, 'ref' >;

// `TabBar` keeps a ref to each tab and calls its methods, such as
// `activate()`, `focus()` and `computeDimensions()`, so the ref must reach
// the Material `Tab` instance.
const Tab: FC< TabProps & RefAttributes< MaterialTab > > = forwardRef<
	MaterialTab,
	TabProps
>( ( props, ref ) => (
	// Material focuses a tab when it is activated, and `TabBar` activates its
	// active tab on mount. Turn this off by default so a tab doesn't take
	// keyboard focus when it first shows. Callers can still turn it on.
	<MaterialTab
		focusOnActivate={ false }
		{ ...props }
		// @ts-expect-error The Material `Tab` types `ref` as both the DOM element and the `Tab` instance, which no ref can satisfy. At runtime it is the `Tab` instance.
		ref={ ref }
	/>
) );

Tab.displayName = 'Tab';

export default Tab;
