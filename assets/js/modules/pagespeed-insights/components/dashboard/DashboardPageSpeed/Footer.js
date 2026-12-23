/**
 * PageSpeed Widget Footer component.
 *
 * Site Kit by Google, Copyright 2025 Google LLC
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

/**
 * WordPress dependencies
 */
import { useCallback } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { useRegistry, useSelect } from 'googlesitekit-data';
import Link from '@/js/components/Link';
import Spinner from '@/js/components/Spinner';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import ReportDetailsLink from '@/js/modules/pagespeed-insights/components/common/ReportDetailsLink';
import {
	DATA_SRC_LAB,
	UI_DATA_SOURCE,
} from '@/js/modules/pagespeed-insights/datastore/constants';
import { rerunPageSpeedReport } from '@/js/modules/pagespeed-insights/utils/rerun-report';

export default function Footer( { isFetching } ) {
	const referenceURL = useSelect( ( select ) =>
		select( CORE_SITE ).getCurrentReferenceURL()
	);

	const dataSrc =
		useSelect( ( select ) =>
			select( CORE_UI ).getValue( UI_DATA_SOURCE )
		) || DATA_SRC_LAB;

	const registry = useRegistry();

	const updateReport = useCallback(
		async ( event ) => {
			event.preventDefault();

			await rerunPageSpeedReport( registry, referenceURL );
		},
		[ registry, referenceURL ]
	);

	return (
		<div
			className={ classnames( 'googlesitekit-pagespeed-report__footer', {
				'googlesitekit-pagespeed-report__footer--with-action':
					dataSrc === DATA_SRC_LAB,
			} ) }
		>
			{ dataSrc === DATA_SRC_LAB && (
				<div>
					<Link onClick={ updateReport } disabled={ isFetching }>
						{ __( 'Run test again', 'google-site-kit' ) }
					</Link>
					<Spinner isSaving={ isFetching } />
				</div>
			) }
			<ReportDetailsLink />
		</div>
	);
}
