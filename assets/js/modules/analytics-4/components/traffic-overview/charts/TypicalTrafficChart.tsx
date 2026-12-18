/**
 * Typical Traffic Overview chart.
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
import { FC, useMemo, useRef } from 'react';

/**
 * WordPress dependencies
 */
import { useInstanceId } from '@wordpress/compose';
import { Fragment } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import GoogleChart from '@/js/components/GoogleChart';
import VisuallyHidden from '@/js/components/VisuallyHidden';
import { useTypicalTrafficDateRange } from '@/js/modules/analytics-4/components/traffic-overview/hooks/useTypicalTrafficDateRange';
import {
	PUBLISHED_POST_COLOR,
	PublishedPostsGroup,
	TYPICAL_TRAFFIC_CHART_OPTIONS,
	getPropertyCreatedDateMarkers,
	getPropertyCreatedMarkerDate,
	getTrafficLegendItem,
	getTypicalTrafficChartData,
	getTypicalTrafficLegendItem,
} from '@/js/modules/analytics-4/components/traffic-overview/utils';
import { MODULES_ANALYTICS_4 } from '@/js/modules/analytics-4/datastore/constants';
import { BenchmarkingDailyTrafficRow } from '@/js/modules/analytics-4/utils/benchmarking/types';
import { getPropertyCreateDate } from '@/js/modules/analytics-4/utils/property-create-date';
import { getDateString, getLocale, numFmt } from '@/js/util';
import PropertyCreatedScreenReaderText from './PropertyCreatedScreenReaderText';
import PublishedPostCounts, {
	PublishedPostCountsHandle,
} from './PublishedPostCounts';
import PublishedPostDots, {
	PublishedPostDot,
	PublishedPostDotsHandle,
} from './PublishedPostDots';
import PublishedPostsScreenReaderText from './PublishedPostsScreenReaderText';
import PublishedPostTooltip, {
	PublishedPostTooltipGroup,
	PublishedPostTooltipHandle,
} from './PublishedPostTooltip';
import TypicalChartLegend, {
	TypicalChartLegendItem,
} from './TypicalChartLegend';

/** What Google Charts reports when the pointer moves onto or off a day. */
interface ChartMouseEvent {
	/** The day's row in the chart table, which has one row for each day the chart plots. */
	row: number | null;
}

/** The chart that reported a mouse event, as `GoogleChart` passes it. */
interface ChartEventContext {
	chartWrapper: {
		getChart: () => {
			getChartLayoutInterface: () => {
				getXLocation: ( value: Date ) => number;
				getYLocation: ( value: number, axisIndex?: number ) => number;
			};
		};
	};
}

export interface TypicalTrafficChartProps {
	/** The visits on each day of the selected range, oldest first. The bounds on each day's row are its typical range, which the chart draws as a band behind the line. The band covers the whole range or none of it, so the chart leaves it out when a day has null bounds. */
	dailyTraffic?: BenchmarkingDailyTrafficRow[];
	/** Whether the daily traffic has arrived. */
	loaded?: boolean;
	/** Whether the panel shows its gathering-data state, while the Analytics property is gathering data. There are no visits to plot then, so once the daily traffic has arrived, the chart leaves its place empty, as tall as the chart and its legend. */
	gatheringData?: boolean;
	/** The groups of days of the selected range that posts were published on, each with the day its dot sits on, its post count and the posts with the most visits. The chart marks each group with a dot on the line, whose tooltip names the posts. A group with more than one post has a bigger dot, with its post count on it. */
	publishedPosts?: PublishedPostsGroup[];
	/** The number of days of traffic the band of the range's last day is fitted on, which the band's tooltip names in weeks. Without it, the band has no tooltip. */
	bandReferenceDays?: number | null;
	/** Whether the site's history reaches the same time last year, which the band's tooltip then mentions. */
	lastYearAvailable?: boolean;
}

const TypicalTrafficChart: FC< TypicalTrafficChartProps > = ( {
	dailyTraffic,
	loaded = true,
	gatheringData = false,
	publishedPosts,
	bandReferenceDays,
	lastYearAvailable,
} ) => {
	// The typical traffic view ends its ranges on the last full day.
	const {
		startDate,
		endDate,
		days: daysInRange,
	} = useTypicalTrafficDateRange();

	const propertyCreateTime = useSelect(
		( select: Select ) =>
			select( MODULES_ANALYTICS_4 ).getPropertyCreateTime(),
		[]
	);

	const dayFormatter = useMemo(
		() =>
			new Intl.DateTimeFormat( getLocale(), {
				year: 'numeric',
				month: 'long',
				day: 'numeric',
			} ),
		[]
	);

	// The tooltip keeps the hovered group in its own state, and the counts keep
	// the positions of the dots in theirs: a render of the chart here would
	// make Google Charts draw it again.
	const postTooltipRef = useRef< PublishedPostTooltipHandle >( null );
	const postCountsRef = useRef< PublishedPostCountsHandle >( null );
	const postDotsRef = useRef< PublishedPostDotsHandle >( null );

	// The button on the dot the tooltip is open over points at it.
	const postTooltipID = useInstanceId(
		TypicalTrafficChart,
		'googlesitekit-traffic-overview__post-tooltip'
	) as string;

	// While the panel gathers data, there are no visits to plot, so the chart
	// draws nothing, but keeps its place, as the design has it. It keeps its
	// placeholder until the daily traffic arrives, so the sections arrive
	// together.
	if ( loaded && gatheringData ) {
		return (
			<div className="googlesitekit-traffic-overview__chart googlesitekit-traffic-overview__chart--gathering-data" />
		);
	}

	const {
		chartData,
		days,
		ticks,
		hasVisits,
		hasTypicalTrafficRange,
		hasPublishedPosts,
	} = getTypicalTrafficChartData( {
		dailyTraffic,
		startDate,
		endDate,
		publishedPosts,
	} );

	const options = {
		...TYPICAL_TRAFFIC_CHART_OPTIONS,
		hAxis: {
			...TYPICAL_TRAFFIC_CHART_OPTIONS.hAxis,
			ticks,
			// A baseline on the last day draws the gray line along the right edge
			// of the chart area.
			baseline: days[ days.length - 1 ]?.date,
			// Without a view window, Google Charts pads the axis past the first
			// and the last day, so the line and the band would stop short of
			// the chart area's edges. The window runs from the first day the
			// chart plots to the last, so they reach both edges.
			viewWindow: {
				min: days[ 0 ]?.date,
				max: days[ days.length - 1 ]?.date,
			},
		},
		vAxis: {
			...TYPICAL_TRAFFIC_CHART_OPTIONS.vAxis,
			// With nothing above zero and no maximum, Google Charts draws a line
			// of zeros across the middle of the chart area. Otherwise, it ends
			// the axis above both the line and the typical range.
			viewWindow: {
				...TYPICAL_TRAFFIC_CHART_OPTIONS.vAxis.viewWindow,
				...( hasVisits || hasTypicalTrafficRange ? {} : { max: 100 } ),
			},
		},
	};

	const legendItems: TypicalChartLegendItem[] = [
		getTrafficLegendItem( daysInRange ),
	];

	if ( hasTypicalTrafficRange ) {
		legendItems.push(
			getTypicalTrafficLegendItem( {
				referenceDays: bandReferenceDays,
				lastYearAvailable,
			} )
		);
	}

	if ( hasPublishedPosts ) {
		legendItems.push( {
			label: __( 'Published post', 'google-site-kit' ),
			color: PUBLISHED_POST_COLOR,
			swatch: 'dot',
		} );
	}

	const propertyCreateDate = getPropertyCreateDate( propertyCreateTime );

	// `GoogleChart` draws a marker only for a day inside the selected range.
	// The screen-reader sentence about that day follows the same rule.
	const markerDate = getPropertyCreatedMarkerDate(
		propertyCreateDate,
		startDate,
		endDate
	);

	function handleChartMouseOver(
		{ row }: ChartMouseEvent,
		{ chartWrapper }: ChartEventContext
	) {
		const day = row === null ? undefined : days[ row ];

		if ( ! day?.publishedPosts?.posts.length ) {
			postTooltipRef.current?.hide();
			return;
		}

		const chartLayout = chartWrapper.getChart().getChartLayoutInterface();

		postTooltipRef.current?.show( {
			posts: day.publishedPosts.posts,
			postCount: day.publishedPosts.postCount,
			startDate: day.publishedPosts.startDate,
			x: chartLayout.getXLocation( day.date ),
			// The line plots against the second value axis.
			y: chartLayout.getYLocation( day.visits, 1 ),
		} );
	}

	// Google Charts draws a dot without text on it, and that the keyboard
	// can't reach, so once the chart is drawn, the count of each group with
	// more than one post is placed on its dot, and a button that opens its
	// tooltip on the dot of each group. The chart is drawn again when its size
	// changes, which moves the dots.
	function handleChartReady( { chartWrapper }: ChartEventContext ) {
		const chartLayout = chartWrapper.getChart().getChartLayoutInterface();

		const dots: PublishedPostDot[] = days.flatMap(
			( { date, visits, publishedPosts: group } ) =>
				group?.posts.length
					? {
							group: {
								posts: group.posts,
								postCount: group.postCount,
								startDate: group.startDate,
								x: chartLayout.getXLocation( date ),
								// The line plots against the second value axis.
								y: chartLayout.getYLocation( visits, 1 ),
							},
							endDate: group.endDate,
					  }
					: []
		);

		postCountsRef.current?.show(
			dots.flatMap( ( { group: { postCount, x, y } } ) =>
				postCount > 1 ? { postCount, x, y } : []
			)
		);
		postDotsRef.current?.show( dots );
	}

	function handlePostDotOpen(
		group: PublishedPostTooltipGroup,
		button: HTMLButtonElement
	) {
		postTooltipRef.current?.show( group, { returnFocusTo: button } );
	}

	// A dot that loses the focus to its open tooltip keeps it open, since the
	// tooltip takes the focus before the close starts.
	function handlePostDotBlur() {
		postTooltipRef.current?.hide();
	}

	// Tab from the last post of a tooltip the keyboard opened moves on to the
	// next dot, rather than skip the dots after its own.
	function getNextPostDot( dot: HTMLButtonElement ) {
		return postDotsRef.current?.getNext( dot );
	}

	// The button on the dot the tooltip is open over tells screen readers that
	// its dialog is open, whether the keyboard or the pointer opened it.
	function handlePostTooltipGroupChange(
		group: PublishedPostTooltipGroup | null
	) {
		postDotsRef.current?.setOpenGroup( group );
	}

	function handleChartMouseOut() {
		postTooltipRef.current?.hide();
	}

	return (
		<div className="googlesitekit-traffic-overview__chart">
			<GoogleChart
				chartType="LineChart"
				data={ chartData }
				dateMarkers={ getPropertyCreatedDateMarkers( markerDate ) }
				// The chart plots the typical traffic view's range, which
				// ends on the last full day.
				startDate={ startDate }
				endDate={ endDate }
				height="256px"
				loaded={ loaded }
				loadingHeight="276px"
				onMouseOver={
					hasPublishedPosts ? handleChartMouseOver : undefined
				}
				onMouseOut={
					hasPublishedPosts ? handleChartMouseOut : undefined
				}
				onReady={ hasPublishedPosts ? handleChartReady : undefined }
				options={ options }
				width="100%"
			>
				{ hasPublishedPosts && (
					<Fragment>
						<PublishedPostCounts
							// Another range starts without counts, until the
							// chart draws its dots.
							key={ `${ startDate }:${ endDate }` }
							ref={ postCountsRef }
						/>
						<PublishedPostDots
							// Another range starts without buttons, until the
							// chart draws its dots.
							key={ `dots-${ startDate }:${ endDate }` }
							ref={ postDotsRef }
							tooltipID={ postTooltipID }
							onOpen={ handlePostDotOpen }
							onBlur={ handlePostDotBlur }
						/>
						<PublishedPostTooltip
							ref={ postTooltipRef }
							id={ postTooltipID }
							getNextDot={ getNextPostDot }
							onGroupChange={ handlePostTooltipGroupChange }
						/>
					</Fragment>
				) }
			</GoogleChart>
			{ loaded && <TypicalChartLegend items={ legendItems } /> }
			{ loaded &&
				days.map(
					( {
						date,
						visits,
						typicalRange,
						publishedPosts: group,
					} ) => (
						<Fragment key={ getDateString( date ) }>
							<VisuallyHidden>
								{ typicalRange
									? sprintf(
											/* translators: 1: a day, such as "January 15, 2025". 2: the visits on that day, such as "1.2K". 3: the fewest visits that are typical for that day. 4: the most visits that are typical for that day */
											_n(
												'%1$s: %2$s visit, typical range %3$s to %4$s',
												'%1$s: %2$s visits, typical range %3$s to %4$s',
												visits,
												'google-site-kit'
											),
											dayFormatter.format( date ),
											numFmt( visits ),
											numFmt( typicalRange.min ),
											numFmt( typicalRange.max )
									  )
									: sprintf(
											/* translators: 1: a day, such as "January 15, 2025". 2: the visits on that day, such as "1.2K" */
											_n(
												'%1$s: %2$s visit',
												'%1$s: %2$s visits',
												visits,
												'google-site-kit'
											),
											dayFormatter.format( date ),
											numFmt( visits )
									  ) }
							</VisuallyHidden>
							{ group && (
								<PublishedPostsScreenReaderText
									group={ group }
								/>
							) }
						</Fragment>
					)
				) }
			{ loaded && markerDate && (
				<PropertyCreatedScreenReaderText date={ markerDate } />
			) }
		</div>
	);
};

export default TypicalTrafficChart;
