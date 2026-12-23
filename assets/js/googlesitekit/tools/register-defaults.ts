/**
 * Core Site Kit tools.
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
 * Internal dependencies
 */
import { inviteEmailReportsSubscriberTool } from './core/invite-email-reports-subscriber';
import { openDashboardSharingSettingsTool } from './core/open-dashboard-sharing-settings';
import { openPDFReportPanelTool } from './core/open-pdf-report-panel';
import { saveEmailReportingSettingsTool } from './core/save-email-reporting-settings';
import { searchURLsTool } from './core/search-urls';
import { selectKeyMetricsTool } from './core/select-key-metrics';
import { setDateRangeTool } from './core/set-date-range';
import { startFeatureSetupTool } from './core/start-feature-setup';
import { viewURLDetailsTool } from './core/view-url-details';
import { type ToolsAPI } from './types';

/**
 * Registers the core Site Kit tools.
 *
 * @since n.e.x.t
 *
 * @param {ToolsAPI} tools Tools registry.
 * @return {void}
 */
export function registerDefaults( tools: ToolsAPI ): void {
	tools.registerTool( 'set_date_range', setDateRangeTool );
	tools.registerTool( 'view_url_details', viewURLDetailsTool );
	tools.registerTool( 'search_urls', searchURLsTool );
	tools.registerTool(
		'open_dashboard_sharing_settings',
		openDashboardSharingSettingsTool
	);
	tools.registerTool( 'open_pdf_report_panel', openPDFReportPanelTool );
	tools.registerTool(
		'save_email_reporting_settings',
		saveEmailReportingSettingsTool
	);
	tools.registerTool(
		'invite_email_reports_subscriber',
		inviteEmailReportsSubscriberTool
	);
	tools.registerTool( 'select_key_metrics', selectKeyMetricsTool );
	tools.registerTool( 'start_feature_setup', startFeatureSetupTool );
}
