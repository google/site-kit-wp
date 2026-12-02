/**
 * Reader Revenue Manager survey setup completion details.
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
import { type Select, useSelect } from 'googlesitekit-data';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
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
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import {
	CTA,
	CTA_TYPES,
	SurveyCTA,
} from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import { getCTAID } from '@/js/modules/reader-revenue-manager/utils/ctas';

const StepSetupCompleteSurvey: FC = () => {
	const [ ctaID ] = useCTAID();

	const hasPreExistingCTAs = useHasPreExistingCTAs();

	const reportURL = useSelect(
		( select: Select ) => {
			const ctas: CTA[] | undefined = select(
				MODULES_READER_REVENUE_MANAGER
			).getCTAs();

			const surveyCTA = ctas?.find(
				( cta ): cta is SurveyCTA =>
					cta.type === CTA_TYPES.SURVEY &&
					getCTAID( cta.name ) === ctaID
			);

			// eslint-disable-next-line sitekit/acronym-case -- `Url` is the identifier used by the API.
			return surveyCTA?.surveyConfig?.reportUrl;
		},
		[ ctaID ]
	);

	const responsesHelpURL = useSelect(
		( select: Select ) =>
			select( CORE_SITE ).getDocumentationLinkURL(
				'rrm-survey-responses'
			),
		[]
	);

	return (
		<Fragment>
			{ reportURL && (
				<StepSetupCompleteDetail
					title={ __( 'Responses', 'google-site-kit' ) }
				>
					{ createInterpolateElement(
						__(
							"You can view your survey responses in <a>Data Studio</a>. If you don't see responses, <help>get help</help>",
							'google-site-kit'
						),
						{
							a: (
								<ExpressSetupStepLink
									href={ reportURL }
									eventName="click_view_responses_link"
									external
								/>
							),
							help: (
								<ExpressSetupStepLink
									href={ responsesHelpURL }
									eventName="click_responses_help_link"
									external
									hideExternalIndicator
								/>
							),
						}
					) }
				</StepSetupCompleteDetail>
			) }
			{ hasPreExistingCTAs && (
				<StepSetupCompleteDetail
					title={ __( 'Display order', 'google-site-kit' ) }
				>
					{ createInterpolateElement(
						__(
							'Because you already have other CTAs active, this new survey will be displayed last. You can reorder your CTAs at any time in the <a>Publisher Center</a>',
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
						'To change where the survey appears on your site, go to <a>Site Kit settings</a>.',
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
				title={ __( 'Targeting', 'google-site-kit' ) }
			>
				{ createInterpolateElement(
					__(
						'Your survey is shown to all readers. To show it to specific visitors only, set targeting rules in <a>Publisher Center</a>',
						'google-site-kit'
					),
					{
						a: (
							<CTAEditLink
								eventName="click_set_targeting_rules_link"
								ctaID={ ctaID }
								ctaType={ CTA_TYPES.SURVEY }
							/>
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
								ctaType={ CTA_TYPES.SURVEY }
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

export default StepSetupCompleteSurvey;
