/**
 * DashboardPopularKeywordsWidget Stories component.
 *
 * Site Kit by Google, Copyright 2024 Google LLC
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
import { Provider as ViewContextProvider } from '@/js/components/Root/ViewContextContext';
import {
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
} from '@/js/googlesitekit/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { withWidgetComponentProps } from '@/js/googlesitekit/widgets/util';
import { MODULE_SLUG_SEARCH_CONSOLE } from '@/js/modules/search-console/constants';
import { MODULES_SEARCH_CONSOLE } from '@/js/modules/search-console/datastore/constants';
import {
	getSearchConsoleMockResponse,
	provideSearchConsoleMockReports,
} from '@/js/modules/search-console/util/data-mock';
import { replaceValuesInSearchConsoleReportWithZeroData } from '@/js/util/zero-reports';
import { provideModules } from '@tests/js/utils';
import WithRegistrySetup from '@tests/js/WithRegistrySetup';
import { getPopularKeywordsReportArgs } from './reportOptions';
import DashboardPopularKeywordsWidget from '.';

const WidgetWithComponentProps = withWidgetComponentProps(
	'searchConsolePopularKeywords'
)( DashboardPopularKeywordsWidget );

const reportOptions = [
	getPopularKeywordsReportArgs( {
		startDate: '2020-07-30',
		endDate: '2020-08-26',
	} ),
	{
		dimensions: 'date',
		startDate: '2020-07-02',
		endDate: '2020-08-26',
	},
];

function Template( { viewContext } ) {
	return (
		<ViewContextProvider
			value={ viewContext || VIEW_CONTEXT_MAIN_DASHBOARD }
		>
			<WidgetWithComponentProps />
		</ViewContextProvider>
	);
}

export const Default = Template.bind( {} );
Default.storyName = 'Default';
Default.scenario = {};
Default.args = {
	setupRegistry: ( registry ) => {
		provideSearchConsoleMockReports( registry, reportOptions );
	},
};

export const ViewOnly = Template.bind( {} );
ViewOnly.storyName = 'View-Only';
ViewOnly.args = {
	setupRegistry: ( registry ) => {
		provideSearchConsoleMockReports( registry, reportOptions );
	},
	viewContext: VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
};

export const Loading = Template.bind( {} );
Loading.storyName = 'Loading';
Loading.args = {
	setupRegistry: ( registry ) => {
		provideSearchConsoleMockReports( registry, reportOptions );

		reportOptions.forEach( ( options ) => {
			registry
				.dispatch( MODULES_SEARCH_CONSOLE )
				.startResolution( 'getReport', [ options ] );
		} );
	},
};

export const ZeroData = Template.bind( {} );
ZeroData.storyName = 'Zero Data';
ZeroData.args = {
	setupRegistry: ( registry ) => {
		reportOptions.forEach( ( options ) => {
			const report = getSearchConsoleMockResponse( options );
			const zeroReport = replaceValuesInSearchConsoleReportWithZeroData(
				report,
				options
			);

			registry
				.dispatch( MODULES_SEARCH_CONSOLE )
				.receiveGetReport( zeroReport, { options } );
		} );
	},
};

export const Error = Template.bind( {} );
Error.storyName = 'Error';
Error.args = {
	setupRegistry: ( registry ) => {
		const firstReportOptions = reportOptions[ 0 ];
		const remainingReportOptions = reportOptions.slice( 1 );

		const error = {
			code: 'missing_required_param',
			message: 'Request parameter is empty: metrics.',
			data: {},
		};

		registry
			.dispatch( MODULES_SEARCH_CONSOLE )
			.setErrorForSelector( error, 'getReport', [ firstReportOptions ] );
		registry
			.dispatch( MODULES_SEARCH_CONSOLE )
			.finishResolution( 'getReport', [ firstReportOptions ] );

		provideSearchConsoleMockReports( registry, remainingReportOptions );
	},
};

export default {
	title: 'Modules/SearchConsole/Widgets/DashboardPopularKeywordsWidget',
	component: DashboardPopularKeywordsWidget,
	decorators: [
		( Story, { args } ) => {
			function setupRegistry( registry ) {
				// Activate the module.
				provideModules( registry, [
					{
						slug: MODULE_SLUG_SEARCH_CONSOLE,
						active: true,
						connected: true,
					},
				] );

				registry.dispatch( CORE_USER ).setReferenceDate( '2020-08-26' );

				registry
					.dispatch( MODULES_SEARCH_CONSOLE )
					.receiveGetSettings( {
						propertyID: 'https://example.com/',
					} );

				args?.setupRegistry?.( registry );
			}

			return (
				<WithRegistrySetup func={ setupRegistry }>
					<Story />
				</WithRegistrySetup>
			);
		},
	],
};
