/**
 * `useForwardableParams` hook.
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
import { useMemo } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { FEATURE_DISCOVERY_SETUP_QUERY_ARG } from '@/js/googlesitekit/feature-discovery/pending-setup';
import useQueryArg from '@/js/hooks/useQueryArg';

export interface ForwardableParams {
	notification?: string;
	panel?: string;
	intent?: string;
	// eslint-disable-next-line camelcase -- The keys are query argument names passed to `addQueryArgs()`.
	intent_code?: string;
	[ FEATURE_DISCOVERY_SETUP_QUERY_ARG ]?: string;
}

/**
 * Gets splash/auth params that should be forwarded to dashboard URLs.
 *
 * @since 1.174.0
 * @since 1.190.0 Added the `intent` and `intent_code` params.
 * @since n.e.x.t Added the `featureDiscoverySetup` param.
 *
 * @return {Object} Forwardable query params.
 */
export default function useForwardableParams(): ForwardableParams {
	const [ notification ] = useQueryArg( 'notification' );
	const [ panel ] = useQueryArg( 'panel' );
	const [ intent ] = useQueryArg( 'intent' );
	const [ intentCode ] = useQueryArg( 'intent_code' );
	const [ featureDiscoverySetup ] = useQueryArg(
		FEATURE_DISCOVERY_SETUP_QUERY_ARG
	);

	// `useMemo` is used here to avoid unnecessary re-renders of
	// components that consume this hook when the query params
	// haven't changed.
	return useMemo( () => {
		const params: ForwardableParams = {};

		if ( notification ) {
			params.notification = notification;
		}

		if ( panel ) {
			params.panel = panel;
		}

		if ( intent ) {
			params.intent = intent;
		}

		if ( intentCode ) {
			params.intent_code = intentCode;
		}

		// Marks a setup the feature discovery hub launched, so that it is kept
		// when the setup continues on another screen.
		if ( featureDiscoverySetup ) {
			params[ FEATURE_DISCOVERY_SETUP_QUERY_ARG ] = featureDiscoverySetup;
		}

		return params;
	}, [ notification, panel, intent, intentCode, featureDiscoverySetup ] );
}
