/**
 * DashboardMainEffectComponent component.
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
 * Internal dependencies
 */
import useFeatureDiscoveryNotOpenedSurveyTrigger from '@/js/components/feature-discovery/useFeatureDiscoveryNotOpenedSurveyTrigger';
import useOpenDashboardSharingDialogEffect from '@/js/hooks/useOpenDashboardSharingDialogEffect';
import useOpenEmailReportingSelectionPanelEffect from '@/js/hooks/useOpenEmailReportingSelectionPanelEffect';
import useExpressSetupDashboardSurveyTriggers from '@/js/modules/reader-revenue-manager/hooks/useExpressSetupDashboardSurveyTriggers';

const DashboardMainEffectComponent: FC = () => {
	useOpenEmailReportingSelectionPanelEffect();
	useOpenDashboardSharingDialogEffect();
	useExpressSetupDashboardSurveyTriggers();
	useFeatureDiscoveryNotOpenedSurveyTrigger();

	return null;
};

export default DashboardMainEffectComponent;
