/**
 * Feature Discovery default catalog registrations.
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
import type { Registry, Select } from 'googlesitekit-data';
import { SETTINGS_DIALOG } from '@/js/components/dashboard-sharing/DashboardSharingSettings/constants';
import { USER_SETTINGS_SELECTION_PANEL_OPENED_KEY } from '@/js/components/email-reporting/constants';
import { PDF_DOWNLOAD_PANEL_OPENED_KEY } from '@/js/components/pdf-export/constants';
import {
	FEATURE_CATEGORIES,
	FEATURE_EFFORTS,
	FEATURE_SETUP_TYPES,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import type { FeatureDiscoveryAPI } from '@/js/googlesitekit/feature-discovery/types';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import dashboardSharingScreenshotURL from '@/svg/screenshots/sitekit-dashboard-sharing-settings.svg?path';
import emailReportsEmailScreenshotURL from '@/svg/screenshots/sitekit-email-reports-email.svg?path';
import emailReportsSubscriptionScreenshotURL from '@/svg/screenshots/sitekit-email-reports-subscription.svg?path';
import pdfReportFullScreenshotURL from '@/svg/screenshots/sitekit-pdf-report-full.svg?path';
import pdfReportPanelScreenshotURL from '@/svg/screenshots/sitekit-pdf-report-panel.svg?path';

/**
 * Registers default features from core Site Kit and modules.
 *
 * Individual modules contribute their own features from their index.ts entrypoint.
 *
 * @since 1.188.0
 *
 * @param {FeatureDiscoveryAPI} featureDiscoveryAPI Feature Discovery API instance.
 * @return {void}
 */
export function registerDefaults( featureDiscoveryAPI: FeatureDiscoveryAPI ) {
	const { registerFeature } = featureDiscoveryAPI;

	registerFeature( 'dashboard-sharing', {
		name: __( 'Dashboard sharing', 'google-site-kit' ),
		title: __(
			'Collaborate with other team members by sharing dashboard access',
			'google-site-kit'
		),
		shortDescription: __(
			'Give other users access to Site Kit dashboard and insights without sharing your Google account credentials',
			'google-site-kit'
		),
		detail: {
			description: {
				whatIs: __(
					'Dashboard sharing allows users with the Administrator user role to share a restricted view of the Site Kit dashboard, WordPress dashboard summary widget, and toolbar with other user roles, including non-administrators',
					'google-site-kit'
				),
				whyUseHeading: __(
					'Why use dashboard sharing?',
					'google-site-kit'
				),
				whyUseList: [
					{
						term: __( 'Share data safely', 'google-site-kit' ),
						description: __(
							'Grant access to Site Kit metrics without sharing your Google account login details',
							'google-site-kit'
						),
					},
					{
						term: __( 'Role-based access', 'google-site-kit' ),
						description: __(
							'Easily manage view-only permissions for specific WordPress roles like Editor or Author',
							'google-site-kit'
						),
					},
					{
						term: __( 'Client reporting', 'google-site-kit' ),
						description: __(
							'Show stakeholders real-time site performance data directly within their WordPress dashboard',
							'google-site-kit'
						),
					},
					{
						term: __( 'Protect settings', 'google-site-kit' ),
						description: __(
							'Keep your connected Google service configurations safe from unauthorized changes',
							'google-site-kit'
						),
					},
					{
						term: __( 'Streamline reporting', 'google-site-kit' ),
						description: __(
							'Empower your team with self-service access to insights on their own time',
							'google-site-kit'
						),
					},
				],
			},
			requirements: {
				documentationURL:
					'https://sitekit.withgoogle.com/documentation/using-site-kit/dashboard-sharing/',
				serviceRequirements: __(
					'Dashboard sharing only works with WordPress user roles. This includes any custom user roles.',
					'google-site-kit'
				),
				setupList: [
					__( 'Open the dashboard sharing panel', 'google-site-kit' ),
					__(
						'Select your preferred Google services to be shared',
						'google-site-kit'
					),
					__(
						'Grant permission to view data to other WordPress users, and who can manage view access',
						'google-site-kit'
					),
					__(
						'You’re done! Other users can view the Site Kit dashboard in view-only mode.',
						'google-site-kit'
					),
				],
			},
			screenshots: [
				{
					src: dashboardSharingScreenshotURL,
					alt: __(
						'Screenshot of the dashboard sharing & permissions panel, which lists each Google service with the WordPress user roles that can view its data and who can manage view access',
						'google-site-kit'
					),
					width: 620,
					height: 441,
				},
			],
		},
		successNotice: {
			title: __(
				'Success! Dashboard sharing is configured',
				'google-site-kit'
			),
			description: __(
				'Dashboard sharing can always be managed from the Site Kit header',
				'google-site-kit'
			),
			cta: {
				label: __( 'Manage dashboard sharing', 'google-site-kit' ),
				getURL: ( select: Select ) =>
					select( CORE_SITE ).getAdminURL(
						'googlesitekit-dashboard',
						{
							panel: 'dashboard-sharing',
						}
					),
			},
			dismissLabel: __( 'Got it', 'google-site-kit' ),
		},
		effort: FEATURE_EFFORTS.LOW,
		goalCategories: [ FEATURE_CATEGORIES.PRODUCTIVITY ],
		addedInVersion: '1.89.0',
		setup: {
			type: FEATURE_SETUP_TYPES.IN_PLACE_PANEL,
			ctaLabel: __( 'Try it now', 'google-site-kit' ),
			open: ( registry: Registry ) => {
				registry.dispatch( CORE_UI ).setValue( SETTINGS_DIALOG, true );
			},
			isEnabled: ( select: Select ) => {
				// Both are needed for `haveSharingSettingsUpdated()`, which has
				// no resolver of its own.
				const sharingSettings =
					select( CORE_MODULES ).getSharingSettings();
				const sharedOwnershipModules =
					select( CORE_MODULES ).getSharedOwnershipModules();

				if (
					sharingSettings === undefined ||
					sharedOwnershipModules === undefined
				) {
					return undefined;
				}

				return select( CORE_MODULES ).haveSharingSettingsUpdated();
			},
		},
	} );

	registerFeature( 'email-reports', {
		name: __( 'Email reports', 'google-site-kit' ),
		title: __( 'Get site insights in your inbox', 'google-site-kit' ),
		shortDescription: __(
			"Receive the most important insights about your site's performance, key trends, and tailored metrics directly in your inbox. Invite other site users to subscribe, and manage your report frequency.",
			'google-site-kit'
		),
		detail: {
			description: {
				whatIs: __(
					'Email reports enable all users with access to the Site Kit dashboard to opt in to receive reports containing site performance metrics on a weekly, monthly, or quarterly basis. Other users can also be invited to receive email reports. The contents of the email summarize the performance of your site into easily understood sections, providing an overview of how people found your site, the most engaging content, and more.',
					'google-site-kit'
				),
				whyUseHeading: __(
					'Why use email reports?',
					'google-site-kit'
				),
				whyUseList: [
					{
						term: __( 'Automated delivery', 'google-site-kit' ),
						description: __(
							"Get an overview of your site's performance sent to your inbox at your preferred frequency",
							'google-site-kit'
						),
					},
					{
						term: __( 'Invite others', 'google-site-kit' ),
						description: __(
							'Share the insights by easily inviting team members or clients to receive the emails',
							'google-site-kit'
						),
					},
					{
						term: __( 'In-box monitoring', 'google-site-kit' ),
						description: __(
							'Track how your site is doing across key metrics without needing to log into WordPress',
							'google-site-kit'
						),
					},
					{
						term: __( 'Quick dashboard link', 'google-site-kit' ),
						description: __(
							'Jump straight into deeper analysis with a convenient link back to Site Kit in every email',
							'google-site-kit'
						),
					},
					{
						term: __( 'Easy opt-out', 'google-site-kit' ),
						description: __(
							'Maintain complete control over your inbox with a simple unsubscribe option available at any time',
							'google-site-kit'
						),
					},
				],
			},
			requirements: {
				documentationURL:
					'https://sitekit.withgoogle.com/documentation/using-site-kit/email-reports/',
				serviceRequirements: __(
					'There are no service requirements for email reports',
					'google-site-kit'
				),
				setupList: [
					__(
						'Enable email reports from Site Kit user menu',
						'google-site-kit'
					),
					__(
						'Configure your preferred schedule (weekly, monthly, or quarterly)',
						'google-site-kit'
					),
					__(
						'Invite others to receive email reports (optional)',
						'google-site-kit'
					),
					__(
						'You’re done! You will receive a confirmation email and the report will be sent automatically per your frequency selection.',
						'google-site-kit'
					),
				],
			},
			screenshots: [
				{
					src: emailReportsEmailScreenshotURL,
					alt: __(
						'Screenshot of a Site Kit email report on a mobile device summarizing site performance for the past week, including online store sales, form completions, and visitor numbers compared with the previous period',
						'google-site-kit'
					),
					width: 375,
					height: 1290,
				},
				{
					src: emailReportsSubscriptionScreenshotURL,
					alt: __(
						'Screenshot of the email reports subscription panel in Site Kit with options to receive reports weekly, monthly, or quarterly, and a list of other site users to invite',
						'google-site-kit'
					),
					width: 620,
					height: 421,
				},
			],
		},
		successNotice: {
			title: __(
				'Success! You’ve subscribed to email reports',
				'google-site-kit'
			),
			description: __(
				'Email subscription settings can always be edited from the Site Kit header',
				'google-site-kit'
			),
			dismissLabel: __( 'Got it', 'google-site-kit' ),
		},
		effort: FEATURE_EFFORTS.LOW,
		goalCategories: [ FEATURE_CATEGORIES.PRODUCTIVITY ],
		addedInVersion: '1.177.0',
		setup: {
			type: FEATURE_SETUP_TYPES.IN_PLACE_PANEL,
			ctaLabel: __( 'Try it now', 'google-site-kit' ),
			open: ( registry: Registry ) => {
				registry
					.dispatch( CORE_UI )
					.setValue( USER_SETTINGS_SELECTION_PANEL_OPENED_KEY, true );
			},
			isEnabled: ( select: Select ) => {
				const settings =
					select( CORE_USER ).getEmailReportingSettings();

				if ( settings === undefined ) {
					return undefined;
				}

				return settings.subscribed === true;
			},
		},
	} );

	registerFeature( 'pdf-report', {
		name: __( 'PDF report', 'google-site-kit' ),
		title: __( 'Export Site Kit to PDF report', 'google-site-kit' ),
		shortDescription: __(
			'Generate a PDF featuring the current metrics from your dashboard. The report reflects the same date range selected in your dashboard, excluding data from the current day to ensure accuracy.',
			'google-site-kit'
		),
		detail: {
			description: {
				whatIs: __(
					'In just a couple of clicks, you can export a snapshot of the Site Kit dashboard, selecting what you wish to be included, into a PDF document. By generating PDF reports, you can easily share, print, or review how your site is performing, similar to how it appears on the Site Kit dashboard.',
					'google-site-kit'
				),
				whyUseHeading: __( 'Why use PDF reports?', 'google-site-kit' ),
				whyUseList: [
					{
						term: __( 'Easy download', 'google-site-kit' ),
						description: __(
							'Save a clean, instant snapshot of your entire Site Kit dashboard with a single click',
							'google-site-kit'
						),
					},
					{
						term: __( 'Offline review', 'google-site-kit' ),
						description: __(
							'Access and analyze your site’s performance data anywhere without needing an internet connection',
							'google-site-kit'
						),
					},
					{
						term: __( 'Simple sharing', 'google-site-kit' ),
						description: __(
							'Print or email the generated PDF directly to clients, stakeholders, or team members',
							'google-site-kit'
						),
					},
				],
			},
			requirements: {
				serviceRequirements: __(
					'There are no service requirements for PDF reports',
					'google-site-kit'
				),
				setupList: [
					__(
						'Open the PDF report export panel and select your preferred Google services to be included',
						'google-site-kit'
					),
					__( 'Download your report', 'google-site-kit' ),
					__(
						'You’re done! The PDF will be automatically downloaded.',
						'google-site-kit'
					),
				],
			},
			screenshots: [
				{
					src: pdfReportPanelScreenshotURL,
					alt: __(
						'Screenshot of the download report panel in Site Kit with checkboxes to choose which sections of the dashboard to include in the PDF report, such as key metrics, traffic, content, speed, and monetization',
						'google-site-kit'
					),
					width: 620,
					height: 434,
				},
				{
					src: pdfReportFullScreenshotURL,
					alt: __(
						"Screenshot of a Site Kit PDF report showing the site's performance for a date range, with key metrics followed by charts of traffic over time, visitors by channel, visitors by location, visitors by device, and search traffic",
						'google-site-kit'
					),
					width: 620,
					height: 1064,
				},
			],
		},
		effort: FEATURE_EFFORTS.LOW,
		goalCategories: [ FEATURE_CATEGORIES.PRODUCTIVITY ],
		addedInVersion: '1.184.0', // ToDo: Update to the correct version when released.
		setup: {
			type: FEATURE_SETUP_TYPES.IN_PLACE_PANEL,
			ctaLabel: __( 'Try it now', 'google-site-kit' ),
			// Downloading a report is an action rather than a setting, so there
			// is no `isEnabled()` and the feature is never counted as set up.
			open: ( registry: Registry ) => {
				registry
					.dispatch( CORE_UI )
					.setValue( PDF_DOWNLOAD_PANEL_OPENED_KEY, true );
			},
		},
	} );
}
