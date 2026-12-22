/**
 * ActionLink Component Stories.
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
import { ComponentProps } from 'react';

/**
 * Internal dependencies
 */
import ActionLink, {
	ActionLinkButtonProps,
} from '@/js/googlesitekit/components-gm2/ActionLink';
import { Story } from '@/js/types/Story';
import ExternalIcon from '@/svg/icons/external.svg';
import PlusIcon from '@/svg/icons/plus.svg';

type Props = ComponentProps< typeof ActionLink >;

function Template( args: Props ) {
	return <ActionLink { ...args } />;
}

const plusIcon = <PlusIcon width={ 18 } height={ 18 } />;

export const Default = Template.bind( {} ) as Story< Props >;
Default.storyName = 'Default';
Default.args = {
	children: 'Action link',
};

export const Link = Template.bind( {} ) as Story< Props >;
Link.storyName = 'Link';
Link.args = {
	children: 'Action link',
	href: '#',
};

export const External = Template.bind( {} ) as Story< Props >;
External.storyName = 'External';
External.args = {
	children: 'External link',
	href: 'https://example.com',
	target: '_blank',
	iconPosition: 'end',
	icon: <ExternalIcon width={ 18 } height={ 18 } />,
};

export const WithIcon = Template.bind( {} ) as Story< Props >;
WithIcon.storyName = 'With Icon';
WithIcon.args = {
	children: 'Action link',
	icon: plusIcon,
};

export const WithTrailingIcon = Template.bind( {} ) as Story< Props >;
WithTrailingIcon.storyName = 'With Trailing Icon';
WithTrailingIcon.args = {
	children: 'Action link',
	icon: plusIcon,
	iconPosition: 'end',
};

export const Destructive = Template.bind( {} ) as Story< Props >;
Destructive.storyName = 'Destructive';
Destructive.args = {
	children: 'Remove',
	variant: 'destructive',
};

export const Medium = Template.bind( {} ) as Story< Props >;
Medium.storyName = 'Medium';
Medium.args = {
	children: 'Action link',
	size: 'medium',
};

export const Small = Template.bind( {} ) as Story< Props >;
Small.storyName = 'Small';
Small.args = {
	children: 'Action link',
	size: 'small',
};

export const Disabled = Template.bind( {} ) as Story< Props >;
Disabled.storyName = 'Disabled';
Disabled.args = {
	children: 'Action link',
	disabled: true,
};

export const Saving = Template.bind( {} ) as Story< Props >;
Saving.storyName = 'Saving';
Saving.args = {
	children: 'Action link',
	isSaving: true,
};

// The grid uses buttons, as only a button can be disabled.
const VRT_ROWS: [ string, Partial< ActionLinkButtonProps > ][] = [
	[ 'Default', {} ],
	[ 'With icon', { icon: plusIcon } ],
	[ 'With trailing icon', { icon: plusIcon, iconPosition: 'end' } ],
	[ 'Destructive', { variant: 'destructive' } ],
	[ 'Destructive with icon', { variant: 'destructive', icon: plusIcon } ],
	[
		'Destructive with trailing icon',
		{
			variant: 'destructive',
			icon: plusIcon,
			iconPosition: 'end',
		},
	],
	[ 'Medium', { size: 'medium' } ],
	[ 'Small', { size: 'small' } ],
	[ 'Saving', { isSaving: true } ],
	[
		'Saving with leading spinner',
		{ isSaving: true, spinnerPosition: 'start' },
	],
	[
		'Saving with icon',
		{ isSaving: true, icon: plusIcon, iconPosition: 'end' },
	],
];

const VRT_STATES: [ string, Partial< ActionLinkButtonProps > ][] = [
	[ 'Enabled', {} ],
	[ 'Hovered', { className: 'googlesitekit-vrt-action-link-hover' } ],
	[ 'Focused', { className: 'googlesitekit-vrt-action-link-focus' } ],
	[ 'Pressed', { className: 'googlesitekit-vrt-action-link-active' } ],
	[ 'Disabled', { disabled: true } ],
];

export function VRTStory() {
	return (
		<table>
			<tbody>
				{ VRT_ROWS.map( ( [ rowLabel, rowProps ] ) => (
					<tr key={ rowLabel }>
						{ VRT_STATES.map( ( [ stateLabel, stateProps ] ) => (
							<td key={ stateLabel } style={ { padding: 8 } }>
								<ActionLink { ...rowProps } { ...stateProps }>
									{ stateLabel }
								</ActionLink>
							</td>
						) ) }
					</tr>
				) ) }
			</tbody>
		</table>
	);
}
VRTStory.storyName = 'All Action Links VRT';
VRTStory.scenario = {};
VRTStory.parameters = {
	pseudo: {
		hover: [ '.googlesitekit-vrt-action-link-hover' ],
		focus: [ '.googlesitekit-vrt-action-link-focus' ],
		active: [ '.googlesitekit-vrt-action-link-active' ],
	},
};

export default {
	title: 'Components/ActionLink',
	component: ActionLink,
};
