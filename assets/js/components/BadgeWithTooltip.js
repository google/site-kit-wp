/**
 * BadgeWithTooltip component.
 *
 * Site Kit by Google, Copyright 2024 Google LLC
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
import classNames from 'classnames';
import PropTypes from 'prop-types';

/**
 * Internal dependencies
 */
import { BADGE_VARIANTS } from './Badge/constants';
import InfoTooltip from './InfoTooltip';
import Typography from './Typography';
import { SIZE_SMALL, TYPE_LABEL } from './Typography/constants';

export default function BadgeWithTooltip( {
	className = '',
	label,
	onTooltipOpen,
	tooltipTitle,
	variant = BADGE_VARIANTS.WARNING,
} ) {
	return (
		<Typography
			className={ classNames(
				'googlesitekit-badge-with-tooltip',
				'googlesitekit-badge',
				`googlesitekit-badge--${ variant }`,
				className
			) }
			size={ SIZE_SMALL }
			type={ TYPE_LABEL }
		>
			{ label }
			{ tooltipTitle && (
				<InfoTooltip onOpen={ onTooltipOpen } title={ tooltipTitle } />
			) }
		</Typography>
	);
}

BadgeWithTooltip.propTypes = {
	onTooltipOpen: PropTypes.func,
	tooltipTitle: PropTypes.node,
	className: PropTypes.string,
	label: PropTypes.node.isRequired,
	variant: PropTypes.oneOf( Object.values( BADGE_VARIANTS ) ),
};
