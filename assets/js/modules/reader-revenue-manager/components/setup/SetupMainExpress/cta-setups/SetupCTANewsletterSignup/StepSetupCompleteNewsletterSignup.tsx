/**
 * Reader Revenue Manager newsletter signup setup completion details.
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
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { Fragment, createInterpolateElement } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { SUPPORT_URL } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import CTAEditLink from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/CTAEditLink';
import ExpressSetupStepLink from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupStepLink';
import {
	useCTAID,
	useHasPreExistingCTAs,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks';
import ModuleSettingsLink from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ModuleSettingsLink';
import PublisherCenterLink from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/PublisherCenterLink';
import StepSetupCompleteDetail from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/StepSetupCompleteDetail';
import { CTA_TYPES } from '@/js/modules/reader-revenue-manager/datastore/cta-types';

const StepSetupCompleteNewsletterSignup: FC = () => {
	const [ ctaID ] = useCTAID();

	const hasPreExistingCTAs = useHasPreExistingCTAs();

	return (
		<Fragment>
			{ hasPreExistingCTAs && (
				<StepSetupCompleteDetail
					title={ __( 'Display order', 'google-site-kit' ) }
				>
					{ createInterpolateElement(
						__(
							'Because you already have other CTAs active, this new form will be displayed last. You can reorder your CTAs at any time in the <a>Publisher Center</a>',
							'google-site-kit'
						),
						{
							a: (
								<PublisherCenterLink eventName="click_change_display_order_link" />
							),
						}
					) }
				</StepSetupCompleteDetail>
			) }
			<StepSetupCompleteDetail
				title={ __( 'Placement', 'google-site-kit' ) }
			>
				{ createInterpolateElement(
					__(
						'To change where the form appears on your site, go to <a>Site Kit settings</a>.',
						'google-site-kit'
					),
					{
						a: (
							<ModuleSettingsLink eventName="click_change_placement_settings_link" />
						),
					}
				) }
			</StepSetupCompleteDetail>
			<StepSetupCompleteDetail
				title={ __( 'Content', 'google-site-kit' ) }
			>
				{ createInterpolateElement(
					__(
						'You can edit the content of the CTA any time in <a>Publisher Center</a>',
						'google-site-kit'
					),
					{
						a: (
							<CTAEditLink
								eventName="click_edit_content_link"
								ctaID={ ctaID }
								ctaType={ CTA_TYPES.NEWSLETTER_SIGNUP }
							/>
						),
					}
				) }
			</StepSetupCompleteDetail>
			<StepSetupCompleteDetail
				title={ __( "Don't see it on your site?", 'google-site-kit' ) }
			>
				{ createInterpolateElement(
					__(
						"If you're still having trouble, <a>contact support</a>",
						'google-site-kit'
					),
					{
						a: (
							<ExpressSetupStepLink
								href={ SUPPORT_URL }
								eventName="click_contact_support_link"
								external
								hideExternalIndicator
							/>
						),
					}
				) }
			</StepSetupCompleteDetail>
		</Fragment>
	);
};

export default StepSetupCompleteNewsletterSignup;
