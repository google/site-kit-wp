/**
 * Feature Discovery App component.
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
import { Link, useLocation } from 'react-router-dom';

/**
 * WordPress dependencies
 */
import { usePrevious } from '@wordpress/compose';
import { Fragment, useCallback, useEffect } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Tab, TabBar } from 'googlesitekit-components';
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import DashboardSharingDialog from '@/js/components/dashboard-sharing/DashboardSharingDialog';
import UserSettingsSelectionPanel from '@/js/components/email-reporting/UserSettingsSelectionPanel';
import {
	ALL_SERVICES_TAB_PATH,
	FDH_OPENED_NO_INTERACTION_SURVEY_TRIGGER_ID,
	WHATS_NEW_TAB_PATH,
} from '@/js/components/feature-discovery/constants';
import useConsumePendingSetup from '@/js/components/feature-discovery/useConsumePendingSetup';
import useFeatureCountCache from '@/js/components/feature-discovery/useFeatureCountCache';
import Header from '@/js/components/Header';
import HelpMenu from '@/js/components/help/HelpMenu';
import Layout from '@/js/components/layout/Layout';
import SetupCTAOverlays from '@/js/components/notifications/SetupCTAOverlays';
import PDFExportRoot from '@/js/components/pdf-export/PDFExportRoot';
import PDFSectionsSelectionPanel from '@/js/components/pdf-export/PDFSectionsSelectionPanel';
import SurveyViewTrigger from '@/js/components/surveys/SurveyViewTrigger';
import ToolsAdapters from '@/js/components/ToolsAdapters';
import Typography from '@/js/components/Typography';
import {
	SIZE_MEDIUM,
	SIZE_SMALL,
	TYPE_HEADLINE,
	TYPE_LABEL,
} from '@/js/components/Typography/constants';
import P from '@/js/components/Typography/P';
import {
	CORE_FEATURE_DISCOVERY,
	SUCCEEDED_FEATURES_UI_KEY,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import type { Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { SURVEY_TRIGGER_MAX_TTL } from '@/js/googlesitekit/datastore/user/constants';
import { BREAKPOINT_SMALL, useBreakpoint } from '@/js/hooks/useBreakpoint';
import useViewContext from '@/js/hooks/useViewContext';
import { Cell, Grid, Row } from '@/js/material-components';
import { trackEvent } from '@/js/util';
import AllServicesTab from './all-services/AllServicesTab';
import FeatureDetailPanel from './detail/FeatureDetailPanel';
import FeatureDiscoveryContent, {
	type FeatureDiscoveryTab,
} from './FeatureDiscoveryContent';
import FeatureEffects from './FeatureEffects';
import WhatsNewTab from './whats-new/WhatsNewTab';

const FEATURE_DISCOVERY_TABS: FeatureDiscoveryTab[] = [
	{
		Component: AllServicesTab,
		label: __( 'All services and features', 'google-site-kit' ),
		panelID: 'googlesitekit-feature-discovery-all-services-tab-panel',
		path: ALL_SERVICES_TAB_PATH,
		tabID: 'googlesitekit-feature-discovery-all-services-tab',
	},
	{
		Component: WhatsNewTab,
		label: __( 'What’s new?', 'google-site-kit' ),
		panelID: 'googlesitekit-feature-discovery-whats-new-tab-panel',
		path: WHATS_NEW_TAB_PATH,
		tabID: 'googlesitekit-feature-discovery-whats-new-tab',
	},
];

const FeatureDiscoveryApp: FC = () => {
	useFeatureCountCache( { ignoreCache: true } );
	const hasConsumedPendingSetup = useConsumePendingSetup();

	// Watches every feature's connection state, so that a feature set up
	// without leaving the hub shows its success notice in place of its card.
	const connectedFeatures = useSelect( ( select: Select ) => {
		const { getFeatures, isFeatureConnected } = select(
			CORE_FEATURE_DISCOVERY
		);

		return getFeatures().reduce(
			(
				acc: Record< string, boolean | undefined >,
				{ slug }: Feature
			) => ( { ...acc, [ slug ]: isFeatureConnected( slug ) } ),
			{}
		);
	}, [] );
	const previousConnectedFeatures = usePrevious( connectedFeatures );

	const succeededFeatures = useSelect(
		( select: Select ): string[] =>
			select( CORE_UI ).getValue( SUCCEEDED_FEATURES_UI_KEY ) || [],
		[]
	);

	const { setValue } = useDispatch( CORE_UI );

	useEffect( () => {
		// Without a previous state, as on the first render, nothing has just
		// been set up: a feature already connected on load is not flagged.
		if ( ! previousConnectedFeatures ) {
			return;
		}

		const newlySucceeded = Object.keys( connectedFeatures ).filter(
			( slug ) =>
				previousConnectedFeatures[ slug ] === false &&
				connectedFeatures[ slug ] === true &&
				! succeededFeatures.includes( slug )
		);

		if ( newlySucceeded.length > 0 ) {
			setValue( SUCCEEDED_FEATURES_UI_KEY, [
				...succeededFeatures,
				...newlySucceeded,
			] );
		}
	}, [
		connectedFeatures,
		previousConnectedFeatures,
		setValue,
		succeededFeatures,
	] );

	const breakpoint = useBreakpoint();
	const location = useLocation();
	const viewContext = useViewContext();

	const handleTabChange = useCallback(
		( index: number ) => {
			const tab = FEATURE_DISCOVERY_TABS[ index ];

			if ( ! tab ) {
				return;
			}

			trackEvent(
				`${ viewContext }_navigation`,
				'tab_select',
				tab.path.replace( /^\//, '' )
			);
		},
		[ viewContext ]
	);

	const activeTabIndex = FEATURE_DISCOVERY_TABS.findIndex(
		( { path } ) => path === location.pathname
	);

	const isExplicitTab = activeTabIndex > -1;
	const activeIndex = isExplicitTab ? activeTabIndex : undefined;

	const size = breakpoint === BREAKPOINT_SMALL ? SIZE_SMALL : SIZE_MEDIUM;

	return (
		<Fragment>
			<ToolsAdapters />
			<FeatureEffects />
			<SurveyViewTrigger
				triggerID={ FDH_OPENED_NO_INTERACTION_SURVEY_TRIGGER_ID }
				ttl={ SURVEY_TRIGGER_MAX_TTL }
			/>
			<Header>
				<HelpMenu />
			</Header>
			<div className="googlesitekit-module-page googlesitekit-feature-discovery">
				{ hasConsumedPendingSetup && <SetupCTAOverlays /> }
				<Grid>
					<Row>
						<Cell size={ 12 }>
							<Layout rounded>
								<div className="googlesitekit-feature-discovery__header">
									<Typography
										as="h1"
										className="googlesitekit-feature-discovery__title"
										size={ size }
										type={ TYPE_HEADLINE }
									>
										{ __(
											'Drive your site’s success',
											'google-site-kit'
										) }
									</Typography>
									<P className="googlesitekit-feature-discovery__description">
										{ __(
											'Discover features built to help your site succeed and take control of your site’s growth. Turn on additional features and tools to uncover deeper insights about your audience, simplify your reporting, and reach your goals faster.',
											'google-site-kit'
										) }
									</P>
								</div>
								<TabBar
									activeIndex={ activeIndex }
									className="googlesitekit-tab-bar--start-aligned-high-contrast googlesitekit-feature-discovery__tab-bar"
									handleActiveIndexUpdate={ handleTabChange }
								>
									{ FEATURE_DISCOVERY_TABS.map(
										( { path, tabID, panelID, label } ) => (
											<Tab
												aria-controls={ panelID }
												className="googlesitekit-feature-discovery__tab"
												id={ tabID }
												key={ path }
												// @ts-expect-error Tab does not type the props forwarded to Link.
												replace={
													location.pathname === path
												}
												tag={ Link }
												to={ path }
											>
												<Typography
													className="mdc-tab__text-label"
													size={ size }
													type={ TYPE_LABEL }
												>
													{ label }
												</Typography>
											</Tab>
										)
									) }
								</TabBar>
								<div className="googlesitekit-feature-discovery__content">
									{ hasConsumedPendingSetup && (
										<FeatureDiscoveryContent
											tabs={ FEATURE_DISCOVERY_TABS }
											isExplicitTab={ isExplicitTab }
										/>
									) }
								</div>
							</Layout>
						</Cell>
					</Row>
				</Grid>
				<FeatureDetailPanel />
			</div>
			{ /* The existing panels that `in-place-panel` features open over the hub. */ }
			<DashboardSharingDialog />
			<UserSettingsSelectionPanel />
			<PDFSectionsSelectionPanel />
			<PDFExportRoot />
		</Fragment>
	);
};

export default FeatureDiscoveryApp;
