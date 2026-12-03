/**
 * KeyFactors tests.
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
 * Internal dependencies
 */
import { preventNavigation } from '@/js/event-providers/content-events/test-utils';
import {
	VIEW_CONTEXT_MAIN_DASHBOARD,
	VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY,
} from '@/js/googlesitekit/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import {
	benchmarkingInsightFeedbackEndpoint,
	provideTrafficFeedback,
} from '@/js/modules/analytics-4/components/traffic-overview/test-utils';
import { benchmarkingInsight } from '@/js/modules/analytics-4/datastore/__factories__/benchmarking';
import { BenchmarkingKeyFactor } from '@/js/modules/analytics-4/utils/benchmarking/types';
import * as tracking from '@/js/util/tracking';
import { mockLocation } from '@tests/js/mock-browser-utils';
import { feedbackEndpoint } from '@tests/js/mock-feedback-endpoint';
import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from '@tests/js/test-utils';
import { createTestRegistry, provideSiteInfo } from '@tests/js/utils';
import KeyFactors, { KeyFactorsProps } from './KeyFactors';

const REFERENCE_SITE_URL = 'https://example.com';

const REFERRAL: BenchmarkingKeyFactor = {
	kind: 'CHANNEL',
	label: 'Referral',
	current: 545,
	previous: 180,
	sharePct: 52.4,
	attributes: [
		{
			kind: 'LANDING_PAGE',
			label: '/ice-cream-is-good-for-your-health/',
			current: 46,
			previous: 30,
			sharePct: 12.9,
		},
		{
			kind: 'REFERRING_SITE',
			label: 'facebook.com',
			current: 92,
			previous: 60,
			sharePct: 25.8,
		},
	],
};

const ORGANIC_SEARCH: BenchmarkingKeyFactor = {
	kind: 'CHANNEL',
	label: 'Organic Search',
	current: 100,
	previous: 400,
	sharePct: 100,
	attributes: [
		{
			kind: 'SEARCH_KEYWORD',
			label: 'healthy ice cream types',
			current: 17,
			previous: 20,
			sharePct: 14.3,
		},
	],
};

const HOMEPAGE: BenchmarkingKeyFactor = {
	kind: 'CONTENT',
	label: '/',
	current: 610,
	previous: 220,
	sharePct: 41.3,
	attributes: [
		{
			kind: 'TRAFFIC_CHANNEL',
			label: 'Direct',
			current: 180,
			previous: 110,
			sharePct: 32.1,
		},
	],
};

const INSIGHT =
	'Referral traffic from **substack.com** is up most, mainly to **“Ice cream is good for your health”**';

/**
 * The cards of a steady period: the channels with the most visits, each with
 * its share of the site's visits, whose visits changed by one visit each.
 */
const STEADY_KEY_FACTORS: BenchmarkingKeyFactor[] = [
	{
		kind: 'CHANNEL',
		label: 'Organic Search',
		current: 401,
		previous: 400,
		sharePct: 45.2,
		attributes: [],
	},
	{
		kind: 'CHANNEL',
		label: 'Direct',
		current: 299,
		previous: 300,
		sharePct: 33.7,
		attributes: [],
	},
];

/**
 * Renders the section with the cards of `REFERRAL` and `ORGANIC_SEARCH` and
 * the site's URL, over 28 days, unless the props say otherwise. The registry
 * has the site info, whose admin URL a landing page's link is built on, what
 * the thumbs of the cards and of the insight need to send a vote, and
 * `2025-02-05` as today.
 *
 * @since n.e.x.t
 *
 * @param {Object} [props]       Optional. The props to render the section with in place of the defaults.
 * @param {string} [viewContext] Optional. The view context to render the section in.
 * @return {Object} The render result.
 */
function renderKeyFactors(
	props: Partial< KeyFactorsProps > = {},
	viewContext?: string
) {
	const registry = createTestRegistry();
	provideSiteInfo( registry );
	provideTrafficFeedback( registry );
	registry.dispatch( CORE_USER ).setReferenceDate( '2025-02-05' );

	return render(
		<KeyFactors
			keyFactors={ [ REFERRAL, ORGANIC_SEARCH ] }
			daysInSelectedRange={ 28 }
			referenceSiteURL={ REFERENCE_SITE_URL }
			{ ...props }
		/>,
		{ registry, viewContext }
	);
}

/**
 * Reads the attributes of a card: the title of each, then its value and change,
 * then what its change is a share of, when it says.
 *
 * @since n.e.x.t
 *
 * @param {Element} card The card's element.
 * @return {Array} One list of texts per attribute, in order.
 */
function getAttributeTexts( card: Element ) {
	// The testing library gives `dt` and `dd` no role, so they are read by tag.
	return Array.from(
		card.querySelectorAll(
			'.googlesitekit-traffic-overview__key-factor-attribute'
		)
	).map( ( attribute ) =>
		Array.from( attribute.querySelectorAll( 'dt, dd' ) ).map(
			( term ) => term.textContent
		)
	);
}

describe( 'KeyFactors', () => {
	it.each( [
		[ 28, 'Biggest traffic shifts vs. the previous 28 days' ],
		[ 1, 'Biggest traffic shifts vs. the previous 1 day' ],
	] )(
		'should name the section after the %d days of the selected date range',
		( daysInSelectedRange, heading ) => {
			const { getByRole } = renderKeyFactors( { daysInSelectedRange } );

			expect(
				getByRole( 'heading', { level: 3, name: heading } )
			).toBeInTheDocument();
			expect(
				getByRole( 'region', { name: heading } )
			).toBeInTheDocument();
		}
	);

	it( 'should show the tooltip text and a "Learn more" link to the section\'s support page when the info icon is hovered', async () => {
		const { getByRole } = renderKeyFactors();

		fireEvent.mouseOver(
			getByRole( 'button', {
				name: /Shows what changed most compared with the previous period/,
			} )
		);

		// The popup renders outside the section, at the end of the document.
		await waitFor( () => {
			expect(
				document.querySelector( '.googlesitekit-info-tooltip__content' )
			).toHaveTextContent(
				'Shows what changed most compared with the previous period. Learn more'
			);
		} );

		const learnMoreLink = screen.getByRole( 'link', {
			name: 'Learn more (opens in a new tab)',
		} );

		expect( learnMoreLink ).toHaveAttribute(
			'href',
			'https://sitekit.withgoogle.com/support/?doc=typical-traffic-shifts'
		);
		expect( learnMoreLink ).toHaveAttribute( 'target', '_blank' );
	} );

	it( 'should render a card for each key factor, named after its driver, with the change in its visits', () => {
		const { getByRole } = renderKeyFactors();

		const referral = getByRole( 'region', { name: 'Referral' } );
		const organicSearch = getByRole( 'region', {
			name: 'Organic Search',
		} );

		expect(
			within( referral ).getByRole( 'heading', { level: 4 } )
		).toHaveTextContent( 'Referral' );
		expect( within( referral ).getByText( '+365 visits' ) ).toHaveClass(
			'googlesitekit-traffic-overview__key-factor-change-badge'
		);
		expect(
			within( organicSearch ).getByText( '-300 visits' )
		).toHaveClass(
			'googlesitekit-traffic-overview__key-factor-change-badge'
		);
	} );

	it( 'should name the card of the site’s homepage "Homepage" in place of its path, `/`', () => {
		const { getByRole, queryByText } = renderKeyFactors( {
			keyFactors: [ HOMEPAGE ],
		} );

		const homepage = getByRole( 'region', { name: 'Homepage' } );

		expect(
			within( homepage ).getByRole( 'heading', {
				level: 4,
				name: 'Homepage',
			} )
		).toBeInTheDocument();
		expect(
			within( homepage ).getByText( 'Top changes' )
		).toBeInTheDocument();
		expect( queryByText( '/' ) ).not.toBeInTheDocument();
	} );

	it( 'should name the card of any other landing page by its path', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{ ...HOMEPAGE, label: '/ice-cream-is-good-for-your-health/' },
			],
		} );

		expect(
			getByRole( 'heading', {
				level: 4,
				name: '/ice-cream-is-good-for-your-health/',
			} )
		).toBeInTheDocument();
	} );

	it( 'should name the card of a driver that is not a landing page as the response does, even when that name is `/`', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{
					...ORGANIC_SEARCH,
					kind: 'SEARCH_KEYWORD',
					label: '/',
					attributes: [],
				},
				REFERRAL,
			],
		} );

		expect(
			getByRole( 'heading', { level: 4, name: '/' } )
		).toBeInTheDocument();
	} );

	it( 'should render the cards in the order the key factors are given', () => {
		const { getAllByRole } = renderKeyFactors( {
			keyFactors: [ ORGANIC_SEARCH, REFERRAL ],
		} );

		expect(
			getAllByRole( 'heading', { level: 4 } ).map(
				( heading ) => heading.textContent
			)
		).toEqual( [ 'Organic Search', 'Referral' ] );
	} );

	it( 'should mark the badge of a driver whose visits dropped as negative, and only that badge', () => {
		const { getByText } = renderKeyFactors();

		expect( getByText( '-300 visits' ) ).toHaveClass(
			'googlesitekit-traffic-overview__key-factor-change-badge--negative'
		);
		expect( getByText( '+365 visits' ) ).not.toHaveClass(
			'googlesitekit-traffic-overview__key-factor-change-badge--negative'
		);
	} );

	it( 'should list the attributes of a card under "Top changes", each with the title of its kind, its value and the change in its visits', () => {
		const { getByRole } = renderKeyFactors();

		const referral = getByRole( 'region', { name: 'Referral' } );
		const attributes = Array.from(
			referral.querySelectorAll(
				'.googlesitekit-traffic-overview__key-factor-attribute'
			)
		);

		// The card's title names the driver, so the heading doesn't repeat it.
		expect( within( referral ).getByText( 'Top changes' ) ).toHaveClass(
			'googlesitekit-traffic-overview__key-factor-attributes-heading'
		);
		expect(
			within( referral ).queryByText( /Top changes within/ )
		).not.toBeInTheDocument();
		// The testing library gives `dt` no role, so the pairs are read by tag.
		expect(
			attributes.map( ( attribute ) => [
				attribute.querySelector( 'dt' )?.textContent,
				attribute.querySelector( 'dd' )?.textContent,
			] )
		).toEqual( [
			[ 'Landing page', '/ice-cream-is-good-for-your-health/+16 visits' ],
			[ 'Referring site', 'facebook.com+32 visits' ],
		] );
	} );

	it( 'should give the change of a search keyword in clicks, since Search Console counts it in clicks rather than visits', () => {
		const { getByRole } = renderKeyFactors();

		const organicSearch = getByRole( 'region', { name: 'Organic Search' } );

		expect(
			organicSearch.querySelector(
				'.googlesitekit-traffic-overview__key-factor-attribute dd'
			)?.textContent
		).toBe( 'healthy ice cream types-3 clicks' );
	} );

	it( 'should say under each attribute what share of its card’s change it carried', () => {
		const { getByRole } = renderKeyFactors();

		expect(
			getAttributeTexts( getByRole( 'region', { name: 'Referral' } ) )
		).toEqual( [
			[
				'Landing page',
				'/ice-cream-is-good-for-your-health/+16 visits',
				'12.9% of the change',
			],
			[
				'Referring site',
				'facebook.com+32 visits',
				'25.8% of the change',
			],
		] );
	} );

	it( 'should list the two sides of a net as one row, whose line names the side that moved the other way', () => {
		// Direct gained 1,280 visits: 1,643 on desktop, less the 362 it lost
		// on mobile.
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{
					kind: 'CHANNEL',
					label: 'Direct',
					current: 3280,
					previous: 2000,
					sharePct: 64.5,
					shareBasis: 'GROSS_CHANGE',
					attributes: [
						{
							kind: 'DEVICE',
							label: 'desktop',
							current: 2643,
							previous: 1000,
							sharePct: 0,
							oversized: true,
						},
						{
							kind: 'DEVICE',
							label: 'mobile',
							current: 638,
							previous: 1000,
							sharePct: 0,
						},
					],
				},
			],
		} );

		expect(
			getAttributeTexts( getByRole( 'region', { name: 'Direct' } ) )
		).toEqual( [
			[
				'Device',
				'desktop+1,643 visits',
				'Partly offset by -362 visits from mobile',
			],
		] );
	} );

	it.each( [
		[
			'a page larger than its channel',
			{
				kind: 'LANDING_PAGE' as const,
				label: '/',
				current: 161,
				previous: 100,
			},
			57,
			[ 'Landing page', 'Homepage+61 visits', 'While other pages fell' ],
		],
		[
			'a campaign larger than its channel',
			{
				kind: 'CAMPAIGN' as const,
				label: 'spring-sale',
				current: 50,
				previous: 260,
			},
			-180,
			[
				'Campaign',
				'spring-sale-210 visits',
				'While other campaigns rose',
			],
		],
		[
			'a visitor type larger than its channel',
			{
				kind: 'USER_TYPE' as const,
				label: 'new',
				current: 215,
				previous: 100,
			},
			100,
			[
				'Visitor type',
				'new+115 visits',
				'While returning-visitor visits fell',
			],
		],
		[
			'a referring site larger than its channel',
			{
				kind: 'REFERRING_SITE' as const,
				label: 'news.example',
				current: 330,
				previous: 0,
			},
			300,
			[
				'Referring site',
				'news.example+330 visits',
				'While other sources fell',
			],
		],
	] )(
		'should say that the card’s other parts moved the other way under %s, rather than give it a share',
		( _, attribute, change, texts ) => {
			const { getByRole } = renderKeyFactors( {
				keyFactors: [
					{
						kind: 'CHANNEL',
						label: 'Referral',
						current: 1000 + change,
						previous: 1000,
						sharePct: 25,
						shareBasis: 'GROSS_CHANGE',
						attributes: [
							{ ...attribute, sharePct: 0, oversized: true },
						],
					},
				],
			} );

			expect(
				getAttributeTexts( getByRole( 'region', { name: 'Referral' } ) )
			).toEqual( [ texts ] );
		}
	);

	it( 'should give a search keyword no share line when the site’s search clicks are unknown, and say other queries moved the other way when it moved against them', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{
					...ORGANIC_SEARCH,
					attributes: [
						{
							kind: 'SEARCH_KEYWORD',
							label: 'healthy ice cream types',
							current: 17,
							previous: 20,
							sharePct: 0,
							noSearchClicks: true,
						},
					],
				},
				{
					...ORGANIC_SEARCH,
					label: 'Organic Video',
					attributes: [
						{
							kind: 'SEARCH_KEYWORD',
							label: 'ice cream recipes',
							current: 40,
							previous: 90,
							sharePct: 0,
							oversized: true,
						},
					],
				},
			],
		} );

		expect(
			getAttributeTexts(
				getByRole( 'region', { name: 'Organic Search' } )
			)
		).toEqual( [
			[ 'Search keyword', 'healthy ice cream types-3 clicks' ],
		] );
		expect(
			getAttributeTexts(
				getByRole( 'region', { name: 'Organic Video' } )
			)
		).toEqual( [
			[
				'Search keyword',
				'ice cream recipes-50 clicks',
				'While other queries rose',
			],
		] );
	} );

	it( 'should name a landing page by its title, and link it by its path', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{
					...REFERRAL,
					attributes: [
						{
							...REFERRAL.attributes[ 0 ],
							title: 'Ice cream is good for your health',
						},
					],
				},
			],
		} );

		expect(
			getAttributeTexts( getByRole( 'region', { name: 'Referral' } ) )
		).toEqual( [
			[
				'Landing page',
				'Ice cream is good for your health+16 visits',
				'12.9% of the change',
			],
		] );
		expect(
			getByRole( 'link', { name: 'Ice cream is good for your health' } )
		).toHaveAttribute(
			'href',
			'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&permaLink=https%3A%2F%2Fexample.com%2Fice-cream-is-good-for-your-health%2F'
		);
	} );

	it( 'should name a page that brought visits from several channels by its title, list the channels with their shares of its change, and name the channel’s other pages', () => {
		const { getAllByRole, getByRole } = renderKeyFactors( {
			keyFactors: [
				{
					kind: 'CONTENT',
					label: 'Ice cream is good for your health',
					url: '/ice-cream-is-good-for-your-health/',
					current: 420,
					previous: 20,
					sharePct: 57.1,
					shareBasis: 'GROSS_CHANGE',
					attributes: [
						{
							kind: 'TRAFFIC_CHANNEL',
							label: 'Direct',
							current: 260,
							previous: 10,
							sharePct: 62.5,
						},
						{
							kind: 'TRAFFIC_CHANNEL',
							label: 'Cross-network ads',
							current: 160,
							previous: 10,
							sharePct: 37.5,
						},
					],
				},
				{
					kind: 'CHANNEL',
					label: 'Direct',
					current: 1500,
					previous: 1380,
					sharePct: 17.1,
					shareBasis: 'GROSS_CHANGE',
					otherPages: true,
					attributes: [],
				},
			],
		} );

		expect(
			getAllByRole( 'heading', { level: 4 } ).map(
				( heading ) => heading.textContent
			)
		).toEqual( [
			'Ice cream is good for your health',
			'Direct (other pages)',
		] );
		expect(
			getAttributeTexts(
				getByRole( 'region', {
					name: 'Ice cream is good for your health',
				} )
			)
		).toEqual( [
			[ 'Traffic channel', 'Direct+250 visits', '62.5% of the change' ],
			[
				'Traffic channel',
				'Cross-network ads+150 visits',
				'37.5% of the change',
			],
		] );
	} );

	it( 'should name the channels the Site Kit service names in its own words, as cards and as the channel a card took the place of', () => {
		const { container, getAllByRole } = renderKeyFactors( {
			keyFactors: [
				{
					kind: 'CHANNEL',
					label: 'Unassigned',
					current: 300,
					previous: 100,
					sharePct: 40,
					shareBasis: 'GROSS_CHANGE',
					attributes: [],
				},
				{
					kind: 'CAMPAIGN',
					label: 'spring-sale',
					current: 220,
					previous: 0,
					sharePct: 73.3,
					shareBasis: 'PARENT_CHANNEL',
					parentChannel: { label: 'Cross-network ads', change: 300 },
					attributes: [],
				},
			],
		} );

		expect(
			getAllByRole( 'heading', { level: 4 } ).map(
				( heading ) => heading.textContent
			)
		).toEqual( [ 'Uncategorized traffic', 'spring-sale' ] );
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factor-share'
			)?.textContent
		).toBe( '73.3% of Cross-network ads’ +300 visits' );
	} );

	it( 'should say that an attribute carried all of its card’s change from a share of 99.5%', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{
					kind: 'CHANNEL',
					label: 'Organic Search',
					current: 705,
					previous: 900,
					sharePct: 100,
					attributes: [
						{
							kind: 'DEVICE',
							label: 'desktop',
							current: 100,
							previous: 300,
							sharePct: 100,
						},
					],
				},
			],
		} );

		expect(
			getAttributeTexts(
				getByRole( 'region', { name: 'Organic Search' } )
			)
		).toEqual( [
			[ 'Device', 'desktop-200 visits', 'All of the change' ],
		] );
	} );

	it( 'should say what share of the site’s search clicks a search keyword’s change is', () => {
		const { getByRole } = renderKeyFactors();

		expect(
			getAttributeTexts(
				getByRole( 'region', { name: 'Organic Search' } )
			)
		).toEqual( [
			[
				'Search keyword',
				'healthy ice cream types-3 clicks',
				'A change equal to 14.3% of the site’s search clicks',
			],
		] );
	} );

	it( 'should name the channel a card took the place of under its title, with the card’s share of the channel’s change', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{
					kind: 'REFERRING_SITE',
					label: 'news.example',
					current: 220,
					previous: 0,
					sharePct: 73.3,
					shareBasis: 'PARENT_CHANNEL',
					parentChannel: { label: 'Referral', change: 300 },
					attributes: [],
				},
				// A part without rows takes its channel's card only beside
				// another card.
				ORGANIC_SEARCH,
			],
		} );

		const card = getByRole( 'region', { name: 'news.example' } );

		expect(
			card.querySelector(
				'.googlesitekit-traffic-overview__key-factor-share'
			)?.textContent
		).toBe( '73.3% of Referral’s +300 visits' );
		expect( within( card ).getByText( '+220 visits' ) ).toBeInTheDocument();
	} );

	it.each( [
		[ 'whose share is of the site’s change', 'GROSS_CHANGE' as const ],
		[ 'without a share, on a flat period', undefined ],
	] )(
		'should name the channel a card %s took the place of under its title, as more than the channel’s change',
		( _, shareBasis ) => {
			const { getByRole } = renderKeyFactors( {
				keyFactors: [
					{
						kind: 'REFERRING_SITE',
						label: 'news.example',
						current: 330,
						previous: 0,
						sharePct: shareBasis ? 25.4 : 0,
						shareBasis,
						parentChannel: { label: 'Referral', change: 310 },
						attributes: [],
					},
					ORGANIC_SEARCH,
				],
			} );

			expect(
				getByRole( 'region', { name: 'news.example' } ).querySelector(
					'.googlesitekit-traffic-overview__key-factor-share'
				)?.textContent
			).toBe( 'More than Referral’s net change of +310 visits' );
		}
	);

	it( 'should show no share under the title of a card that took no channel’s place, when traffic was not steady', () => {
		const { container } = renderKeyFactors( {
			keyFactors: [ { ...REFERRAL, shareBasis: 'GROSS_CHANGE' } ],
		} );

		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factor-share'
			)
		).not.toBeInTheDocument();
	} );

	it( 'should name the card of the paid channels as one group "Paid traffic", with a row for each of its channels', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{
					kind: 'CHANNEL_GROUP',
					label: 'Paid traffic',
					current: 455,
					previous: 350,
					sharePct: 51.2,
					attributes: [
						{
							kind: 'TRAFFIC_CHANNEL',
							label: 'Paid Search',
							current: 300,
							previous: 100,
							sharePct: 65.6,
						},
						{
							kind: 'TRAFFIC_CHANNEL',
							label: 'Paid Social',
							current: 100,
							previous: 200,
							sharePct: 32.8,
						},
					],
				},
			],
		} );

		const paidTraffic = getByRole( 'region', { name: 'Paid traffic' } );

		expect(
			within( paidTraffic ).getByText( '+105 visits' )
		).toBeInTheDocument();
		expect(
			Array.from(
				paidTraffic.querySelectorAll(
					'.googlesitekit-traffic-overview__key-factor-attribute'
				)
			).map( ( attribute ) => [
				attribute.querySelector( 'dt' )?.textContent,
				attribute.querySelector( 'dd' )?.textContent,
			] )
		).toEqual( [
			[ 'Traffic channel', 'Paid Search+200 visits' ],
			[ 'Traffic channel', 'Paid Social-100 visits' ],
		] );
		// Each channel's share is of the paid channels' movement both ways,
		// not of the group's net change.
		expect( getAttributeTexts( paidTraffic ) ).toEqual( [
			[
				'Traffic channel',
				'Paid Search+200 visits',
				'65.6% of paid traffic’s movement',
			],
			[
				'Traffic channel',
				'Paid Social-100 visits',
				'32.8% of paid traffic’s movement',
			],
		] );
	} );

	it( 'should title the assistant behind an `AI Assistant` card "AI assistant"', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{
					kind: 'CHANNEL',
					label: 'AI Assistant',
					current: 110,
					previous: 10,
					sharePct: 100,
					attributes: [
						{
							kind: 'ASSISTANT',
							label: 'chatgpt.com',
							current: 85,
							previous: 5,
							sharePct: 80,
						},
					],
				},
			],
		} );

		const attribute = getByRole( 'region', {
			name: 'AI Assistant',
		} ).querySelector(
			'.googlesitekit-traffic-overview__key-factor-attribute'
		);

		expect( attribute?.querySelector( 'dt' )?.textContent ).toBe(
			'AI assistant'
		);
		expect( attribute?.querySelector( 'dd' )?.textContent ).toBe(
			'chatgpt.com+80 visits'
		);
	} );

	it( 'should link a landing page to the entity dashboard of that page on the site, in the same tab', () => {
		const { getByRole } = renderKeyFactors();

		const link = getByRole( 'link', {
			name: '/ice-cream-is-good-for-your-health/',
		} );

		expect( link ).toHaveAttribute(
			'href',
			'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&permaLink=https%3A%2F%2Fexample.com%2Fice-cream-is-good-for-your-health%2F'
		);
		expect( link ).not.toHaveAttribute( 'target' );
	} );

	it( 'should name a landing page that is the site’s homepage "Homepage", and link it to the homepage’s entity dashboard', () => {
		const { getByRole, queryByText } = renderKeyFactors( {
			keyFactors: [
				{
					...REFERRAL,
					attributes: [ { ...REFERRAL.attributes[ 0 ], label: '/' } ],
				},
			],
		} );

		expect( getByRole( 'link', { name: 'Homepage' } ) ).toHaveAttribute(
			'href',
			'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&permaLink=https%3A%2F%2Fexample.com%2F'
		);
		expect( queryByText( '/' ) ).not.toBeInTheDocument();
	} );

	it( 'should name the homepage of a site that lives under a folder "Homepage", as a card and as a landing page', () => {
		const { getByRole } = renderKeyFactors( {
			referenceSiteURL: 'https://example.com/blog',
			keyFactors: [
				{ ...HOMEPAGE, label: '/blog/' },
				{
					...REFERRAL,
					attributes: [
						{ ...REFERRAL.attributes[ 0 ], label: '/blog/' },
					],
				},
			],
		} );

		expect(
			getByRole( 'heading', { level: 4, name: 'Homepage' } )
		).toBeInTheDocument();
		expect( getByRole( 'link', { name: 'Homepage' } ) ).toHaveAttribute(
			'href',
			'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&permaLink=https%3A%2F%2Fexample.com%2Fblog%2F'
		);
	} );

	it( 'should not link a value that is not a landing page', () => {
		const { getByText, queryByRole } = renderKeyFactors();

		expect( getByText( 'facebook.com' ) ).toBeInTheDocument();
		expect(
			queryByRole( 'link', { name: /facebook\.com/ } )
		).not.toBeInTheDocument();
	} );

	it( 'should not link a landing page when the site’s URL is unknown', () => {
		const { getByText, queryByRole } = renderKeyFactors( {
			referenceSiteURL: undefined,
		} );

		expect(
			getByText( '/ice-cream-is-good-for-your-health/' )
		).toBeInTheDocument();
		expect(
			queryByRole( 'link', {
				name: /ice-cream-is-good-for-your-health/,
			} )
		).not.toBeInTheDocument();
	} );

	it( 'should leave out "Top changes", and the rail down the card, when a card has no attributes', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [ { ...REFERRAL, attributes: [] }, ORGANIC_SEARCH ],
		} );

		const referral = getByRole( 'region', { name: 'Referral' } );
		const organicSearch = getByRole( 'region', { name: 'Organic Search' } );

		expect(
			within( referral ).queryByText( 'Top changes' )
		).not.toBeInTheDocument();
		// The modifier hides the rail, which would otherwise run down the
		// empty space of the card's row beside a card with attributes.
		expect( referral ).toHaveClass(
			'googlesitekit-traffic-overview__key-factor--without-details'
		);
		expect( organicSearch ).not.toHaveClass(
			'googlesitekit-traffic-overview__key-factor--without-details'
		);
	} );

	it( 'should give a card’s title in full on hover, since a long title is cut off', () => {
		const label =
			'The complete guide to making ice cream at home without a machine';
		const { getByRole } = renderKeyFactors( {
			keyFactors: [ { ...HOMEPAGE, label }, REFERRAL ],
		} );

		expect(
			getByRole( 'heading', { level: 4, name: label } )
		).toHaveAttribute( 'title', label );
		expect(
			getByRole( 'heading', { level: 4, name: 'Referral' } )
		).toHaveAttribute( 'title', 'Referral' );
	} );

	it( 'should say that the change of a card without attributes was spread across many pages, under "Top changes", in place of the attributes', () => {
		// The card says why it has no attributes, so it shows even as the
		// only card.
		const { getByRole } = renderKeyFactors( {
			keyFactors: [
				{ ...REFERRAL, attributes: [], spreadAcrossPages: true },
			],
		} );

		const card = getByRole( 'region', { name: 'Referral' } );

		expect( within( card ).getByText( 'Top changes' ) ).toBeInTheDocument();
		// The spread is a real answer, so the card keeps its rail.
		expect( card ).not.toHaveClass(
			'googlesitekit-traffic-overview__key-factor--without-details'
		);
		expect(
			card.querySelector(
				'.googlesitekit-traffic-overview__key-factor-spread'
			)?.textContent
		).toBe( 'Spread across many pages, with none standing out' );
		expect( card.querySelector( 'dl' ) ).not.toBeInTheDocument();
	} );

	it( 'should list the attributes of a card, and not say its change was spread across many pages, when it has attributes', () => {
		const { getByRole } = renderKeyFactors( {
			keyFactors: [ { ...REFERRAL, spreadAcrossPages: true } ],
		} );

		const card = getByRole( 'region', { name: 'Referral' } );

		expect( card.querySelector( 'dl' ) ).toBeInTheDocument();
		expect(
			card.querySelector(
				'.googlesitekit-traffic-overview__key-factor-spread'
			)
		).not.toBeInTheDocument();
	} );

	it( 'should leave out a card and an attribute that have no name', () => {
		const { getAllByRole, queryByText } = renderKeyFactors( {
			keyFactors: [
				{
					...REFERRAL,
					attributes: [
						{ ...REFERRAL.attributes[ 0 ], label: null },
						REFERRAL.attributes[ 1 ],
					],
				},
				{ ...ORGANIC_SEARCH, label: null },
			],
		} );

		expect(
			getAllByRole( 'heading', { level: 4 } ).map(
				( heading ) => heading.textContent
			)
		).toEqual( [ 'Referral' ] );
		expect( queryByText( 'Landing page' ) ).not.toBeInTheDocument();
		expect( queryByText( 'Referring site' ) ).toBeInTheDocument();
	} );

	it.each( [
		[ 'the insight', { insight: INSIGHT } ],
		[
			'the placeholder of the insight while it loads',
			{ insightLoading: true },
		],
	] )(
		'should leave out the only card when it has nothing under its title, and keep %s under the heading',
		( _, props ) => {
			const { container, getByRole, queryByRole, queryByText } =
				renderKeyFactors( {
					keyFactors: [ { ...REFERRAL, attributes: [] } ],
					...props,
				} );

			expect(
				getByRole( 'heading', {
					level: 3,
					name: 'Biggest traffic shifts vs. the previous 28 days',
				} )
			).toBeInTheDocument();
			expect(
				container.querySelector(
					'.googlesitekit-traffic-overview__key-factors-insight'
				)
			).toBeInTheDocument();
			expect(
				queryByRole( 'heading', { level: 4 } )
			).not.toBeInTheDocument();
			// Referral still changed notably, though its card is left out.
			expect(
				queryByText(
					'No channel changed notably compared with the previous 28 days.'
				)
			).not.toBeInTheDocument();
			// The section keeps the spacing it has without cards.
			expect(
				container.querySelector(
					'.googlesitekit-traffic-overview__key-factors'
				)
			).toHaveClass(
				'googlesitekit-traffic-overview__key-factors--no-change'
			);
		}
	);

	it( 'should leave out the only card whose attributes have no name, as it shows none of them', () => {
		const { queryByRole } = renderKeyFactors( {
			keyFactors: [
				{
					...REFERRAL,
					attributes: REFERRAL.attributes.map( ( attribute ) => ( {
						...attribute,
						label: null,
					} ) ),
				},
			],
			insight: INSIGHT,
		} );

		expect(
			queryByRole( 'heading', { level: 4 } )
		).not.toBeInTheDocument();
	} );

	it( 'should leave out the section when the only card has nothing under its title and there is no insight, so the heading has nothing under it', () => {
		const { container, queryByRole } = renderKeyFactors( {
			keyFactors: [ { ...REFERRAL, attributes: [] } ],
		} );

		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors'
			)
		).not.toBeInTheDocument();
		expect( queryByRole( 'heading' ) ).not.toBeInTheDocument();
	} );

	it( 'should render "No channel changed notably…" without the only card when traffic was steady and the card has nothing under its title', () => {
		const { getByText, queryByRole } = renderKeyFactors( {
			keyFactors: [ STEADY_KEY_FACTORS[ 0 ] ],
			steady: true,
		} );

		expect(
			getByText(
				'No channel changed notably compared with the previous 28 days.'
			)
		).toBeInTheDocument();
		expect(
			queryByRole( 'heading', { level: 4 } )
		).not.toBeInTheDocument();
	} );

	it( 'should render the insight above the cards, with the names it highlights in bold and marked as generated by AI', () => {
		const { container, getByText } = renderKeyFactors( {
			insight: INSIGHT,
		} );

		const notice = container.querySelector(
			'.googlesitekit-traffic-overview__key-factors-insight'
		);

		expect( notice ).toHaveTextContent(
			'AI-generatedReferral traffic from substack.com is up most, mainly to “Ice cream is good for your health”'
		);
		expect( getByText( 'substack.com' ).tagName ).toBe( 'STRONG' );
		expect(
			getByText( '“Ice cream is good for your health”' ).tagName
		).toBe( 'STRONG' );
		// The notice comes before the cards in reading order.
		expect(
			notice?.compareDocumentPosition(
				container.querySelector(
					'.googlesitekit-traffic-overview__key-factors-cards'
				) as Node
			)
		).toBe( Node.DOCUMENT_POSITION_FOLLOWING );
	} );

	it( 'should render no insight notice when there is no insight', () => {
		const { container } = renderKeyFactors();

		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight'
			)
		).not.toBeInTheDocument();
	} );

	it( 'should render "No channel changed notably…" in place of the cards when there are no key factors and no insight', () => {
		const { container, getByText, queryByRole } = renderKeyFactors( {
			keyFactors: [],
		} );

		expect(
			getByText(
				'No channel changed notably compared with the previous 28 days.'
			)
		).toBeInTheDocument();
		expect(
			queryByRole( 'heading', { level: 4 } )
		).not.toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors'
			)
		).toHaveClass(
			'googlesitekit-traffic-overview__key-factors--no-change'
		);
	} );

	it( 'should render the insight in place of "No channel changed notably…" when there are no key factors', () => {
		const { container, queryByText, queryByRole } = renderKeyFactors( {
			keyFactors: [],
			insight: INSIGHT,
		} );

		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight'
			)
		).toHaveTextContent( 'Referral traffic from substack.com is up most' );
		expect(
			queryByText(
				'No channel changed notably compared with the previous 28 days.'
			)
		).not.toBeInTheDocument();
		expect(
			queryByRole( 'heading', { level: 4 } )
		).not.toBeInTheDocument();
		// The section keeps the spacing it has without cards.
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors'
			)
		).toHaveClass(
			'googlesitekit-traffic-overview__key-factors--no-change'
		);
	} );

	it( 'should render "No channel changed notably…" above the cards when traffic was steady, each card with its share of all visits', () => {
		const { container, getAllByRole, getByText } = renderKeyFactors( {
			keyFactors: STEADY_KEY_FACTORS,
			steady: true,
		} );

		const notice = getByText(
			'No channel changed notably compared with the previous 28 days.'
		);
		const headings = getAllByRole( 'heading', { level: 4 } );

		expect( headings.map( ( heading ) => heading.textContent ) ).toEqual( [
			'Organic Search',
			'Direct',
		] );
		expect( notice.compareDocumentPosition( headings[ 0 ] ) ).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		// Each card shows its own change, and the share of the site's visits
		// it brought, which is why it shows.
		expect(
			Array.from(
				container.querySelectorAll(
					'.googlesitekit-traffic-overview__key-factor-change-badge'
				)
			).map( ( badge ) => badge.textContent )
		).toEqual( [ '+1 visit', '-1 visit' ] );
		expect(
			Array.from(
				container.querySelectorAll(
					'.googlesitekit-traffic-overview__key-factor-share'
				)
			).map( ( share ) => share.textContent )
		).toEqual( [ '45.2% of all visits', '33.7% of all visits' ] );
		// The cards follow the notice, so the section keeps the spacing it has
		// with cards.
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors'
			)
		).not.toHaveClass(
			'googlesitekit-traffic-overview__key-factors--no-change'
		);
	} );

	it.each( [
		[ 'the insight', { insight: INSIGHT } ],
		[ 'the placeholder of the insight', { insightLoading: true } ],
	] )(
		'should render %s between "No channel changed notably…" and the cards when traffic was steady',
		( _, props ) => {
			const { container, getByRole, getByText } = renderKeyFactors( {
				keyFactors: STEADY_KEY_FACTORS,
				steady: true,
				...props,
			} );

			const insight = container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight'
			) as Element;

			expect( insight ).toBeInTheDocument();
			expect(
				getByText(
					'No channel changed notably compared with the previous 28 days.'
				).compareDocumentPosition( insight )
			).toBe( Node.DOCUMENT_POSITION_FOLLOWING );
			expect(
				insight.compareDocumentPosition(
					getByRole( 'heading', { level: 4, name: 'Organic Search' } )
				)
			).toBe( Node.DOCUMENT_POSITION_FOLLOWING );
		}
	);

	it( 'should render the cards with their changes alone, and no "No channel changed notably…", when traffic was not steady, however little their visits changed', () => {
		const { container, getAllByRole, queryByText } = renderKeyFactors( {
			keyFactors: STEADY_KEY_FACTORS,
			insight: INSIGHT,
		} );

		expect(
			getAllByRole( 'heading', { level: 4 } ).map(
				( heading ) => heading.textContent
			)
		).toEqual( [ 'Organic Search', 'Direct' ] );
		expect(
			queryByText(
				'No channel changed notably compared with the previous 28 days.'
			)
		).not.toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight'
			)
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factor-share'
			)
		).not.toBeInTheDocument();
	} );

	it( 'should render "No channel changed notably…" and the insight when traffic was steady without key factors', () => {
		const { container, getByText, queryByRole } = renderKeyFactors( {
			keyFactors: [],
			steady: true,
			insight: INSIGHT,
		} );

		expect(
			getByText(
				'No channel changed notably compared with the previous 28 days.'
			)
		).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight'
			)
		).toHaveTextContent( 'Referral traffic from substack.com is up most' );
		expect(
			queryByRole( 'heading', { level: 4 } )
		).not.toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors'
			)
		).toHaveClass(
			'googlesitekit-traffic-overview__key-factors--no-change'
		);
	} );

	it( 'should render the placeholder cards, and no "No channel changed notably…", while the key factors load, though traffic was steady', () => {
		const { container, queryByText } = renderKeyFactors( {
			keyFactors: STEADY_KEY_FACTORS,
			steady: true,
			loaded: false,
		} );

		expect(
			queryByText(
				'No channel changed notably compared with the previous 28 days.'
			)
		).not.toBeInTheDocument();
		expect(
			container.querySelectorAll(
				'.googlesitekit-traffic-overview__key-factor--loading'
			)
		).toHaveLength( 3 );
	} );

	it( 'should keep the same polite live region from the placeholder of the insight to the insight, so a screen reader reads the insight out once it arrives', () => {
		const { container, rerender } = renderKeyFactors( {
			insightLoading: true,
		} );

		const liveRegion = container.querySelector(
			'.googlesitekit-traffic-overview__key-factors-insight [aria-live="polite"]'
		);

		expect( liveRegion ).toContainElement(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight .googlesitekit-preview-block'
			)
		);

		rerender(
			<KeyFactors
				keyFactors={ [ REFERRAL, ORGANIC_SEARCH ] }
				daysInSelectedRange={ 28 }
				referenceSiteURL={ REFERENCE_SITE_URL }
				insight={ INSIGHT }
				feedbackInsight={ benchmarkingInsight }
			/>
		);

		// A live region announces a change to its content, not a region that
		// replaces it, so the insight arrives in the same element. The thumbs
		// sit outside it, so the screen reader doesn't read them out.
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight .googlesitekit-traffic-overview__insight-notice-message'
			)
		).toBe( liveRegion );
		expect( liveRegion ).toHaveAttribute( 'aria-live', 'polite' );
		expect( liveRegion ).toHaveTextContent(
			'Referral traffic from substack.com is up most'
		);
		expect( liveRegion ).not.toContainElement(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight .googlesitekit-thumbs-feedback'
			)
		);
	} );

	it( 'should render a placeholder for the insight above the cards while the insight loads', () => {
		const { container } = renderKeyFactors( { insightLoading: true } );

		const placeholder = container.querySelector(
			'.googlesitekit-traffic-overview__key-factors-insight .googlesitekit-preview-block'
		);

		expect( placeholder ).toBeInTheDocument();
		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__insight-notice-content'
			)
		).not.toBeInTheDocument();
		expect(
			placeholder?.compareDocumentPosition(
				container.querySelector(
					'.googlesitekit-traffic-overview__key-factors-cards'
				) as Node
			)
		).toBe( Node.DOCUMENT_POSITION_FOLLOWING );
	} );

	it( 'should render a placeholder for the insight, and no "No channel changed notably…", while the insight loads without key factors', () => {
		const { container, queryByText } = renderKeyFactors( {
			keyFactors: [],
			insightLoading: true,
		} );

		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight .googlesitekit-preview-block'
			)
		).toBeInTheDocument();
		expect(
			queryByText(
				'No channel changed notably compared with the previous 28 days.'
			)
		).not.toBeInTheDocument();
	} );

	it( 'should render three placeholder cards under the heading, in place of the cards, while the key factors load', () => {
		const { container, getByRole, queryByRole } = renderKeyFactors( {
			loaded: false,
		} );

		expect(
			getByRole( 'heading', {
				level: 3,
				name: 'Biggest traffic shifts vs. the previous 28 days',
			} )
		).toBeInTheDocument();
		expect(
			container.querySelectorAll(
				'.googlesitekit-traffic-overview__key-factor--loading'
			)
		).toHaveLength( 3 );
		expect(
			container.querySelectorAll(
				'.googlesitekit-traffic-overview__key-factor--loading .googlesitekit-preview-block'
			)
		).toHaveLength( 15 );
		expect(
			queryByRole( 'heading', { level: 4 } )
		).not.toBeInTheDocument();
	} );

	it( 'should render no "No channel changed notably…" while the key factors load, though there are none yet', () => {
		const { container, queryByText } = renderKeyFactors( {
			keyFactors: [],
			loaded: false,
		} );

		expect(
			queryByText(
				'No channel changed notably compared with the previous 28 days.'
			)
		).not.toBeInTheDocument();
		expect(
			container.querySelectorAll(
				'.googlesitekit-traffic-overview__key-factor--loading'
			)
		).toHaveLength( 3 );
	} );

	it( 'should render the insight above the placeholder cards while the key factors load', () => {
		const { container } = renderKeyFactors( {
			keyFactors: [],
			loaded: false,
			insight: INSIGHT,
		} );

		const notice = container.querySelector(
			'.googlesitekit-traffic-overview__key-factors-insight'
		);

		expect( notice ).toHaveTextContent(
			'Referral traffic from substack.com is up most'
		);
		expect(
			notice?.compareDocumentPosition(
				container.querySelector(
					'.googlesitekit-traffic-overview__key-factor--loading'
				) as Node
			)
		).toBe( Node.DOCUMENT_POSITION_FOLLOWING );
	} );

	it( 'should replace the placeholder cards with the cards once the key factors arrive', () => {
		const { container, getAllByRole, rerender } = renderKeyFactors( {
			loaded: false,
		} );

		rerender(
			<KeyFactors
				keyFactors={ [ REFERRAL, ORGANIC_SEARCH ] }
				daysInSelectedRange={ 28 }
				referenceSiteURL={ REFERENCE_SITE_URL }
				loaded
			/>
		);

		expect(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factor--loading'
			)
		).not.toBeInTheDocument();
		expect(
			getAllByRole( 'heading', { level: 4 } ).map(
				( heading ) => heading.textContent
			)
		).toEqual( [ 'Referral', 'Organic Search' ] );
	} );
} );

describe( 'KeyFactors feedback thumbs', () => {
	it.each( [ 'Referral', 'Organic Search' ] )(
		'should end the "%s" card with its thumbs up and thumbs down, neither of them pressed',
		( cardName ) => {
			const { getByRole } = renderKeyFactors(
				{},
				VIEW_CONTEXT_MAIN_DASHBOARD
			);

			const card = getByRole( 'region', { name: cardName } );
			const thumbs = within( card ).getByRole( 'group', {
				name: 'Is this section helpful?',
			} );

			expect( card.lastElementChild ).toContainElement( thumbs );
			expect(
				within( thumbs ).getByRole( 'button', {
					name: 'Yes, this was helpful',
				} )
			).toHaveAttribute( 'aria-pressed', 'false' );
			expect(
				within( thumbs ).getByRole( 'button', {
					name: 'No, this was not helpful',
				} )
			).toHaveAttribute( 'aria-pressed', 'false' );
		}
	);

	it( 'should send a vote on the insight as a vote on the driver', async () => {
		const { container } = renderKeyFactors(
			{ insight: INSIGHT, feedbackInsight: benchmarkingInsight },
			VIEW_CONTEXT_MAIN_DASHBOARD
		);

		fireEvent.click(
			container.querySelector(
				'.googlesitekit-traffic-overview__key-factors-insight [aria-label="Yes, this was helpful"]'
			) as Element
		);

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes(
				1,
				benchmarkingInsightFeedbackEndpoint
			)
		);
		expect( fetchMock ).toHaveFetched(
			benchmarkingInsightFeedbackEndpoint,
			{
				body: {
					data: {
						interactionID: '01JDQ5Z6W2K8M3N4P5Q6R7S8T9',
						scenario: 'ABOVE_EXPECTED.UP',
						part: 'driver',
						sentiment: 'POSITIVE',
					},
				},
			}
		);
	} );

	it( 'should give no placeholder card any thumbs', () => {
		const { container, queryByRole } = renderKeyFactors(
			{ loaded: false },
			VIEW_CONTEXT_MAIN_DASHBOARD
		);

		expect(
			container.querySelectorAll(
				'.googlesitekit-traffic-overview__key-factor--loading'
			)
		).toHaveLength( 3 );
		expect( queryByRole( 'group' ) ).not.toBeInTheDocument();
	} );

	it( 'should give no card any thumbs on the view-only dashboard', () => {
		const { getAllByRole, queryByRole } = renderKeyFactors(
			{},
			VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY
		);

		expect(
			getAllByRole( 'heading', { level: 4 } ).map(
				( heading ) => heading.textContent
			)
		).toEqual( [ 'Referral', 'Organic Search' ] );
		expect( queryByRole( 'group' ) ).not.toBeInTheDocument();
	} );

	it( 'should render a card’s "What seems off?" menu and its "Thanks for the feedback!" message inside the card, only while each is open', async () => {
		const { getByRole, queryByRole, queryByText, findByText } =
			renderKeyFactors( {}, VIEW_CONTEXT_MAIN_DASHBOARD );

		const card = getByRole( 'region', { name: 'Referral' } );

		fireEvent.click(
			within( card ).getByRole( 'button', {
				name: 'No, this was not helpful',
			} )
		);

		expect( card ).toContainElement(
			getByRole( 'menu', { name: 'What seems off?' } )
		);
		expect(
			queryByText( 'Thanks for the feedback!' )
		).not.toBeInTheDocument();

		fireEvent.click(
			getByRole( 'menuitem', {
				name: 'The numbers or percentages are confusing',
			} )
		);

		expect( queryByRole( 'menu' ) ).not.toBeInTheDocument();
		expect( card ).toContainElement(
			await findByText( 'Thanks for the feedback!' )
		);

		fireEvent.click(
			getByRole( 'button', { name: 'Close feedback message' } )
		);

		expect(
			queryByText( 'Thanks for the feedback!' )
		).not.toBeInTheDocument();

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 2, feedbackEndpoint )
		);
	} );

	it( 'should send a vote on a card with the group of the card’s own kind, and leave the other card’s thumbs unpressed with no menu', async () => {
		const { getByRole } = renderKeyFactors(
			{ keyFactors: [ REFERRAL, HOMEPAGE ] },
			VIEW_CONTEXT_MAIN_DASHBOARD
		);

		fireEvent.click(
			within( getByRole( 'region', { name: 'Homepage' } ) ).getByRole(
				'button',
				{ name: 'No, this was not helpful' }
			)
		);

		const otherCard = getByRole( 'region', { name: 'Referral' } );

		expect(
			within( otherCard ).getByRole( 'button', {
				name: 'Yes, this was helpful',
			} )
		).toHaveAttribute( 'aria-pressed', 'false' );
		expect(
			within( otherCard ).getByRole( 'button', {
				name: 'No, this was not helpful',
			} )
		).toHaveAttribute( 'aria-pressed', 'false' );
		expect(
			within( otherCard ).queryByRole( 'menu' )
		).not.toBeInTheDocument();

		await waitFor( () =>
			expect( fetchMock ).toHaveFetchedTimes( 1, feedbackEndpoint )
		);
		expect( fetchMock ).toHaveFetched( feedbackEndpoint, {
			body: {
				data: {
					namespace: 'typical_traffic',
					group: 'key_factor_card_content',
					key: 'vote',
					value: 'down',
				},
			},
		} );
	} );
} );

describe( 'KeyFactors page links', () => {
	const NEW_POST: BenchmarkingKeyFactor = {
		kind: 'CONTENT',
		label: 'Ice cream is good for your health',
		current: 260,
		previous: 0,
		sharePct: 86.7,
		attributes: [],
		url: '/ice-cream-is-good-for-your-health/',
	};

	const ENTITY_DASHBOARD_URL =
		'http://example.com/wp-admin/admin.php?page=googlesitekit-dashboard&permaLink=https%3A%2F%2Fexample.com%2Fice-cream-is-good-for-your-health%2F';

	mockLocation();

	const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
	mockTrackEvent.mockImplementation( () => Promise.resolve() );

	beforeEach( () => {
		mockTrackEvent.mockClear();
	} );

	/**
	 * Renders the section on the main dashboard with the given cards, then
	 * the card of `ORGANIC_SEARCH`, which has no link. A post's card has no
	 * rows, and the section leaves out a lone card with nothing under its
	 * title.
	 *
	 * @since n.e.x.t
	 *
	 * @param {Array} keyFactors The cards.
	 * @return {Object} The render result.
	 */
	function renderOnMainDashboard( keyFactors: BenchmarkingKeyFactor[] ) {
		const registry = createTestRegistry();
		provideSiteInfo( registry );
		registry.dispatch( CORE_USER ).setReferenceDate( '2025-02-05' );

		return render(
			<KeyFactors
				keyFactors={ [ ...keyFactors, ORGANIC_SEARCH ] }
				daysInSelectedRange={ 28 }
				referenceSiteURL={ REFERENCE_SITE_URL }
			/>,
			{ registry, viewContext: VIEW_CONTEXT_MAIN_DASHBOARD }
		);
	}

	it( 'should link the title of a post’s card to the post’s entity dashboard, in the same tab', () => {
		const { getByRole } = renderOnMainDashboard( [ NEW_POST ] );

		const link = getByRole( 'link', {
			name: 'Ice cream is good for your health',
		} );

		expect( link ).toHaveAttribute( 'href', ENTITY_DASHBOARD_URL );
		expect( link ).not.toHaveAttribute( 'target' );
		expect(
			getByRole( 'heading', {
				level: 4,
				name: 'Ice cream is good for your health',
			} )
		).toContainElement( link );
	} );

	it.each( [
		[
			'without its path',
			{ ...NEW_POST, url: undefined },
			'Ice cream is good for your health',
		],
		[ 'of another kind', { ...REFERRAL, attributes: [] }, 'Referral' ],
	] )( 'should not link the title of a card %s', ( _label, card, name ) => {
		const { getByRole, queryByRole } = renderOnMainDashboard( [ card ] );

		expect(
			getByRole( 'heading', { level: 4, name } )
		).toBeInTheDocument();
		expect( queryByRole( 'link' ) ).not.toBeInTheDocument();
	} );

	it.each( [
		[
			'the title of a post’s card',
			NEW_POST,
			'Ice cream is good for your health',
			'CONTENT',
		],
		[
			'a landing page row',
			REFERRAL,
			'/ice-cream-is-good-for-your-health/',
			'CHANNEL',
		],
	] )(
		'should track `click_page_link` labeled with the card’s kind, then open the entity dashboard, when %s is clicked',
		async ( _label, card, linkName, cardKind ) => {
			let resolveTrackEvent: ( () => void ) | undefined;
			mockTrackEvent.mockImplementationOnce(
				() =>
					new Promise( ( resolve ) => {
						resolveTrackEvent = () => resolve( undefined );
					} )
			);

			const { getByRole } = renderOnMainDashboard( [ card ] );

			const notPrevented = fireEvent.click(
				getByRole( 'link', { name: linkName } )
			);

			expect( notPrevented ).toBe( false );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'mainDashboard_typical-traffic',
				'click_page_link',
				cardKind
			);
			// The page stays open until the event is sent.
			expect( global.location.assign ).not.toHaveBeenCalled();

			await act( async () => {
				resolveTrackEvent?.();
				await Promise.resolve();
			} );

			await waitFor( () =>
				expect( global.location.assign ).toHaveBeenCalledWith(
					ENTITY_DASHBOARD_URL
				)
			);
		}
	);

	it.each( [
		[ 'Command', { metaKey: true } ],
		[ 'Control', { ctrlKey: true } ],
		[ 'Shift', { shiftKey: true } ],
	] )(
		'should track `click_page_link` and leave the click to the browser when a link is clicked with %s held',
		( _key, modifiers ) => {
			const { getByRole } = renderOnMainDashboard( [ NEW_POST ] );

			let wasPreventedByComponent: boolean | undefined;
			function recordAndPreventNavigation( event: Event ) {
				wasPreventedByComponent = event.defaultPrevented;
				// jsdom can't open the link in a new tab, so it would log
				// "Not implemented: navigation".
				preventNavigation( event );
			}

			global.document.addEventListener(
				'click',
				recordAndPreventNavigation
			);

			try {
				fireEvent.click(
					getByRole( 'link', {
						name: 'Ice cream is good for your health',
					} ),
					modifiers
				);
			} finally {
				global.document.removeEventListener(
					'click',
					recordAndPreventNavigation
				);
			}

			expect( wasPreventedByComponent ).toBe( false );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'mainDashboard_typical-traffic',
				'click_page_link',
				'CONTENT'
			);
			expect( global.location.assign ).not.toHaveBeenCalled();
		}
	);

	it.each( [
		[
			'the title of a post’s card',
			NEW_POST,
			'Ice cream is good for your health',
			'CONTENT',
		],
		[
			'a landing page row',
			REFERRAL,
			'/ice-cream-is-good-for-your-health/',
			'CHANNEL',
		],
	] )(
		'should track `click_page_link` and leave the click to the browser when %s is middle-clicked',
		( _label, card, linkName, cardKind ) => {
			const { getByRole } = renderOnMainDashboard( [ card ] );

			// The browser reports a middle click as an `auxclick`, not a
			// `click`, and `fireEvent` has no shortcut for it.
			const notPrevented = fireEvent(
				getByRole( 'link', { name: linkName } ),
				new MouseEvent( 'auxclick', {
					bubbles: true,
					cancelable: true,
					button: 1,
				} )
			);

			expect( notPrevented ).toBe( true );
			expect( mockTrackEvent ).toHaveBeenCalledWith(
				'mainDashboard_typical-traffic',
				'click_page_link',
				cardKind
			);
			expect( global.location.assign ).not.toHaveBeenCalled();
		}
	);

	it( 'should not track a click with the right button, which doesn’t open the link', () => {
		const { getByRole } = renderOnMainDashboard( [ NEW_POST ] );

		const notPrevented = fireEvent(
			getByRole( 'link', {
				name: 'Ice cream is good for your health',
			} ),
			new MouseEvent( 'auxclick', {
				bubbles: true,
				cancelable: true,
				button: 2,
			} )
		);

		expect( notPrevented ).toBe( true );
		expect( mockTrackEvent ).not.toHaveBeenCalled();
		expect( global.location.assign ).not.toHaveBeenCalled();
	} );
} );
