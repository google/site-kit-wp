/**
 * Reader Revenue Manager `SurveyAnalyticsRequiredNotice` component.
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
import type { FC } from 'react';

/**
 * WordPress dependencies
 */
import { useCallback, useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import Notice from '@/js/components/Notice';
import { NOTICE_TYPES } from '@/js/components/Notice/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import useActivateModuleCallback from '@/js/hooks/useActivateModuleCallback';
import useCompleteModuleActivationCallback from '@/js/hooks/useCompleteModuleActivationCallback';
import {
	ANALYTICS_SETUP_ERROR,
	MODULE_SLUG_ANALYTICS_4,
} from '@/js/modules/analytics-4/constants';
import { useExpressSetupTrackEvent } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks';
import withIntersectionObserver from '@/js/util/withIntersectionObserver';

const NoticeWithIntersectionObserver = withIntersectionObserver( Notice );

const EVENT_LABEL = 'analytics-not-connected';

const SurveyAnalyticsRequiredNotice: FC = () => {
	const [ inProgress, setInProgress ] = useState( false );

	const trackEvent = useExpressSetupTrackEvent();

	const isAnalyticsActive = useSelect(
		( select: Select ): boolean | undefined =>
			select( CORE_MODULES ).isModuleActive( MODULE_SLUG_ANALYTICS_4 ),
		[]
	);

	// `useActivateModuleCallback()` reports a failed activation by setting
	// this internal server error. When it is set, the button is enabled again
	// so the user can retry.
	const hasActivationError = useSelect(
		( select: Select ): boolean =>
			select( CORE_SITE ).getInternalServerError()?.id ===
			ANALYTICS_SETUP_ERROR,
		[]
	);

	const { clearInternalServerError } = useDispatch( CORE_SITE );

	useEffect( () => {
		if ( hasActivationError ) {
			setInProgress( false );
		}
	}, [ hasActivationError ] );

	const activateAnalytics = useActivateModuleCallback(
		MODULE_SLUG_ANALYTICS_4
	);

	const completeAnalyticsActivation = useCompleteModuleActivationCallback(
		MODULE_SLUG_ANALYTICS_4
	);

	// When Analytics is already active but not connected, skip activation
	// and go directly to its setup.
	const connectAnalytics = isAnalyticsActive
		? completeAnalyticsActivation
		: activateAnalytics;

	const onClickConnect = useCallback( async () => {
		if ( ! connectAnalytics ) {
			return;
		}

		// Clears an earlier failure, so a failed retry resets the button too.
		clearInternalServerError();
		setInProgress( true );

		await trackEvent( 'click_connect_analytics', EVENT_LABEL );

		connectAnalytics();
	}, [ clearInternalServerError, connectAnalytics, trackEvent ] );

	const onInView = useCallback( () => {
		trackEvent( 'setup_error', EVENT_LABEL );
	}, [ trackEvent ] );

	return (
		<NoticeWithIntersectionObserver
			type={ NOTICE_TYPES.ERROR }
			title={ __(
				'Google Analytics is required to set up a survey',
				'google-site-kit'
			) }
			description={ __(
				'Survey responses are recorded in Google Analytics. Connect Google Analytics to continue.',
				'google-site-kit'
			) }
			ctaButton={ {
				label: __( 'Connect Analytics', 'google-site-kit' ),
				onClick: onClickConnect,
				inProgress,
				// Both callbacks are `null` when the user can't manage options,
				// so the button would do nothing.
				disabled: inProgress || ! connectAnalytics,
			} }
			onInView={ onInView }
		/>
	);
};

export default SurveyAnalyticsRequiredNotice;
