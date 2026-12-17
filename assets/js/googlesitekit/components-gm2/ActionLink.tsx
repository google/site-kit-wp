/**
 * ActionLink component.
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
import {
	AnchorHTMLAttributes,
	ButtonHTMLAttributes,
	ElementType,
	FC,
	ReactNode,
	RefAttributes,
} from 'react';

/**
 * WordPress dependencies
 */
import { forwardRef } from '@wordpress/element';

/**
 * Internal dependencies
 */
import Typography from '@/js/components/Typography';
import {
	SIZE_MEDIUM,
	SIZE_SMALL,
	TYPE_LABEL,
} from '@/js/components/Typography/constants';
import CircularProgress from '@/js/googlesitekit/components-gm2/CircularProgress';

export type ActionLinkVariant = 'destructive';

export type ActionLinkSize = 'small' | 'medium';

export type ActionLinkIconPosition = 'start' | 'end';

interface ActionLinkOwnProps {
	icon?: ReactNode;
	iconPosition?: ActionLinkIconPosition;
	isSaving?: boolean;
	size?: ActionLinkSize;
	spinnerPosition?: ActionLinkIconPosition;
	variant?: ActionLinkVariant;
}

export type ActionLinkAnchorProps = ActionLinkOwnProps &
	AnchorHTMLAttributes< HTMLAnchorElement > & { href: string };

export type ActionLinkButtonProps = ActionLinkOwnProps &
	ButtonHTMLAttributes< HTMLButtonElement > & { href?: never };

export type ActionLinkProps = ActionLinkButtonProps | ActionLinkAnchorProps;

type ActionLinkElement = HTMLButtonElement | HTMLAnchorElement;

const spinner = <CircularProgress color="inherit" size="1em" />;

const ActionLink: FC< ActionLinkProps & RefAttributes< ActionLinkElement > > =
	forwardRef< ActionLinkElement, ActionLinkProps >(
		(
			{
				children,
				className,
				icon,
				iconPosition = 'start',
				isSaving = false,
				size,
				spinnerPosition = 'end',
				variant,
				...props
			},
			ref
		) => {
			const isLink = !! props.href;

			const Tag = ( isLink ? 'a' : 'button' ) as ElementType;

			return (
				<Tag
					className={ classnames(
						'mdc-button',
						'mdc-button--action-link',
						className,
						{
							[ `mdc-button--${ variant }-link` ]: variant,
							[ `mdc-button--${ size }-link` ]: size,
						}
					) }
					ref={ ref }
					type={ isLink ? undefined : 'button' }
					{ ...props }
				>
					<Typography
						className="mdc-button__label"
						type={ TYPE_LABEL }
						size={ size === 'small' ? SIZE_SMALL : SIZE_MEDIUM }
					>
						{ isSaving && spinnerPosition === 'start' && spinner }
						{ iconPosition === 'start' && icon }
						{ children }
						{ iconPosition === 'end' && icon }
						{ isSaving && spinnerPosition === 'end' && spinner }
					</Typography>
				</Tag>
			);
		}
	);

export default ActionLink;
