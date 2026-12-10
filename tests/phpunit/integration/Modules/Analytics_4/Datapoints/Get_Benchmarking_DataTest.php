<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Datapoints\Get_Benchmarking_DataTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Datapoints
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Datapoints;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\Transients;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Modules\Analytics_4;
use Google\Site_Kit\Modules\Analytics_4\Benchmarking\Insight_Payload;
use Google\Site_Kit\Modules\Analytics_4\Benchmarking\Response_Builder;
use Google\Site_Kit\Modules\Analytics_4\Benchmarking\Wire_Format;
use Google\Site_Kit\Modules\Analytics_4\Custom_Dimensions_Data_Available;
use Google\Site_Kit\Modules\Search_Console;
use Google\Site_Kit\Modules\Search_Console\Settings as Search_Console_Settings;
use Google\Site_Kit\Tests\Authenticated_Search_Console_Trait;
use Google\Site_Kit\Tests\Dashboard_Sharing_Trait;
use Google\Site_Kit\Tests\Fake_Benchmarking_Reports_Trait;
use Google\Site_Kit\Tests\Saved_Site_Data_Trait;
use Google\Site_Kit\Tests\TestCase;
use Google\Site_Kit_Dependencies\GuzzleHttp\Psr7\Request;
use WP_Error;
use WP_REST_Request;

/**
 * @group Modules
 * @group Analytics_4
 * @group Datapoints
 */
class Get_Benchmarking_DataTest extends TestCase {

	use Authenticated_Search_Console_Trait;
	use Dashboard_Sharing_Trait;
	use Fake_Benchmarking_Reports_Trait;
	use Saved_Site_Data_Trait;

	const START_DATE = '2026-08-19';
	const END_DATE   = '2026-09-15';

	/**
	 * Plugin context.
	 *
	 * @var Context
	 */
	private $context;

	/**
	 * Options instance.
	 *
	 * @var Options
	 */
	private $options;

	/**
	 * Analytics 4 module instance the controller answers from.
	 *
	 * @var Analytics_4
	 */
	private $analytics;

	/**
	 * Modules instance.
	 *
	 * @var Modules
	 */
	private $modules;

	/**
	 * Administrator user ID.
	 *
	 * @var int
	 */
	private $admin_id;

	/**
	 * The `contextualData` keys the builder had rows for, after the Search
	 * Console module added its search query rows.
	 *
	 * @var array
	 */
	private $contextual_data_keys = array();

	public function set_up() {
		parent::set_up();

		$this->admin_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $this->admin_id );

		$this->context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$this->options = new Options( $this->context );
		$user_options  = new User_Options( $this->context, $this->admin_id );

		$this->authenticate_user( $this->admin_id, array( Analytics_4::READONLY_SCOPE ) );

		$authentication  = new Authentication( $this->context, $this->options, $user_options );
		$this->analytics = new Analytics_4( $this->context, $this->options, $user_options, $authentication );
		$this->modules   = new Modules( $this->context, $this->options, $user_options, $authentication );

		// Answer from the module instance the test holds, so a test can reach
		// the datapoint the controller uses.
		$this->force_set_property( $this->modules, 'modules', array( Analytics_4::MODULE_SLUG => $this->analytics ) );
		$this->options->set( Modules::OPTION_ACTIVE_MODULES, array( Analytics_4::MODULE_SLUG ) );

		$this->register_permissions_for_user( $this->admin_id, $this->modules );
		$this->register_modules_rest_routes( $this->modules );
	}

	public function tear_down() {
		parent::tear_down();
		// Leave no server behind for the next test class.
		unset( $GLOBALS['wp_rest_server'] );
	}

	/**
	 * Builds a response builder that records every call and answers with the
	 * given value.
	 *
	 * @since 1.190.0
	 *
	 * @param mixed $result Optional. Value `build()` answers with. Default an empty response.
	 * @return Response_Builder The recording builder, whose `calls` property holds each `[ $start_date, $end_date ]` pair.
	 */
	private function create_recording_builder( $result = null ) {
		return new class( $this->context, $this->analytics, $result ) extends Response_Builder {

			/**
			 * Each `[ $start_date, $end_date ]` pair `build()` was called with.
			 *
			 * @var array
			 */
			public $calls = array();

			/**
			 * Value `build()` answers with.
			 *
			 * @var mixed
			 */
			private $result;

			public function __construct( Context $context, Analytics_4 $analytics_4, $result ) {
				parent::__construct( $analytics_4, new Custom_Dimensions_Data_Available( new Transients( $context ) ) );
				$this->result = $result;
			}

			public function build( $start_date, $end_date ) {
				$this->calls[] = array( $start_date, $end_date );

				if ( null === $this->result ) {
					return array(
						'visits'       => array(),
						'dailyTraffic' => array(),
						'keyFactors'   => array(),
					);
				}

				return $this->result;
			}
		};
	}

	/**
	 * Enables the feature flag and puts a recording builder behind the
	 * datapoint.
	 *
	 * @since 1.190.0
	 *
	 * @param mixed $result Optional. Value the builder answers with. Default an empty response.
	 * @return Response_Builder The recording builder.
	 */
	private function enable_datapoint( $result = null ) {
		$this->enable_feature( 'typicalTraffic' );

		$builder   = $this->create_recording_builder( $result );
		$datapoint = $this->analytics->get_datapoint_definition( 'GET:benchmarking-data' );

		$this->force_set_property( $datapoint, 'response_builder', $builder );

		return $builder;
	}

	/**
	 * Enables `typicalTraffic`, connects Analytics and Search Console under the
	 * administrator's account, gives every report a row, and shares the given
	 * modules with the Editor role.
	 *
	 * @since 1.191.0
	 *
	 * @param array $shared_module_slugs The modules shared with the Editor role, such as `array( Analytics_4::MODULE_SLUG )`.
	 */
	private function set_up_shared_dashboard( array $shared_module_slugs ) {
		$this->enable_feature( 'typicalTraffic' );

		// `set_up()` grants the administrator the Analytics scope only.
		$this->authenticate_user( $this->admin_id, array( Analytics_4::READONLY_SCOPE, 'https://www.googleapis.com/auth/webmasters' ) );

		$this->analytics->get_settings()->merge(
			array(
				'accountID'       => '12345',
				'propertyID'      => '67890',
				'webDataStreamID' => '13579',
				'measurementID'   => 'G-ABCDEF1234',
				'ownerID'         => $this->admin_id,
			)
		);
		$this->options->set(
			Search_Console_Settings::OPTION,
			array(
				'propertyID' => 'https://example.com/',
				'ownerID'    => $this->admin_id,
			)
		);
		$this->share_modules_with_editors( $shared_module_slugs );

		// The site doubles, from 200 visits in the compare period to 400 in the
		// selected one, while each row grows from 200 to 240.
		$this->report_rows = array(
			'date'                                        => array(
				array( '20260801', 200 ),
				array( '20260901', 400 ),
			),
			'sessionDefaultChannelGrouping,deviceCategory,newVsReturning' => array(
				array( 'Organic Search', 'mobile', 'new', 'date_range_0', 240 ),
				array( 'Organic Search', 'mobile', 'new', 'date_range_1', 200 ),
			),
			'sessionDefaultChannelGrouping,sessionSource' => array(
				array( 'Referral', 'a.example.com', 'date_range_0', 240 ),
				array( 'Referral', 'a.example.com', 'date_range_1', 200 ),
			),
		);
	}

	/**
	 * Makes the site's first recorded visits fall on `2026-07-22`, the first
	 * day of the compare period, so every day of it has recorded traffic: the
	 * key factor cards show, and with them the insight is requested.
	 *
	 * The visit totals of the two periods stay 200 and 400.
	 *
	 * @since 1.194.0
	 */
	private function provide_traffic_from_the_first_day_of_the_compare_period() {
		$this->report_rows['date'] = array(
			array( '20260722', 200 ),
			array( '20260901', 400 ),
		);
	}

	/**
	 * Makes the given user the current one, and builds the Analytics and Search
	 * Console modules the datapoint reads, for that user. Their Google requests
	 * go to fake APIs, which refuse a request without a token.
	 *
	 * A module reads the token of the user it was built for, so the
	 * administrator and the reader each need modules built for them.
	 *
	 * @since 1.191.0
	 *
	 * @param int $user_id The user the modules are built for.
	 */
	private function switch_to_user( $user_id ) {
		wp_set_current_user( $user_id );

		$user_options   = new User_Options( $this->context, $user_id );
		$authentication = new Authentication( $this->context, $this->options, $user_options );
		$analytics      = new Analytics_4( $this->context, $this->options, $user_options, $authentication );
		$search_console = new Search_Console( $this->context, $this->options, $user_options, $authentication );

		// A module sends a request with the current user's token, or with its
		// owner's token when the current user reads a shared module. Both
		// modules send the current user's requests through the same client, so
		// faking the Analytics module's client covers Search Console too.
		$this->fake_google_api(
			array(
				$analytics->get_client(),
				$analytics->get_owner_oauth_client()->get_client(),
				$search_console->get_owner_oauth_client()->get_client(),
			),
			function ( Request $request ) {
				if ( 'analyticsdata.googleapis.com' === $request->getUri()->getHost() ) {
					return $this->create_analytics_batch_response( json_decode( (string) $request->getBody(), true ) );
				}

				return $this->create_plant_garlic_batch_response( $request );
			}
		);

		$this->force_set_property(
			$this->modules,
			'modules',
			array(
				Analytics_4::MODULE_SLUG    => $analytics,
				Search_Console::MODULE_SLUG => $search_console,
			)
		);

		// Only the Search Console module built for this user should add the
		// search query rows.
		remove_all_filters( 'googlesitekit_benchmarking_contextual_data' );
		$search_console->register();

		$this->register_permissions_for_user( $user_id, $this->modules );
	}

	/**
	 * Records the contextual data keys the builder has rows for, after the
	 * Search Console module adds its search query rows.
	 *
	 * The encoded response doesn't carry these rows, so the test reads them
	 * here.
	 *
	 * @since 1.191.0
	 */
	private function record_contextual_data_keys() {
		add_filter(
			'googlesitekit_benchmarking_contextual_data',
			function ( $contextual_data ) {
				$this->contextual_data_keys = array_keys( $contextual_data );

				return $contextual_data;
			},
			20
		);
	}

	/**
	 * Requests the datapoint.
	 *
	 * @since 1.190.0
	 *
	 * @param array $params Optional. Query parameters. Default the two valid dates.
	 * @return \WP_REST_Response The response.
	 */
	private function request( ?array $params = null ) {
		if ( null === $params ) {
			$params = array(
				'startDate' => self::START_DATE,
				'endDate'   => self::END_DATE,
			);
		}

		$request = new WP_REST_Request( 'GET', '/' . REST_Routes::REST_ROOT . '/modules/analytics-4/data/benchmarking-data' );
		$request->set_query_params( $params );

		return rest_get_server()->dispatch( $request );
	}

	public function test_rest_endpoint__answers_with_the_encoded_response() {
		$builder = $this->enable_datapoint(
			array(
				'visits'       => array(
					'current'  => 1200,
					'previous' => 1000,
				),
				'dailyTraffic' => array(
					array(
						'date'        => '2026-08-19',
						'visits'      => 40,
						'expectedMin' => null,
						'expectedMax' => null,
					),
					array(
						'date'        => '2026-08-20',
						'visits'      => 55,
						'expectedMin' => 31.4,
						'expectedMax' => 62.8,
					),
				),
				// The period gets its band 3 days after its first day, and had
				// its key factor cards from 26 days before it.
				'availability' => array(
					'range_too_short'               => false,
					'band_available'                => false,
					'band_available_from'           => '2026-08-22',
					'key_factors_available'         => true,
					'key_factors_available_from'    => '2026-07-24',
					'insight_request_allowed'       => true,
					'performance_insight_available' => false,
					'last_year_available'           => false,
					'range_too_long'                => false,
					'low_traffic'                   => false,
				),
				'keyFactors'   => array(
					array(
						'kind'       => 'CHANNEL',
						'label'      => 'Organic Search',
						'current'    => 700,
						'previous'   => 600,
						'sharePct'   => 58.3,
						'attributes' => array(),
					),
				),
			)
		);

		$response = $this->request();
		$data     = $response->get_data();

		$this->assertSame( 200, $response->get_status(), 'A request with two valid dates should answer 200.' );
		$this->assertSame(
			array( array( self::START_DATE, self::END_DATE ) ),
			$builder->calls,
			'The builder should be called once, with the two dates from the request.'
		);

		// The response travels in the wire format rather than as named fields.
		$this->assertSame( Wire_Format::FORMAT_VERSION, $data[ Wire_Format::MEMBER_VERSION ], 'The response should carry the wire format version.' );
		$this->assertSame( '2026-08-19', $data[ Wire_Format::MEMBER_FIRST_DATE ], 'The response should carry the first daily traffic date.' );
		$this->assertSame( array( 40, 55 ), $data[ Wire_Format::MEMBER_DAILY_VISITS ], 'The response should carry the daily visit counts.' );
		$this->assertSame( array( 1200, 1000 ), $data[ Wire_Format::MEMBER_VISIT_TOTALS ], 'The response should carry the two visit totals.' );
		$this->assertSame( array( 'Organic Search' ), $data[ Wire_Format::MEMBER_STRINGS ], 'The response should carry the card label in its string table.' );
		$this->assertSame( array( array( 0, 0, 700, 600, 58.3 ) ), $data[ Wire_Format::MEMBER_KEY_FACTORS ], 'The response should carry the `CHANNEL` card as a list of its kind, label, counts and share.' );
		$this->assertSame( array( array() ), $data[ Wire_Format::MEMBER_KEY_FACTOR_ATTRIBUTES ], 'The response should carry one empty list of attributes for the card.' );
		$this->assertSame( array( null, array( 31.4, 62.8 ) ), $data[ Wire_Format::MEMBER_DAILY_EXPECTED_RANGES ], 'The response should carry the expected range of each day, and null for the day without one.' );
		$this->assertSame( array( false, false, 3, true, -26, true, false, false, false, false ), $data[ Wire_Format::MEMBER_AVAILABILITY ], 'The response should carry which parts of the typical traffic view show, with each day as its offset from the first plotted day.' );
		$this->assertCount( 12, $data, 'Without the `trafficInsights` feature, the response should have its twelve members and no insight members.' );
	}

	/**
	 * Gets a request as `Insight_Request_Builder::build()` returns it.
	 *
	 * @return array The request.
	 */
	private function get_insight_request() {
		return array(
			'end_date'       => self::END_DATE,
			'days_in_period' => 28,
			'visits'         => array(
				'current_period'  => 1200,
				'previous_period' => 1000,
			),
			'history_days'   => 53,
		);
	}

	public function test_rest_endpoint__answers_with_the_locale_and_the_payload_of_the_insight_request() {
		update_user_meta( $this->admin_id, 'locale', 'de_DE' );
		$this->enable_feature( 'trafficInsights' );
		$this->enable_datapoint(
			array(
				'visits'         => array(
					'current'  => 1200,
					'previous' => 1000,
				),
				'dailyTraffic'   => array(),
				'keyFactors'     => array(),
				'insightRequest' => $this->get_insight_request(),
			)
		);

		$data = $this->request()->get_data();

		$this->assertCount( 14, $data, 'With an insight request, the response should have fourteen members.' );
		$this->assertSame( get_user_locale(), $data[ Wire_Format::MEMBER_INSIGHT_LOCALE ], 'Member 12 should be the locale of the current user.' );
		$this->assertSame( 'de_DE', $data[ Wire_Format::MEMBER_INSIGHT_LOCALE ], 'Member 12 should be the locale the user chose, as WordPress names it.' );
		$this->assertSame(
			array(
				'request' => $this->get_insight_request(),
				'locale'  => 'de_DE',
			),
			Insight_Payload::decode( $data[ Wire_Format::MEMBER_INSIGHT_PAYLOAD ], $this->admin_id ),
			'Member 13 should be the payload of the insight request and the locale, signed for the current user.'
		);
		$this->assertNull(
			Insight_Payload::decode( $data[ Wire_Format::MEMBER_INSIGHT_PAYLOAD ], $this->factory()->user->create() ),
			'The payload should not decode for another user.'
		);
	}

	public function test_rest_endpoint__answers_with_a_null_payload_when_there_is_no_insight_to_request() {
		$this->enable_feature( 'trafficInsights' );
		$this->enable_datapoint(
			array(
				'visits'         => array(
					'current'  => 0,
					'previous' => 0,
				),
				'dailyTraffic'   => array(),
				'keyFactors'     => array(),
				'insightRequest' => null,
			)
		);

		$data = $this->request()->get_data();

		$this->assertCount( 14, $data, 'With the `trafficInsights` feature, the response should have fourteen members even without an insight request.' );
		$this->assertSame( get_user_locale(), $data[ Wire_Format::MEMBER_INSIGHT_LOCALE ], 'Member 12 should be the locale of the current user.' );
		$this->assertNull( $data[ Wire_Format::MEMBER_INSIGHT_PAYLOAD ], 'Member 13 should be null when there is no insight to request.' );
	}

	public function test_rest_endpoint__signs_the_insight_request_built_from_the_reports() {
		update_user_meta( $this->admin_id, 'locale', 'de_DE_formal' );
		$this->set_up_shared_dashboard( array() );
		$this->enable_feature( 'trafficInsights' );
		$this->switch_to_user( $this->admin_id );
		$this->provide_traffic_from_the_first_day_of_the_compare_period();

		$response = $this->request();
		$data     = $response->get_data();

		$this->assertSame( 200, $response->get_status(), 'The request should answer 200.' );
		$this->assertSame( 'de_DE_formal', $data[ Wire_Format::MEMBER_INSIGHT_LOCALE ], 'Member 12 should be the locale of the administrator.' );

		$pair = fn( $current, $previous ) => array(
			'current'  => $current,
			'previous' => $previous,
		);

		// The 56 days up to the end date are too little history for an
		// expected range or for last year's visits. Search Console adds the
		// `plant garlic` row, and the site's clicks, which its fake API
		// reports as those of `plant garlic`. The key factor card is the one
		// channel, `Organic Search`, with the `plant garlic` keyword, whose
		// clicks moved as the site's did, and its new visitors, who carried
		// all of its rise. Its one device has all of its visits, so it
		// explains none of the rise.
		$this->assertSame(
			array(
				'request' => array(
					'end_date'        => self::END_DATE,
					'days_in_period'  => 28,
					'visits'          => array(
						'current_period'  => 400,
						'previous_period' => 200,
					),
					'history_days'    => 56,
					'contextual_data' => array(
						'traffic_channel_surges' => array(
							array(
								'channel'  => 'Organic Search',
								'sessions' => $pair( 240, 200 ),
							),
						),
						'device_shifts'          => array(
							array(
								'device'   => 'mobile',
								'sessions' => $pair( 240, 200 ),
							),
						),
						'user_mix_shifts'        => array(
							array(
								'segment'  => 'new',
								'sessions' => $pair( 240, 200 ),
							),
						),
						'referrers'              => array(
							array(
								'referrer' => 'a.example.com',
								'sessions' => $pair( 240, 200 ),
							),
						),
						'search_query_shifts'    => array(
							array(
								'query'    => 'plant garlic',
								'clicks'   => $pair( 300, 210 ),
								'position' => $pair( 3.4, 4.8 ),
							),
						),
						'channel_breakdowns'     => array(
							array(
								'channel'  => 'Organic Search',
								'device'   => 'mobile',
								'segment'  => 'new',
								'sessions' => $pair( 240, 200 ),
							),
						),
						'search_clicks'          => $pair( 300, 210 ),
					),
					'decomposition'   => array(
						'opening_sessions' => 200,
						'closing_sessions' => 240,
						'residual_delta'   => 0,
						'shape'            => 'CONCENTRATED',
						'key_factors'      => array(
							array(
								'dimension'          => 'TRAFFIC_CHANNELS',
								'entity_kind'        => 'CHANNEL',
								'title'              => 'Organic Search',
								'volume'             => 240,
								'delta'              => 40,
								'is_large_share'     => true,
								'direction'          => 'UP',
								// JSON writes a whole float without its
								// decimal point.
								'traffic_impact_pct' => 100,
								'metric_type'        => 'DELTA',
								'share_basis'        => 'GROSS_CHANGE',
								'role'               => 'PRIMARY',
								'attributes'         => array(
									array(
										'kind'         => 'SOURCE_TYPE',
										'role'         => 'CONTEXT',
										'label'        => 'Search keyword',
										'value'        => array( 'text' => 'plant garlic' ),
										'entity_delta' => 90,
										'share_of_search_clicks_pct' => 30,
									),
									array(
										'kind'         => 'VISITOR_TYPE',
										'role'         => 'DECOMPOSITION',
										'label'        => 'Visitor type',
										'value'        => array( 'text' => 'new' ),
										'share_of_parent_change_pct' => 100,
										'entity_delta' => 40,
									),
								),
							),
						),
					),
				),
				'locale'  => 'de_DE_formal',
			),
			Insight_Payload::decode( $data[ Wire_Format::MEMBER_INSIGHT_PAYLOAD ], $this->admin_id ),
			'Member 13 should be the signed insight request, built from the daily series and from every row of the reports.'
		);
	}

	public function test_rest_endpoint__answers_with_a_null_payload_for_a_period_shorter_than_7_days() {
		$this->set_up_shared_dashboard( array() );
		$this->enable_feature( 'trafficInsights' );
		$this->switch_to_user( $this->admin_id );

		$data = $this->request(
			array(
				'startDate' => '2026-09-10',
				'endDate'   => self::END_DATE,
			)
		)->get_data();

		$this->assertCount( 14, $data, 'With the `trafficInsights` feature, the response should have fourteen members.' );
		$this->assertNull( $data[ Wire_Format::MEMBER_INSIGHT_PAYLOAD ], 'A 6-day period should get no insight payload.' );
	}

	public function test_rest_endpoint__answers_with_a_null_payload_when_neither_period_has_a_visit() {
		$this->set_up_shared_dashboard( array() );
		$this->enable_feature( 'trafficInsights' );
		$this->switch_to_user( $this->admin_id );

		$this->report_rows['date'] = array();

		$data = $this->request()->get_data();

		$this->assertSame( array( 0, 0 ), $data[ Wire_Format::MEMBER_VISIT_TOTALS ], 'Neither period should have a visit.' );
		$this->assertNull( $data[ Wire_Format::MEMBER_INSIGHT_PAYLOAD ], 'Two periods without a visit should get no insight payload.' );
	}

	/**
	 * @dataProvider data_unusable_parameters
	 *
	 * @param array  $params        Query parameters the request is made with.
	 * @param string $expected_code Error code the response should carry.
	 */
	public function test_rest_endpoint__refuses_unusable_dates( $params, $expected_code ) {
		$builder = $this->enable_datapoint();

		$response = $this->request( $params );

		$this->assertSame( 400, $response->get_status(), 'A request with an unusable date should answer 400.' );
		$this->assertSame( $expected_code, $response->get_data()['code'], 'The response should name why the date was refused.' );
		$this->assertSame( array(), $builder->calls, 'No report should run for a request with an unusable date.' );
	}

	public function data_unusable_parameters() {
		$missing = 'missing_required_param';
		$invalid = 'invalid_param';

		return array(
			'no startDate'          => array( array( 'endDate' => self::END_DATE ), $missing ),
			'no endDate'            => array( array( 'startDate' => self::START_DATE ), $missing ),
			'empty startDate'       => array(
				array(
					'startDate' => '',
					'endDate'   => self::END_DATE,
				),
				$missing,
			),
			'empty endDate'         => array(
				array(
					'startDate' => self::START_DATE,
					'endDate'   => '',
				),
				$missing,
			),
			'unpadded month'        => array(
				array(
					'startDate' => '2026-8-19',
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
			'day first'             => array(
				array(
					'startDate' => '19-08-2026',
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
			'timestamp'             => array(
				array(
					'startDate' => '2026-08-19T00:00:00Z',
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
			'relative date'         => array(
				array(
					'startDate' => 'yesterday',
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
			'trailing newline'      => array(
				array(
					'startDate' => "2026-08-19\n",
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
			'trailing CRLF'         => array(
				array(
					'startDate' => self::START_DATE,
					'endDate'   => "2026-09-15\r\n",
				),
				$invalid,
			),
			'zero date'             => array(
				array(
					'startDate' => '0000-00-00',
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
			'month 13 and day 45'   => array(
				array(
					'startDate' => '2026-13-45',
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
			'day that never was'    => array(
				array(
					'startDate' => '2026-02-30',
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
			'unusable endDate'      => array(
				array(
					'startDate' => self::START_DATE,
					'endDate'   => '2026-09-31',
				),
				$invalid,
			),
			'startDate after end'   => array(
				array(
					'startDate' => self::END_DATE,
					'endDate'   => self::START_DATE,
				),
				$invalid,
			),
			'startDate a day after' => array(
				array(
					'startDate' => '2026-09-16',
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
			'array startDate'       => array(
				array(
					'startDate' => array( self::START_DATE ),
					'endDate'   => self::END_DATE,
				),
				$invalid,
			),
		);
	}

	public function test_rest_endpoint__names_the_two_ways_a_date_is_refused() {
		$this->enable_datapoint();

		$misformatted = $this->request(
			array(
				'startDate' => '19-08-2026',
				'endDate'   => self::END_DATE,
			)
		);
		$out_of_order = $this->request(
			array(
				'startDate' => self::END_DATE,
				'endDate'   => self::START_DATE,
			)
		);

		$this->assertStringContainsString( 'YYYY-MM-DD', $misformatted->get_data()['message'], 'A misformatted date should say what shape was expected.' );
		$this->assertStringContainsString( 'startDate', $misformatted->get_data()['message'], 'A misformatted date should name the parameter.' );
		$this->assertStringContainsString( 'later than', $out_of_order->get_data()['message'], 'Two dates in the wrong order should say so rather than name one parameter as invalid.' );
		$this->assertNotSame(
			$misformatted->get_data()['message'],
			$out_of_order->get_data()['message'],
			'The two refusals should read differently.'
		);
	}

	public function test_rest_endpoint__accepts_a_single_day() {
		$builder = $this->enable_datapoint();

		$response = $this->request(
			array(
				'startDate' => self::START_DATE,
				'endDate'   => self::START_DATE,
			)
		);

		$this->assertSame( 200, $response->get_status(), 'A request whose two dates are the same day should answer 200.' );
		$this->assertSame( array( array( self::START_DATE, self::START_DATE ) ), $builder->calls, 'The builder should be called with the single day.' );
	}

	/**
	 * @dataProvider data_long_periods
	 *
	 * @param string $start_date The first day of a period that ends on `2026-09-15`.
	 * @param int    $days       The number of days in the period.
	 */
	public function test_rest_endpoint__accepts_a_long_period( $start_date, $days ) {
		$builder = $this->enable_datapoint();

		$response = $this->request(
			array(
				'startDate' => $start_date,
				'endDate'   => '2026-09-15',
			)
		);

		$this->assertSame( 200, $response->get_status(), "A request for the $days days from `$start_date` to `2026-09-15` should answer 200." );
		$this->assertSame( array( array( $start_date, '2026-09-15' ) ), $builder->calls, "The `build()` method should be called with `$start_date` and `2026-09-15`, the first and the last day of the $days days." );
	}

	public function data_long_periods() {
		return array(
			// The longest preset date range, and one day more.
			'90 days'  => array( '2026-06-18', 90 ),
			'91 days'  => array( '2026-06-17', 91 ),
			// The longest period the service writes an insight for, and the
			// longest one the date picker allows to end on `2026-09-15`.
			'364 days' => array( '2025-09-17', 364 ),
			'411 days' => array( '2025-08-01', 411 ),
		);
	}

	/**
	 * @dataProvider data_earliest_start_dates
	 *
	 * @param string $end_date            The last day of the period.
	 * @param string $earliest_start_date The earliest first day the period can have.
	 */
	public function test_rest_endpoint__refuses_a_startDate_before_the_date_pickers_window( $end_date, $earliest_start_date ) {
		$builder = $this->enable_datapoint();

		$earliest   = $this->request(
			array(
				'startDate' => $earliest_start_date,
				'endDate'   => $end_date,
			)
		);
		$day_before = $this->request(
			array(
				'startDate' => gmdate( 'Y-m-d', strtotime( "$earliest_start_date -1 day" ) ),
				'endDate'   => $end_date,
			)
		);

		$this->assertSame( 200, $earliest->get_status(), "A period from `$earliest_start_date` to `$end_date` should answer 200." );
		$this->assertSame( 400, $day_before->get_status(), "A period that starts a day before `$earliest_start_date` and ends on `$end_date` should answer 400." );
		$this->assertSame( 'invalid_param', $day_before->get_data()['code'], 'A period that starts too early should be refused as an invalid parameter.' );
		$this->assertStringContainsString( $earliest_start_date, $day_before->get_data()['message'], 'The refusal should name the earliest startDate the endDate allows.' );
		$this->assertSame( array( array( $earliest_start_date, $end_date ) ), $builder->calls, 'Only the period that starts in time should reach the builder.' );
	}

	public function data_earliest_start_dates() {
		// The date picker shows the current month and the 13 before it.
		return array(
			'endDate in the middle of a month' => array( '2026-09-15', '2025-08-01' ),
			'endDate on the first of a month'  => array( '2026-03-01', '2025-02-01' ),
			'endDate on the last of a month'   => array( '2026-01-31', '2024-12-01' ),
			'endDate on a leap day'            => array( '2024-02-29', '2023-01-01' ),
		);
	}

	/**
	 * @dataProvider data_latest_end_dates
	 *
	 * @param string $now             The current time, in UTC.
	 * @param string $latest_end_date The latest last day the period can have at that time.
	 */
	public function test_rest_endpoint__refuses_an_endDate_that_has_not_begun_anywhere( $now, $latest_end_date ) {
		$builder = $this->enable_datapoint();

		add_filter(
			'googlesitekit_reference_date',
			function () use ( $now ) {
				return $now;
			}
		);

		$day_after = gmdate( 'Y-m-d', strtotime( "$latest_end_date +1 day" ) );

		$latest = $this->request(
			array(
				'startDate' => self::START_DATE,
				'endDate'   => $latest_end_date,
			)
		);
		$later  = $this->request(
			array(
				'startDate' => self::START_DATE,
				'endDate'   => $day_after,
			)
		);

		$this->assertSame( 200, $latest->get_status(), "At $now UTC, a period that ends on `$latest_end_date` should answer 200." );
		$this->assertSame( 400, $later->get_status(), "At $now UTC, a period that ends on `$day_after` should answer 400." );
		$this->assertSame( 'invalid_param', $later->get_data()['code'], 'A period that ends in the future should be refused as an invalid parameter.' );
		$this->assertStringContainsString( 'future', $later->get_data()['message'], 'The refusal should say that endDate is in the future.' );
		$this->assertSame( array( array( self::START_DATE, $latest_end_date ) ), $builder->calls, 'Only the period that ends in time should reach the builder.' );
	}

	public function data_latest_end_dates() {
		// A day begins first at UTC+14, 14 hours before it does at UTC, so the
		// next day begins there at 10:00 UTC.
		return array(
			'midnight UTC'          => array( '2026-09-15 00:00:00', '2026-09-15' ),
			'a second before 10:00' => array( '2026-09-15 09:59:59', '2026-09-15' ),
			'10:00 UTC'             => array( '2026-09-15 10:00:00', '2026-09-16' ),
		);
	}

	public function test_rest_endpoint__answers_the_same_for_any_other_parameter() {
		$builder = $this->enable_datapoint();

		$without = $this->request();
		$with    = $this->request(
			array(
				'startDate' => self::START_DATE,
				'endDate'   => self::END_DATE,
				'url'       => home_url( '/some-post/' ),
			)
		);

		$this->assertSame( 200, $with->get_status(), 'A request carrying another parameter should answer 200.' );
		$this->assertEquals( $without->get_data(), $with->get_data(), 'Two requests with the same dates should answer the same response.' );
		$this->assertSame(
			array(
				array( self::START_DATE, self::END_DATE ),
				array( self::START_DATE, self::END_DATE ),
			),
			$builder->calls,
			'Both requests should reach the builder with the same two dates.'
		);
	}

	public function test_rest_endpoint__reaches_a_user_who_can_view_the_dashboard() {
		$builder = $this->enable_datapoint();

		$this->assertTrue( current_user_can( Permissions::VIEW_DASHBOARD ), 'The administrator should be able to view the dashboard.' );

		$response = $this->request();

		$this->assertSame( 200, $response->get_status(), 'A user who can view the dashboard should reach the datapoint.' );
		$this->assertCount( 1, $builder->calls, 'The request should reach the builder.' );
	}

	public function test_rest_endpoint__answers_a_view_only_reader_with_the_response_the_owner_gets() {
		$this->set_up_shared_dashboard( array( Analytics_4::MODULE_SLUG, Search_Console::MODULE_SLUG ) );

		$this->switch_to_user( $this->admin_id );
		$owner_response = $this->request();

		$reader_id = $this->create_view_only_reader();
		$this->switch_to_user( $reader_id );

		$this->assertFalse( ( new Authentication( $this->context, $this->options, new User_Options( $this->context, $reader_id ) ) )->is_authenticated(), 'The reader should not have connected a Google account of their own.' );

		$this->record_contextual_data_keys();
		$reader_response = $this->request();

		$this->assertSame( 200, $reader_response->get_status(), 'A view-only reader should get the benchmarking data.' );
		$this->assertSame( array( 'Bearer valid-token', 'Bearer valid-token' ), $this->google_api_authorizations['analyticsdata.googleapis.com'], 'The reports of the owner and of the reader should both run under the token of the administrator who owns Analytics.' );
		$this->assertEquals( $owner_response->get_data(), $reader_response->get_data(), 'The reader should get the response the owner gets.' );
		$this->assertSame( array( 'channelBreakdowns', 'channelSources', 'channelPages', 'channelCampaigns', 'searchQueries', 'searchClicks' ), $this->contextual_data_keys, 'The builder should have the four channel breakdowns, the search queries and the site\'s search clicks, for the reader.' );
		$this->assertSame( array(), $reader_response->get_data()[ Wire_Format::MEMBER_KEY_FACTORS ], 'The response should carry no key factor cards, since the compare period starts before the first day with traffic.' );
		$this->assertSame( array(), $reader_response->get_data()[ Wire_Format::MEMBER_KEY_FACTOR_ATTRIBUTES ], 'The response should carry no key factor attributes, since it carries no cards.' );
	}

	public function test_rest_endpoint__builds_every_breakdown_except_the_search_queries_for_a_view_only_reader_without_search_console_shared() {
		$this->set_up_shared_dashboard( array( Analytics_4::MODULE_SLUG ) );
		$this->switch_to_user( $this->create_view_only_reader() );
		$this->record_contextual_data_keys();

		$response = $this->request();

		$this->assertSame( 200, $response->get_status(), 'A reader without Search Console shared should get the benchmarking data.' );
		$this->assertSame( array( 'channelBreakdowns', 'channelSources', 'channelPages', 'channelCampaigns' ), $this->contextual_data_keys, 'The builder should have the four channel breakdowns for the reader, without the search queries.' );
	}

	public function test_rest_endpoint__signs_the_insight_payload_of_a_view_only_reader_for_the_reader() {
		$this->set_up_shared_dashboard( array( Analytics_4::MODULE_SLUG, Search_Console::MODULE_SLUG ) );
		$this->enable_feature( 'trafficInsights' );

		$reader_id = $this->create_view_only_reader();
		update_user_meta( $reader_id, 'locale', 'fr_FR' );
		$this->switch_to_user( $reader_id );
		$this->provide_traffic_from_the_first_day_of_the_compare_period();

		$response = $this->request();
		$data     = $response->get_data();
		$payload  = Insight_Payload::decode( $data[ Wire_Format::MEMBER_INSIGHT_PAYLOAD ], $reader_id );

		$this->assertSame( 200, $response->get_status(), 'A view-only reader should get the benchmarking data.' );
		$this->assertSame( 'fr_FR', $data[ Wire_Format::MEMBER_INSIGHT_LOCALE ], 'Member 12 should be the locale of the reader rather than of the owner.' );
		$this->assertNotNull( $payload, 'Member 13 should be signed for the reader, who sends it back to ask for the insight.' );
		$this->assertSame( 'fr_FR', $payload['locale'], 'The payload should ask for the insight in the locale of the reader.' );
		$this->assertSame( 400, $payload['request']['visits']['current_period'], 'The payload should hold the request built from the reports the reader reads with the owner\'s account.' );
		$this->assertNull( Insight_Payload::decode( $data[ Wire_Format::MEMBER_INSIGHT_PAYLOAD ], $this->admin_id ), 'The payload of the reader should not decode for the owner.' );
	}

	public function test_rest_endpoint__refuses_an_administrator_who_is_not_authenticated() {
		$builder = $this->enable_datapoint();

		// The route default accepts anyone who can run setup; the datapoint asks
		// about the dashboard instead. This administrator is where they disagree.
		$other_admin = $this->factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $other_admin );
		$this->register_permissions_for_user( $other_admin, $this->modules );

		$this->assertTrue( current_user_can( Permissions::SETUP ), 'The administrator should be able to run setup, which is what the route default accepts.' );
		$this->assertFalse( current_user_can( Permissions::VIEW_DASHBOARD ), 'The administrator should not be able to view the dashboard without an account of their own.' );

		$response = $this->request();

		$this->assertSame( 403, $response->get_status(), 'The declared permission check should refuse a user the route default would have let through.' );
		$this->assertSame( array(), $builder->calls, 'No report should run for a user the datapoint refuses.' );
	}

	public function test_rest_endpoint__refuses_a_user_who_cannot_view_the_dashboard() {
		$builder = $this->enable_datapoint();

		$subscriber_id = $this->factory()->user->create( array( 'role' => 'subscriber' ) );
		wp_set_current_user( $subscriber_id );
		$this->register_permissions_for_user( $subscriber_id, $this->modules );

		$this->assertFalse( current_user_can( Permissions::VIEW_DASHBOARD ), 'The subscriber should not be able to view the dashboard.' );

		$response = $this->request();

		$this->assertSame( 403, $response->get_status(), 'A user who cannot view the dashboard should be refused.' );
		$this->assertSame( array(), $builder->calls, 'No report should run for a user who cannot view the dashboard.' );
	}

	public function test_rest_endpoint__answers_with_the_builders_own_error() {
		$this->enable_datapoint(
			new WP_Error(
				'analytics_report_failed',
				'Request had invalid authentication credentials.',
				array( 'status' => 401 )
			)
		);

		$response = $this->request();
		$data     = $response->get_data();

		$this->assertSame( 401, $response->get_status(), 'The failed report status should reach the browser.' );
		$this->assertSame( 'analytics_report_failed', $data['code'], 'The failed report code should reach the browser.' );
		$this->assertSame( 'Request had invalid authentication credentials.', $data['message'], 'The failed report message should reach the browser.' );
		$this->assertSame( array( 'code', 'message', 'data' ), array_keys( $data ), 'The error should travel on its own, with no part of a response beside it.' );
	}

	public function test_rest_endpoint__writes_nothing_to_the_site() {
		$builder = $this->enable_datapoint();

		$site_data_before = $this->get_saved_site_data();

		$first  = $this->request();
		$second = $this->request();

		$this->assertSame( 200, $first->get_status(), 'The first request should answer 200.' );
		$this->assertSame( 200, $second->get_status(), 'The second request should answer 200.' );
		$this->assertCount( 2, $builder->calls, 'Each request should assemble its own response rather than reading a stored one.' );

		wp_cache_flush();

		$site_data_after = $this->get_saved_site_data();

		$this->assertSame( $site_data_before['options'], $site_data_after['options'], 'No option or transient should be added or changed by the requests.' );
		$this->assertSame( $site_data_before['post_meta'], $site_data_after['post_meta'], 'No post meta should be added or changed by the requests.' );
		$this->assertSame( $site_data_before['user_meta'], $site_data_after['user_meta'], 'No user meta should be added or changed by the requests.' );
	}
}
