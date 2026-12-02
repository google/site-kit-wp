/**
 * PanelFooter component.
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
import classnames from 'classnames';
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Button } from 'googlesitekit-components';
import { Select, useSelect } from 'googlesitekit-data';
import Badge from '@/js/components/Badge';
import { BADGE_SIZES, BADGE_VARIANTS } from '@/js/components/Badge/constants';
import FeatureCTA from '@/js/components/feature-discovery/FeatureCTA';
import FeatureRelevancyFeedback from '@/js/components/feature-discovery/FeatureRelevancyFeedback';
import FeatureSetupRequirementsNotice from '@/js/components/feature-discovery/FeatureSetupRequirementsNotice';
import {
	NOTICE_TYPES,
	NOTICE_VARIANTS,
} from '@/js/components/Notice/constants';
import Typography from '@/js/components/Typography';
import { SIZE_SMALL, TYPE_BODY } from '@/js/components/Typography/constants';
import { CORE_FEATURE_DISCOVERY } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { BREAKPOINT_SMALL, useBreakpoint } from '@/js/hooks/useBreakpoint';
import useViewContext from '@/js/hooks/useViewContext';

interface PanelFooterProps {
	feature: Feature;
	onClose: () => void;
	onSetupComplete: () => void;
}

const PanelFooter: FC< PanelFooterProps > = ( {
	feature,
	onClose,
	onSetupComplete,
} ) => {
	const viewContext = useViewContext();
	const breakpoint = useBreakpoint();

	const isFeatureInProgress = useSelect(
		( select: Select ) =>
			select( CORE_FEATURE_DISCOVERY ).isFeatureInProgress(
				feature.slug
			),
		[ feature.slug ]
	);

	return (
		<footer className="googlesitekit-feature-details-panel__footer">
			<div className="googlesitekit-feature-details-panel__relevancy">
				<FeatureRelevancyFeedback slug={ feature.slug } />

				<Typography size={ SIZE_SMALL } type={ TYPE_BODY }>
					{ __(
						'Is this service relevant to you? Let us know to help us improve our tailored suggestions',
						'google-site-kit'
					) }
				</Typography>
			</div>

			<FeatureSetupRequirementsNotice
				className="googlesitekit-feature-details-panel__requirements-notice"
				slug={ feature.slug }
				type={ NOTICE_TYPES.INFO_ALT_2 }
				variant={ NOTICE_VARIANTS.SIDE_PANEL }
				hideIcon
			/>

			<div
				className={ classnames(
					'googlesitekit-feature-details-panel__actions',
					{
						'googlesitekit-feature-details-panel__actions--in-progress':
							isFeatureInProgress === true,
					}
				) }
			>
				{ isFeatureInProgress === true && (
					<Badge
						label={ __( 'Setup in progress', 'google-site-kit' ) }
						size={
							breakpoint === BREAKPOINT_SMALL
								? BADGE_SIZES.SMALL
								: BADGE_SIZES.LARGE
						}
						variant={ BADGE_VARIANTS.WARNING }
					/>
				) }

				{ /* @ts-expect-error - The `Button` component is not typed yet. */ }
				<Button onClick={ onClose } tertiary>
					{ __( 'Cancel', 'google-site-kit' ) }
				</Button>

				<FeatureCTA
					gaEventCategory={ `${ viewContext }_feature-detail-panel` }
					slug={ feature.slug }
					onSetupComplete={ onSetupComplete }
				/>
			</div>
		</footer>
	);
};

export default PanelFooter;
