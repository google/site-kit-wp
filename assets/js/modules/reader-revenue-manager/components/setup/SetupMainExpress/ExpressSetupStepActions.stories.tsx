/**
 * ExpressSetupStepActions Storybook stories.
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
import type { ComponentProps, ElementType } from 'react';

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Story } from '@/js/types/Story';
import ExpressSetupLayout from './ExpressSetupLayout';
import ExpressSetupStepActions from './ExpressSetupStepActions';

type Props = ComponentProps< typeof ExpressSetupStepActions >;

function Template( args: Props ) {
	return <ExpressSetupStepActions { ...args } />;
}

export const Default = Template.bind( {} ) as Story< Props >;
Default.storyName = 'Default';

export const DefaultWithBack = Template.bind( {} ) as Story< Props >;
DefaultWithBack.storyName = 'Default With Back';
DefaultWithBack.args = {
	onGoBack: () => {},
};

export const Disabled = Template.bind( {} ) as Story< Props >;
Disabled.storyName = 'Disabled';
Disabled.args = {
	canGoForward: false,
};

export const DisabledWithBack = Template.bind( {} ) as Story< Props >;
DisabledWithBack.storyName = 'Disabled With Back';
DisabledWithBack.args = {
	canGoForward: false,
	onGoBack: () => {},
};

export const Busy = Template.bind( {} ) as Story< Props >;
Busy.storyName = 'Busy';
Busy.args = {
	isGoingForward: true,
};

export const BusyWithBack = Template.bind( {} ) as Story< Props >;
BusyWithBack.storyName = 'Busy With Back';
BusyWithBack.args = {
	isGoingForward: true,
	onGoBack: () => {},
};

export const Sticky = Template.bind( {} ) as Story< Props >;
Sticky.storyName = 'Sticky';
Sticky.args = {
	isSticky: true,
	onGoBack: () => {},
};
Sticky.decorators = [
	// The panel runs across the padding of the express setup content area.
	( StoryComponent: ElementType ) => (
		<ExpressSetupLayout>
			<StoryComponent />
		</ExpressSetupLayout>
	),
];
Sticky.scenario = {};

export const WithSaveDraftAndNotice = Template.bind( {} ) as Story< Props >;
WithSaveDraftAndNotice.storyName = 'With Save Draft And Notice';
WithSaveDraftAndNotice.args = {
	isSticky: true,
	onGoBack: () => {},
	onSaveDraft: () => {},
	noticeProps: {
		title: __( 'Your draft was saved', 'google-site-kit' ),
		description: __(
			'You can continue the setup without publishing to your site and edit the question later from the “Add features” page.',
			'google-site-kit'
		),
		dismissButton: {
			onClick: () => {},
		},
	},
};
WithSaveDraftAndNotice.decorators = [
	// The panel runs across the padding of the express setup content area.
	( StoryComponent: ElementType ) => (
		<ExpressSetupLayout>
			<StoryComponent />
		</ExpressSetupLayout>
	),
];
WithSaveDraftAndNotice.scenario = {};

export const SavingDraft = Template.bind( {} ) as Story< Props >;
SavingDraft.storyName = 'Saving Draft';
SavingDraft.args = {
	isSavingDraft: true,
	onGoBack: () => {},
	onSaveDraft: () => {},
};
SavingDraft.decorators = [
	// The panel runs across the padding of the express setup content area.
	( StoryComponent: ElementType ) => (
		<ExpressSetupLayout>
			<StoryComponent />
		</ExpressSetupLayout>
	),
];
SavingDraft.scenario = {};

export default {
	title: 'Modules/ReaderRevenueManager/Setup/SetupMainExpress/ExpressSetupStepActions',
	component: ExpressSetupStepActions,
	args: {
		label: __( 'Next', 'google-site-kit' ),
	},
};
