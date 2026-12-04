/**
 * SetupUsingProxyWithSignIn component.
 *
 * Site Kit by Google, Copyright 2021 Google LLC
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
import { Fragment, useCallback, useEffect, useState } from '@wordpress/element';
import { addQueryArgs, getQueryArg } from '@wordpress/url';

/**
 * Internal dependencies
 */
import { useDispatch, useRegistry, useSelect } from 'googlesitekit-data';
import Layout from '@/js/components/layout/Layout';
import ProgressIndicator from '@/js/components/ProgressIndicator';
import {
	ANALYTICS_NOTICE_CHECKBOX,
	ANALYTICS_NOTICE_FORM_NAME,
} from '@/js/components/setup/constants';
import AnalyticsActivationErrorNotification, {
	ANALYTICS_ACTIVATION_ERROR_NOTIFICATION,
} from '@/js/components/setup/SetupUsingProxyWithSignIn/AnalyticsActivationErrorNotification';
import { USER_INPUT_QUESTIONS_PURPOSE } from '@/js/components/user-input/util/constants';
import { setItem } from '@/js/googlesitekit/api/cache';
import { CORE_LOCATION } from '@/js/googlesitekit/datastore/location/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import {
	NOTIFICATION_AREAS,
	PRIORITY,
} from '@/js/googlesitekit/notifications/constants';
import { CORE_NOTIFICATIONS } from '@/js/googlesitekit/notifications/datastore/constants';
import useFormValue from '@/js/hooks/useFormValue';
import useForwardableParams from '@/js/hooks/useForwardableParams';
import useIsIntentSetupFlow from '@/js/hooks/useIsIntentSetupFlow';
import useViewContext from '@/js/hooks/useViewContext';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { trackEvent } from '@/js/util';
import Actions from './Actions';
import Header from './Header';
import ResetNotice, { RESET_SUCCESS_NOTIFICATION } from './ResetNotice';
import Splash from './Splash';

export default function SetupUsingProxyWithSignIn() {
	const [ isSettingUp, setIsSettingUp ] = useState( false );
	const forwardableParams = useForwardableParams();
	const isIntentSetupFlow = useIsIntentSetupFlow();

	const viewContext = useViewContext();
	const registry = useRegistry();
	const { navigateTo } = useDispatch( CORE_LOCATION );
	const { activateModule } = useDispatch( CORE_MODULES );
	const {
		saveInitialSetupSettings,
		setIsAnalyticsSetupComplete,
		setHasSitePurposeAnswer,
	} = useDispatch( CORE_USER );
	const { registerNotification } = useDispatch( CORE_NOTIFICATIONS );

	const proxySetupURL = useSelect( ( select ) =>
		select( CORE_SITE ).getProxySetupURL()
	);
	const isConnected = useSelect( ( select ) =>
		select( CORE_SITE ).isConnected()
	);
	const [ connectAnalytics ] = useFormValue(
		ANALYTICS_NOTICE_FORM_NAME,
		ANALYTICS_NOTICE_CHECKBOX
	);
	const postAuthDashboardURL = useSelect( ( select ) =>
		select( CORE_SITE ).getAdminURL(
			'googlesitekit-dashboard',
			forwardableParams
		)
	);

	const showResetNotice =
		getQueryArg( location.href, 'notification' ) === 'reset_success';

	useEffect( () => {
		if ( showResetNotice ) {
			registerNotification( RESET_SUCCESS_NOTIFICATION, {
				areaSlug: NOTIFICATION_AREAS.SPLASH_CONTENT,
				Component: ResetNotice,
				isDismissible: false,
				priority: PRIORITY.INFO,
				viewContexts: [ viewContext ],
			} );
		}
	}, [ registerNotification, showResetNotice, viewContext ] );

	// A page restored from the back/forward cache keeps its React state, so
	// without this the button stays disabled after the user presses Back.
	useEffect( () => {
		function onPageShow( event ) {
			if ( event.persisted ) {
				setIsSettingUp( false );
			}
		}

		global.addEventListener( 'pageshow', onPageShow );

		return () => {
			global.removeEventListener( 'pageshow', onPageShow );
		};
	}, [] );

	const setup = useCallback( async () => {
		let moduleReauthURL;
		let shouldSaveInitialSetupSettings = false;

		if ( connectAnalytics ) {
			const { error, response } = await activateModule(
				MODULE_SLUG_ANALYTICS_4
			);

			if ( error ) {
				throw error;
			}

			await trackEvent(
				`${ viewContext }_setup`,
				'setup_flow_v3_start_with_analytics'
			);

			moduleReauthURL = addQueryArgs( response.moduleReauthURL, {
				showProgress: true,
			} );

			setIsAnalyticsSetupComplete( false );
			shouldSaveInitialSetupSettings = true;
		}

		// The intent flow skips the Key Metrics questions, so the dashboard
		// should not redirect the user to them after setup.
		if ( ! isIntentSetupFlow ) {
			// The site purpose answer is shared by the whole site, so an admin
			// who reconnects, or a second admin, keeps the existing answer.
			await registry.resolveSelect( CORE_USER ).getUserInputSettings();

			const purpose = registry
				.select( CORE_USER )
				.getUserInputSetting( USER_INPUT_QUESTIONS_PURPOSE );

			setHasSitePurposeAnswer( purpose.length > 0 );
			shouldSaveInitialSetupSettings = true;
		}

		if ( shouldSaveInitialSetupSettings ) {
			const { error } = await saveInitialSetupSettings();

			if ( error ) {
				throw error;
			}
		}

		return moduleReauthURL;
	}, [
		activateModule,
		connectAnalytics,
		isIntentSetupFlow,
		registry,
		saveInitialSetupSettings,
		setHasSitePurposeAnswer,
		setIsAnalyticsSetupComplete,
		viewContext,
	] );

	const onButtonClick = useCallback(
		async ( event ) => {
			event.preventDefault();

			// The button stays disabled through the redirect, so a second click
			// can't start another setup before the browser leaves the page.
			setIsSettingUp( true );

			let moduleReauthURL;

			try {
				moduleReauthURL = await setup();
			} catch {
				registerNotification( ANALYTICS_ACTIVATION_ERROR_NOTIFICATION, {
					Component: () => (
						<AnalyticsActivationErrorNotification
							onRetry={ onButtonClick }
						/>
					),
					priority: PRIORITY.ERROR_HIGH,
					areaSlug: NOTIFICATION_AREAS.SPLASH_CONTENT,
					viewContexts: [ viewContext ],
					isDismissible: false,
				} );

				setIsSettingUp( false );

				return;
			}

			if ( proxySetupURL ) {
				await Promise.all( [
					setItem( 'start_user_setup', true ),
					trackEvent(
						`${ viewContext }_setup`,
						'setup_flow_v3_start_user_setup',
						'proxy'
					),
				] );
			}

			if ( proxySetupURL && ! isConnected ) {
				await Promise.all( [
					setItem( 'start_site_setup', true ),
					trackEvent(
						`${ viewContext }_setup`,
						'setup_flow_v3_start_site_setup',
						'proxy'
					),
				] );
			}

			if ( moduleReauthURL && proxySetupURL ) {
				const moduleReauthURLWithParams = addQueryArgs(
					moduleReauthURL,
					forwardableParams
				);

				navigateTo(
					addQueryArgs( proxySetupURL, {
						redirect: moduleReauthURLWithParams,
					} )
				);
			} else if (
				proxySetupURL &&
				Object.keys( forwardableParams ).length &&
				postAuthDashboardURL
			) {
				navigateTo(
					addQueryArgs( proxySetupURL, {
						redirect: postAuthDashboardURL,
					} )
				);
			} else {
				navigateTo( proxySetupURL );
			}
		},
		[
			forwardableParams,
			isConnected,
			navigateTo,
			postAuthDashboardURL,
			proxySetupURL,
			registerNotification,
			setup,
			viewContext,
		]
	);

	const splashSetupContent = (
		<Layout>
			<Splash>
				{ ( { complete, inProgressFeedback, ctaFeedback } ) => (
					<Actions
						proxySetupURL={ proxySetupURL }
						onButtonClick={ onButtonClick }
						forwardableParams={ forwardableParams }
						complete={ complete }
						inProgressFeedback={ inProgressFeedback }
						ctaFeedback={ ctaFeedback }
						isSettingUp={ isSettingUp }
					/>
				) }
			</Splash>
		</Layout>
	);

	return (
		<Fragment>
			<Header />
			<div className="googlesitekit-setup googlesitekit-initial-setup">
				<ProgressIndicator />
				{ splashSetupContent }
			</div>
		</Fragment>
	);
}
