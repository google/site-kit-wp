/**
 * Cancel User Input Button Component.
 *
 * Site Kit by Google, Copyright 2022 Google LLC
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
import PropTypes from 'prop-types';

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Button } from 'googlesitekit-components';
import { useDispatch, useSelect } from 'googlesitekit-data';
import { CORE_LOCATION } from '@/js/googlesitekit/datastore/location/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import usePendingSetupReturnURL from '@/js/hooks/usePendingSetupReturnURL';
import { KEY_METRICS_FEATURE_SLUG } from '@/js/modules/analytics-4/feature-discovery/constants';

export default function CancelUserInputButton( { disabled } ) {
	const dashboardURL = useSelect( ( select ) =>
		select( CORE_SITE ).getAdminURL( 'googlesitekit-dashboard' )
	);

	// Where the questionnaire was started from the hub, cancelling returns the
	// user there rather than to the dashboard.
	const hubURL = usePendingSetupReturnURL( KEY_METRICS_FEATURE_SLUG );

	const { navigateTo } = useDispatch( CORE_LOCATION );

	return (
		<Button
			className="googlesitekit-user-input__buttons--cancel"
			onClick={ () => navigateTo( hubURL || dashboardURL ) }
			disabled={ disabled }
			tertiary
		>
			{ __( 'Cancel', 'google-site-kit' ) }
		</Button>
	);
}

CancelUserInputButton.propTypes = {
	disabled: PropTypes.bool,
};
