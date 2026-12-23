/**
 * Open PDF report panel tool.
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
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { PDF_DOWNLOAD_PANEL_OPENED_KEY } from '@/js/components/pdf-export/constants';
import {
	VIEW_CONTEXT_FEATURE_DISCOVERY,
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
} from '@/js/googlesitekit/constants';
import { openUIPanel } from '@/js/googlesitekit/tools/open-ui-panel';
import { type ToolSettings } from '@/js/googlesitekit/tools/types';

export const openPDFReportPanelTool: ToolSettings< Record< string, never > > = {
	description:
		'Opens the panel for downloading a PDF report of the dashboard.',
	viewContexts: [
		VIEW_CONTEXT_MAIN_DASHBOARD,
		VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
		VIEW_CONTEXT_FEATURE_DISCOVERY,
	],
	execute( input, { registry } ) {
		return openUIPanel( registry, PDF_DOWNLOAD_PANEL_OPENED_KEY );
	},
	commands: [
		{
			id: 'open',
			label: __( 'Download PDF report', 'google-site-kit' ),
			keywords: [ __( 'export', 'google-site-kit' ) ],
			input: {},
		},
	],
};
