/**
 * Tag Manager TrackingOverlapNotice component.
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
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import Link from '@/js/components/Link';
import Notice from '@/js/components/Notice';
import { NOTICE_TYPES } from '@/js/components/Notice/constants';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { MODULES_TAGMANAGER } from '@/js/modules/tagmanager/datastore/constants';

const TrackingOverlapNotice: FC = () => {
	const hasTrackingOverlap = useSelect(
		( select: Select ) =>
			select( MODULES_TAGMANAGER ).hasCurrentContainerTrackingOverlap(),
		[]
	) as boolean | undefined;
	const learnMoreURL = useSelect(
		( select: Select ) =>
			select( CORE_SITE ).getDocumentationLinkURL(
				'tag-manager-tracking-overlap'
			),
		[]
	) as string;

	if ( hasTrackingOverlap !== true ) {
		return null;
	}

	return (
		<Notice
			className="googlesitekit-notice--bottom-margin googlesitekit-tagmanager-tracking-overlap-notice"
			type={ NOTICE_TYPES.WARNING }
			title={ __(
				'Avoid tracking the same events twice',
				'google-site-kit'
			) }
			description={ createInterpolateElement(
				__(
					'Your Tag Manager container sends data that Site Kit may already send, such as Google Analytics page views or events like purchases and form submissions. This can cause some tags to count the same action twice. Track each event in either Site Kit or Tag Manager, not both. <a>Learn more</a>',
					'google-site-kit'
				),
				{
					a: <Link href={ learnMoreURL } external />,
				}
			) }
		/>
	);
};

export default TrackingOverlapNotice;
