/**
 * `useReturnToDashboardButton` hook.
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
import { useCallback } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import { CORE_LOCATION } from '@/js/googlesitekit/datastore/location/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';

// A type alias rather than an interface, so it is assignable to the
// `Record< string, unknown >` that `Notice` takes as `ctaButton`.
type ReturnToDashboardButton = {
	label: string;
	onClick: () => void;
};

/**
 * Gets the "Return to dashboard" button of the survey setup's error notices.
 *
 * @since n.e.x.t
 *
 * @return {Object} The `ctaButton` prop for a `Notice`.
 */
export default function useReturnToDashboardButton(): ReturnToDashboardButton {
	const { navigateTo } = useDispatch( CORE_LOCATION );

	const dashboardURL = useSelect(
		( select: Select ): string | undefined =>
			select( CORE_SITE ).getAdminURL( 'googlesitekit-dashboard' ),
		[]
	);

	const onClick = useCallback( () => {
		if ( dashboardURL ) {
			navigateTo( dashboardURL );
		}
	}, [ dashboardURL, navigateTo ] );

	return {
		label: __( 'Return to dashboard', 'google-site-kit' ),
		onClick,
	};
}
