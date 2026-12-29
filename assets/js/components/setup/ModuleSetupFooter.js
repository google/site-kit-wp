/**
 * ModuleSetupFooter component.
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
import classnames from 'classnames';
import { omit } from 'lodash';
import PropTypes from 'prop-types';

/**
 * WordPress dependencies
 */
import { useCallback, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { SpinnerButton } from 'googlesitekit-components';
import { useSelect } from 'googlesitekit-data';
import { MODULE_SLUG_TO_FEATURE_SLUG } from '@/js/components/feature-discovery/constants';
import Link from '@/js/components/Link';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { FEATURE_DISCOVERY_SETUP_QUERY_ARG } from '@/js/googlesitekit/feature-discovery/pending-setup';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import useForwardableParams from '@/js/hooks/useForwardableParams';
import usePendingSetupReturnURL from '@/js/hooks/usePendingSetupReturnURL';
import { Cell, Grid, Row } from '@/js/material-components';

export default function ModuleSetupFooter( { module, onCancel, onComplete } ) {
	const [ isSaving, setIsSaving ] = useState( false );
	const forwardableParams = useForwardableParams();

	// A setup cancelled to the Settings screen is no longer one the hub
	// launched, so the URL is not marked as such.
	const settingsPageURL = useSelect( ( select ) =>
		select( CORE_SITE ).getAdminURL(
			'googlesitekit-settings',
			omit( forwardableParams, FEATURE_DISCOVERY_SETUP_QUERY_ARG )
		)
	);
	// Where the setup was started from the hub, cancelling returns the user
	// there rather than to the Settings screen.
	const hubURL = usePendingSetupReturnURL(
		MODULE_SLUG_TO_FEATURE_SLUG[ module?.slug ]
	);
	const isSetupBlocked = useSelect( ( select ) =>
		select( module?.storeName )?.isSetupBlocked?.()
	);

	const canSubmitChanges = useSelect( ( select ) =>
		select( CORE_MODULES ).canSubmitChanges( module?.slug )
	);

	const onCompleteSubmit = useCallback( async () => {
		setIsSaving( true );

		await onComplete();

		setIsSaving( false );
	}, [ setIsSaving, onComplete ] );

	if ( ! module ) {
		return null;
	}

	return (
		<div
			className={ classnames(
				'googlesitekit-setup__footer',
				`googlesitekit-setup__footer--${ module?.slug }`
			) }
		>
			<Grid>
				<Row>
					<Cell smSize={ 2 } mdSize={ 4 } lgSize={ 6 } alignMiddle>
						<Link
							id={ `setup-${ module.slug }-cancel` }
							href={ hubURL || settingsPageURL }
							onClick={ onCancel }
						>
							{ isSetupBlocked
								? __( 'Back', 'google-site-kit' )
								: __( 'Cancel', 'google-site-kit' ) }
						</Link>
					</Cell>
					{ onComplete && (
						<Cell smSize={ 2 } mdSize={ 4 } lgSize={ 6 } alignRight>
							<SpinnerButton
								id={ `setup-${ module.slug }-complete` }
								onClick={ onCompleteSubmit }
								disabled={ ! canSubmitChanges || isSaving }
								isSaving={ isSaving }
							>
								{ __( 'Complete Setup', 'google-site-kit' ) }
							</SpinnerButton>
						</Cell>
					) }
				</Row>
			</Grid>
		</div>
	);
}

ModuleSetupFooter.propTypes = {
	module: PropTypes.shape( {
		slug: PropTypes.string.isRequired,
		storeName: PropTypes.string.isRequired,
	} ).isRequired,
	onCancel: PropTypes.func.isRequired,
	onComplete: PropTypes.func,
};
