/**
 * Badge component.
 *
 * Site Kit by Google, Copyright 2021 Google LLC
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
import { ComponentPropsWithoutRef } from 'react';

/**
 * WordPress dependencies
 */
import { forwardRef } from '@wordpress/element';

/**
 * Internal dependencies
 */
import Typography from '@/js/components/Typography';
import {
	SIZE_LARGE,
	SIZE_MEDIUM,
	SIZE_SMALL,
	TYPE_LABEL,
	TypographySize,
} from '@/js/components/Typography/constants';
import { BADGE_SIZES, BADGE_VARIANTS } from './constants';

const TYPOGRAPHY_SIZES: Record< BADGE_SIZES, TypographySize > = {
	[ BADGE_SIZES.SMALL ]: SIZE_SMALL,
	[ BADGE_SIZES.MEDIUM ]: SIZE_MEDIUM,
	[ BADGE_SIZES.LARGE ]: SIZE_LARGE,
};

export interface BadgeProps extends ComponentPropsWithoutRef< 'span' > {
	label: string;
	hasLeftSpacing?: boolean;
	size?: BADGE_SIZES;
	variant?: BADGE_VARIANTS;
}

const Badge = forwardRef< HTMLSpanElement, BadgeProps >(
	(
		{
			label,
			className,
			hasLeftSpacing = false,
			size = BADGE_SIZES.SMALL,
			variant,
			...props
		},
		ref
	) => (
		<Typography
			{ ...props }
			className={ classnames(
				'googlesitekit-badge',
				`googlesitekit-badge--${ size }`,
				variant && `googlesitekit-badge--${ variant }`,
				className,
				{
					'googlesitekit-badge--has-left-spacing': hasLeftSpacing,
				}
			) }
			ref={ ref }
			size={ TYPOGRAPHY_SIZES[ size ] }
			type={ TYPE_LABEL }
		>
			{ label }
		</Typography>
	)
);

Badge.displayName = 'Badge';

export default Badge;
