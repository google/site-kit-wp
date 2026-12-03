/**
 * FeatureSetupRequirementsNotice component.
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

/**
 * WordPress dependencies
 */
import { createInterpolateElement } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import Link from '@/js/components/Link';
import Notice from '@/js/components/Notice';
import {
	NOTICE_TYPES,
	NOTICE_VARIANTS,
} from '@/js/components/Notice/constants';
import { CORE_FEATURE_DISCOVERY } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import { Feature } from '@/js/googlesitekit/datastore/feature-discovery/types';
import { getFeatureSetupModuleSlug } from '@/js/googlesitekit/datastore/feature-discovery/utils';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { ERROR_CODE_ADBLOCKER_ACTIVE } from '@/js/googlesitekit/datastore/user/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';

interface CheckRequirementsError {
	code: string;
	message: string;
}

export interface FeatureSetupRequirementsNoticeProps {
	slug: string;
	className?: string;
	type?: NOTICE_TYPES;
	variant?: NOTICE_VARIANTS;
	hideIcon?: boolean;
}

const FeatureSetupRequirementsNotice: FC<
	FeatureSetupRequirementsNoticeProps
> = ( { slug, className, type, variant, hideIcon } ) => {
	const feature = useSelect(
		( select: Select ): Feature | null =>
			select( CORE_FEATURE_DISCOVERY ).getFeature( slug ),
		[ slug ]
	);

	const moduleSlug = getFeatureSetupModuleSlug( feature );

	const error = useSelect(
		( select: Select ): CheckRequirementsError | null =>
			moduleSlug
				? select( CORE_MODULES ).getCheckRequirementsError( moduleSlug )
				: null,
		[ moduleSlug ]
	);

	const isAdBlockerError = error?.code === ERROR_CODE_ADBLOCKER_ACTIVE;

	// The same help page that the "Get help" link in the module's ad blocker
	// warning opens in Settings.
	const learnMoreURL = useSelect(
		( select: Select ): string | undefined =>
			isAdBlockerError
				? select( CORE_SITE ).getDocumentationLinkURL(
						`${ moduleSlug }-ad-blocker-detected`
				  )
				: undefined,
		[ isAdBlockerError, moduleSlug ]
	);

	if ( ! error ) {
		return null;
	}

	const description = isAdBlockerError
		? createInterpolateElement(
				sprintf(
					/* translators: 1: The ad blocker warning message. 2: "Learn more" text. */
					__( '%1$s. <Link>%2$s</Link>', 'google-site-kit' ),
					error.message,
					__( 'Learn more', 'google-site-kit' )
				),
				{
					Link: (
						<Link
							href={ learnMoreURL }
							external
							hideExternalIndicator
						/>
					),
				}
		  )
		: error.message;

	return (
		<Notice
			className={ className }
			description={ description }
			type={ type }
			variant={ variant }
			hideIcon={ hideIcon }
		/>
	);
};

export default FeatureSetupRequirementsNotice;
