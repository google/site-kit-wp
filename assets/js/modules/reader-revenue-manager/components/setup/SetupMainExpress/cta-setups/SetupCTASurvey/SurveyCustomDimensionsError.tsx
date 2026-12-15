/**
 * Reader Revenue Manager `SurveyCustomDimensionsError` component.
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
import { useCallback } from '@wordpress/element';

/**
 * Internal dependencies
 */
import Notice from '@/js/components/Notice';
import { NOTICE_TYPES } from '@/js/components/Notice/constants';
import { useExpressSetupTrackEvent } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks';
import { getSetupErrorEventLabel } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/utils';
import { sanitizeHTML } from '@/js/util';
import {
	ErrorObject,
	getErrorNoticeMessage,
	isInsufficientPermissionsError,
} from '@/js/util/errors';
import withIntersectionObserver from '@/js/util/withIntersectionObserver';
import useReturnToDashboardButton from './hooks/useReturnToDashboardButton';
import SurveyInsufficientPermissionsNotice from './SurveyInsufficientPermissionsNotice';

const NoticeWithIntersectionObserver = withIntersectionObserver( Notice );

const sanitizeArgs = {
	ALLOWED_TAGS: [ 'a' ],
	ALLOWED_ATTR: [ 'href' ],
};

interface SurveyCustomDimensionsErrorProps {
	error: ErrorObject;
}

const SurveyCustomDimensionsError: FC< SurveyCustomDimensionsErrorProps > = ( {
	error,
} ) => {
	const ctaButton = useReturnToDashboardButton();
	const trackEvent = useExpressSetupTrackEvent();

	const onInView = useCallback( () => {
		trackEvent( 'setup_error', getSetupErrorEventLabel( error ) );
	}, [ trackEvent, error ] );

	// `SurveyInsufficientPermissionsNotice` sends its own `setup_error` event.
	if ( isInsufficientPermissionsError( error ) ) {
		return <SurveyInsufficientPermissionsNotice />;
	}

	const message = getErrorNoticeMessage( error.message, error, {
		skipRetryMessage: true,
	} );

	return (
		<NoticeWithIntersectionObserver
			type={ NOTICE_TYPES.ERROR }
			description={
				// The error message from the API can contain links, so it is
				// sanitized and rendered as HTML, as `ErrorNotice` does.
				<span
					dangerouslySetInnerHTML={ sanitizeHTML(
						message,
						sanitizeArgs
					) }
				/>
			}
			ctaButton={ ctaButton }
			onInView={ onInView }
		/>
	);
};

export default SurveyCustomDimensionsError;
