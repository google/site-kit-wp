/**
 * Reader Revenue Manager `SurveyInsufficientPermissionsNotice` component.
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
import type { FC, ReactNode } from 'react';

/**
 * WordPress dependencies
 */
import { createInterpolateElement, useCallback } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import Link from '@/js/components/Link';
import Notice from '@/js/components/Notice';
import { NOTICE_TYPES } from '@/js/components/Notice/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { useExpressSetupTrackEvent } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks';
import withIntersectionObserver from '@/js/util/withIntersectionObserver';
import useReturnToDashboardButton from './hooks/useReturnToDashboardButton';

const NoticeWithIntersectionObserver = withIntersectionObserver( Notice );

const EVENT_LABEL = 'insufficient-permissions';

const SurveyInsufficientPermissionsNotice: FC = () => {
	const ctaButton = useReturnToDashboardButton();
	const trackEvent = useExpressSetupTrackEvent();

	const helpLink = useSelect(
		( select: Select ): string | undefined =>
			select( CORE_SITE ).getErrorTroubleshootingLinkURL( {
				code: 'analytics-4_insufficient_permissions',
			} ),
		[]
	);

	const onClickHelpLink = useCallback( () => {
		trackEvent( 'click_get_help_link', EVENT_LABEL );
	}, [ trackEvent ] );

	const onInView = useCallback( () => {
		trackEvent( 'setup_error', EVENT_LABEL );
	}, [ trackEvent ] );

	return (
		<NoticeWithIntersectionObserver
			type={ NOTICE_TYPES.ERROR }
			title={ __(
				'We were unable to configure your Google Analytics account settings for your survey due to insufficient permissions',
				'google-site-kit'
			) }
			description={
				createInterpolateElement(
					__(
						'This step is required before you can set up your survey. To fix this, contact your administrator or <a>get help</a>',
						'google-site-kit'
					),
					{
						a: (
							<Link
								href={ helpLink }
								onClick={ onClickHelpLink }
								external
								hideExternalIndicator
							/>
						),
					}
				) as ReactNode
			}
			ctaButton={ ctaButton }
			onInView={ onInView }
		/>
	);
};

export default SurveyInsufficientPermissionsNotice;
