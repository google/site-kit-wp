/**
 * Reader Revenue Manager express setup CTA edit link.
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
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import ExpressSetupStepLink, {
	type ExpressSetupStepLinkProps,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupStepLink';
import PublisherCenterLink from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/PublisherCenterLink';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import { CallToActionType } from '@/js/modules/reader-revenue-manager/datastore/cta-types';

// eslint-disable-next-line sitekit/acronym-case
interface CTAEditLinkProps extends ExpressSetupStepLinkProps {
	ctaID?: string;
	ctaType?: CallToActionType;
}

// eslint-disable-next-line sitekit/acronym-case
const CTAEditLink: FC< CTAEditLinkProps > = ( {
	ctaID,
	ctaType,
	...props
} ) => {
	const ctaEditLinkURL = useSelect(
		( select: Select ) =>
			ctaID
				? select( MODULES_READER_REVENUE_MANAGER ).getCTAEditLinkURL(
						ctaID,
						ctaType
				  )
				: undefined,
		[ ctaID, ctaType ]
	);

	if ( ! ctaID ) {
		return <PublisherCenterLink { ...props } />;
	}

	return (
		<ExpressSetupStepLink { ...props } href={ ctaEditLinkURL } external />
	);
};

export default CTAEditLink;
