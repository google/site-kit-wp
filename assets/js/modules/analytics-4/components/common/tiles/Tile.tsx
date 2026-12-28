/**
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
import { FC, ReactNode } from 'react';

/**
 * WordPress dependencies
 */
import { Fragment } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import ChangeBadge from '@/js/components/ChangeBadge';
import PreviewBlock from '@/js/components/PreviewBlock';
import ReportError from '@/js/components/ReportError';
import { SIZE_SMALL } from '@/js/components/Typography/constants';
import P from '@/js/components/Typography/P';
import { selectSiteGoalsDateRangeDays } from '@/js/modules/analytics-4/components/site-goals/utils/dateRange';
import { numFmt } from '@/js/util';
import TileShell from './TileShell';

export interface TileProps {
	className?: string;
	title: string;
	subtitle: string;
	infoTooltip?: ReactNode;
	currentValue: number;
	previousValue: number;
	loading?: boolean;
	error?: unknown;
	format: {
		style: 'percent' | 'decimal';
		signDisplay?: 'never' | 'always';
		maximumFractionDigits?: number;
	};
	primary?: boolean;
}

export const Tile: FC< TileProps > = ( {
	className,
	title,
	subtitle,
	infoTooltip,
	currentValue,
	previousValue,
	loading = false,
	error,
	format,
	primary,
} ) => {
	const comparisonDays = useSelect(
		( select: Select ) => selectSiteGoalsDateRangeDays( select ),
		[]
	);

	return (
		<TileShell
			baseClassName="googlesitekit-site-goals-tile"
			className={ classnames( className, {
				'googlesitekit-site-goals-tile--primary': primary,
				'googlesitekit-site-goals-tile--primary__positive':
					primary && currentValue > previousValue,
				'googlesitekit-site-goals-tile--primary__negative':
					primary && currentValue < previousValue,
				'googlesitekit-site-goals-tile--primary__neutral':
					primary &&
					currentValue === previousValue &&
					previousValue !== 0,
			} ) }
			title={ title }
			infoTooltip={ infoTooltip }
		>
			{ loading && (
				<div className="googlesitekit-site-goals-tile__loading">
					<PreviewBlock width="100%" height="24px" />
					<PreviewBlock width="100%" height="16px" />
				</div>
			) }

			{ ! loading && !! error && (
				<div className="googlesitekit-site-goals-tile__error">
					<ReportError moduleSlug="analytics-4" error={ error } />
				</div>
			) }

			{ ! loading && ! error && (
				<Fragment>
					<div className="googlesitekit-site-goals-tile__metric-container">
						<div className="googlesitekit-site-goals-tile__metric">
							{ numFmt( currentValue, format ) }
						</div>
						<P
							className="googlesitekit-site-goals-tile__subtext"
							size={ SIZE_SMALL }
						>
							{ subtitle }
						</P>
					</div>
					{ previousValue !== 0 && (
						<div className="googlesitekit-site-goals-tile__change-container">
							<ChangeBadge
								previousValue={ previousValue }
								currentValue={ currentValue }
								zeroChangeLabel={ __(
									'No change',
									'google-site-kit'
								) }
							/>
							{ comparisonDays && (
								<P
									className="googlesitekit-site-goals-tile__comparison-label"
									size={ SIZE_SMALL }
								>
									{ sprintf(
										/* translators: %d: number of days in the comparison period */
										__(
											'Vs. prev. %d days',
											'google-site-kit'
										),
										comparisonDays
									) }
								</P>
							) }
						</div>
					) }
				</Fragment>
			) }
		</TileShell>
	);
};
