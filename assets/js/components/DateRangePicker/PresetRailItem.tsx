/**
 * PresetRailItem component.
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
 * Internal dependencies
 */
import Typography from '@/js/components/Typography';

export interface PresetRailItemProps {
	id?: string;
	label: string;
	isActive: boolean;
	onClick?: () => void;
}

const PresetRailItem: FC< PresetRailItemProps > = ( {
	id,
	label,
	isActive,
	onClick,
} ) => {
	const className = classnames(
		'googlesitekit-date-range-picker__rail-item',
		{
			'googlesitekit-date-range-picker__rail-item--active': isActive,
			'googlesitekit-date-range-picker__rail-item--static': ! onClick,
		}
	);

	const content = (
		<Typography as="span" type="label" size="medium">
			{ label }
		</Typography>
	);

	if ( ! onClick ) {
		return (
			<div
				id={ id }
				className={ className }
				aria-current={ isActive ? 'true' : undefined }
			>
				{ content }
			</div>
		);
	}

	return (
		<button
			id={ id }
			type="button"
			className={ className }
			aria-current={ isActive ? 'true' : undefined }
			onClick={ onClick }
		>
			{ content }
		</button>
	);
};

export default PresetRailItem;
