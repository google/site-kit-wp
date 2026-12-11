/**
 * ExpressSetupStepActionsNotice component stories.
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
import type { ComponentProps } from 'react';

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Story } from '@/js/types/Story';
import ExpressSetupStepActionsNotice from './ExpressSetupStepActionsNotice';

type Props = ComponentProps< typeof ExpressSetupStepActionsNotice >;

function Template( args: Props ) {
	return <ExpressSetupStepActionsNotice { ...args } />;
}

export const WithDescription = Template.bind( {} ) as Story< Props >;
WithDescription.storyName = 'With Description';
WithDescription.args = {
	description: __(
		'You can continue the setup without publishing to your site and edit the question later from the “Add features” page.',
		'google-site-kit'
	),
};

export const WithoutDescription = Template.bind( {} ) as Story< Props >;
WithoutDescription.storyName = 'Without Description';

export default {
	title: 'Modules/ReaderRevenueManager/Setup/SetupMainExpress/ExpressSetupStepActionsNotice',
	component: ExpressSetupStepActionsNotice,
	args: {
		title: __( 'Your draft was saved', 'google-site-kit' ),
		dismissButton: {
			onClick: () => {},
		},
	},
};
