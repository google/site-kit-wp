/**
 * Reader Revenue Manager `SurveySetupFallback` component.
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
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import ExpressSetupFallback from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupFallback';
import type { SurveyAnalyticsGateState } from './hooks/useSurveyAnalyticsGate';
import type { SurveyCustomDimensionsState } from './hooks/useSurveyCustomDimensions';
import SurveyAnalyticsRequiredNotice from './SurveyAnalyticsRequiredNotice';
import SurveyCustomDimensionsError from './SurveyCustomDimensionsError';
import SurveyInsufficientPermissionsNotice from './SurveyInsufficientPermissionsNotice';

interface SurveySetupFallbackProps {
	gate: SurveyAnalyticsGateState;
	customDimensionsState: SurveyCustomDimensionsState;
	showErrors: boolean;
}

const SurveySetupFallback: FC< SurveySetupFallbackProps > = ( {
	gate,
	customDimensionsState,
	showErrors,
} ) => {
	const errorTitle = __(
		'We couldn’t set up your survey',
		'google-site-kit'
	);

	if ( gate.status === 'analytics-not-connected' ) {
		return (
			<ExpressSetupFallback
				showErrors={ false }
				errorTitle={ errorTitle }
			>
				<SurveyAnalyticsRequiredNotice />
			</ExpressSetupFallback>
		);
	}

	if ( gate.status === 'no-property-access' ) {
		return (
			<ExpressSetupFallback
				showErrors={ false }
				errorTitle={ errorTitle }
			>
				<SurveyInsufficientPermissionsNotice />
			</ExpressSetupFallback>
		);
	}

	if ( gate.status === 'failed' ) {
		return (
			<ExpressSetupFallback
				showErrors={ false }
				errorTitle={ errorTitle }
			>
				<SurveyCustomDimensionsError error={ gate.error } />
			</ExpressSetupFallback>
		);
	}

	if ( customDimensionsState.status === 'failed' ) {
		return (
			<ExpressSetupFallback
				showErrors={ false }
				errorTitle={ errorTitle }
			>
				<SurveyCustomDimensionsError
					error={ customDimensionsState.error }
				/>
			</ExpressSetupFallback>
		);
	}

	return (
		<ExpressSetupFallback
			showErrors={ showErrors }
			errorTitle={ errorTitle }
		/>
	);
};

export default SurveySetupFallback;
