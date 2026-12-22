/**
 * Traffic Overview TrafficOverTimeHeading component.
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
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import Typography from '@/js/components/Typography';
import { SIZE_MEDIUM, TYPE_TITLE } from '@/js/components/Typography/constants';

/**
 * Renders the "Traffic over time" heading at the top of the typical traffic
 * view's summary, above its notices and its visitor figures, on every
 * dashboard and in every state of the view.
 *
 * @since 1.194.0
 *
 * @return {Element} The heading.
 */
const TrafficOverTimeHeading: FC = () => (
	<Typography
		as="h3"
		type={ TYPE_TITLE }
		size={ SIZE_MEDIUM }
		className="googlesitekit-traffic-overview__summary-heading"
	>
		{ __( 'Traffic over time', 'google-site-kit' ) }
	</Typography>
);

export default TrafficOverTimeHeading;
