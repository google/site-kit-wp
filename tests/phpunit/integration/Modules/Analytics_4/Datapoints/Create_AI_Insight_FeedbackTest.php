<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Datapoints\Create_AI_Insight_FeedbackTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Datapoints
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Datapoints;

use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Authentication\Exception\Google_OAuth_Exception;
use Google\Site_Kit\Core\Modules\Module_Sharing_Settings;
use Google\Site_Kit\Core\REST_API\Data_Request;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Modules\Analytics_4;
use Google\Site_Kit\Tests\AI_Insight_Datapoints_Trait;
use Google\Site_Kit\Tests\TestCase;
use WP_REST_Request;

/**
 * @group Modules
 * @group Analytics_4
 * @group Datapoints
 */
class Create_AI_Insight_FeedbackTest extends TestCase {

	use AI_Insight_Datapoints_Trait;

	public function set_up() {
		parent::set_up();

		$this->set_up_ai_insight_datapoints();
	}

	public function tear_down() {
		parent::tear_down();
		// Leave no server behind for the next test class.
		unset( $GLOBALS['wp_rest_server'] );
	}

	/**
	 * Sends a vote to a feedback datapoint.
	 *
	 * @since 1.194.0
	 *
	 * @param array  $data      Optional. Fields that replace or add to those of a positive vote without reasons. Default empty array.
	 * @param string $datapoint Optional. The datapoint to send the vote to. Default `conversion-insights-feedback`.
	 * @return \WP_REST_Response The response.
	 */
	private function send_vote( array $data = array(), $datapoint = 'conversion-insights-feedback' ) {
		$request = new WP_REST_Request( 'POST', '/' . REST_Routes::REST_ROOT . '/modules/analytics-4/data/' . $datapoint );
		$request->set_body_params(
			array(
				'data' => array_merge(
					array(
						'interactionID' => '01M4B0KB2E2VWF72GMV1X4BE08',
						'scenario'      => 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
						'sentiment'     => 'POSITIVE',
					),
					$data
				),
			)
		);

		return rest_get_server()->dispatch( $request );
	}

	public function test_rest_endpoint__should_send_the_vote_to_the_service() {
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );
		$this->answer_service_with( 200, array() );

		$response = $this->send_vote( array( 'reasons' => array( 'FOUND_NEW_TREND' ) ) );

		list( $site_id, $site_secret ) = $this->get_fake_proxy_credentials();

		$this->assertSame( 200, $response->get_status(), 'A vote the service accepts should answer 200.' );
		$this->assertSame( array( 'success' => true ), $response->get_data(), 'A vote the service accepts should answer with `success` as true.' );
		$this->assertCount( 1, $this->service_requests, 'The datapoint should send one request to the service.' );
		$this->assertSame( $this->get_service_url( '/v1/ai/feedback' ), $this->service_requests[0]['url'], 'The vote should be sent to the feedback endpoint of the service.' );
		$this->assertSame( 'POST', $this->service_requests[0]['args']['method'], 'The vote should be sent as a POST request.' );
		$this->assertSame( 'Bearer valid-token', $this->service_requests[0]['args']['headers']['Authorization'] ?? null, 'The vote should be authorized with the access token of the user.' );

		$body = json_decode( $this->service_requests[0]['args']['body'], true );

		$this->assertMatchesRegularExpression( '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/', $body['client_timestamp'], 'The vote should include the time it was sent in RFC 3339 format.' );
		unset( $body['client_timestamp'] );
		$this->assertEquals(
			array(
				'site_id'        => $site_id,
				'site_secret'    => $site_secret,
				'interaction_id' => '01M4B0KB2E2VWF72GMV1X4BE08',
				'feature'        => 'conversion',
				'scenario_code'  => 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
				'sentiment'      => 'POSITIVE',
				'reasons'        => array( 'FOUND_NEW_TREND' ),
				'locale'         => 'en_US',
			),
			$body,
			'The vote should include the site credentials, the interaction, `feature` as `conversion`, the scenario as `scenario_code`, the sentiment, the reasons, and the locale, and nothing else, such as an `insight_part`, a `comment`, a `surface`, or a `model_version`.'
		);
	}

	public function test_rest_endpoint__should_send_a_vote_on_a_part_of_the_traffic_insight() {
		$this->enable_insight_datapoints( array( 'trafficInsights' ) );
		$this->answer_service_with( 200, array() );

		$response = $this->send_vote(
			array(
				'scenario'  => 'ABOVE_EXPECTED.UP',
				'part'      => 'driver',
				'sentiment' => 'NEGATIVE',
				'reasons'   => array( 'MISSING_DRIVER' ),
			),
			'benchmarking-insight-feedback'
		);

		list( $site_id, $site_secret ) = $this->get_fake_proxy_credentials();

		$this->assertSame( 200, $response->get_status(), 'A vote on the traffic insight that the service accepts should answer 200.' );
		$this->assertSame( array( 'success' => true ), $response->get_data(), 'A vote on the traffic insight that the service accepts should answer with `success` as true.' );
		$this->assertCount( 1, $this->service_requests, 'A vote on the traffic insight should send one request to the service.' );
		$this->assertSame( $this->get_service_url( '/v1/ai/feedback' ), $this->service_requests[0]['url'], 'A vote on the traffic insight should be sent to the feedback endpoint of the service.' );
		$this->assertSame( 'POST', $this->service_requests[0]['args']['method'], 'A vote on the traffic insight should be sent as a POST request.' );

		$body = json_decode( $this->service_requests[0]['args']['body'], true );

		unset( $body['client_timestamp'] );
		$this->assertEquals(
			array(
				'site_id'        => $site_id,
				'site_secret'    => $site_secret,
				'interaction_id' => '01M4B0KB2E2VWF72GMV1X4BE08',
				'feature'        => 'benchmarking',
				'scenario_code'  => 'ABOVE_EXPECTED.UP',
				'sentiment'      => 'NEGATIVE',
				'insight_part'   => 'driver',
				'reasons'        => array( 'MISSING_DRIVER' ),
				'locale'         => 'en_US',
			),
			$body,
			'A vote on the traffic insight should be sent with `feature` as `benchmarking` and the part it is about as `insight_part`.'
		);
	}

	/**
	 * @dataProvider data_invalid_parts
	 *
	 * @param array  $data          The `part` of the vote, or nothing for a vote without one.
	 * @param string $expected_code The code of the error the vote should answer with.
	 */
	public function test_rest_endpoint__should_answer_400_without_a_request_for_a_traffic_insight_vote_without_a_known_part( array $data, $expected_code ) {
		$this->enable_insight_datapoints( array( 'trafficInsights' ) );

		$response = $this->send_vote( $data, 'benchmarking-insight-feedback' );

		$this->assertSame( 400, $response->get_status(), 'A vote on the traffic insight without a known part should answer 400.' );
		$this->assertSame( $expected_code, $response->get_data()['code'], 'The error should say whether the part of the vote is invalid or missing.' );
		$this->assertSame( array(), $this->service_requests, 'No request should reach the service for a vote on the traffic insight without a known part.' );
	}

	public function data_invalid_parts() {
		return array(
			'no part'                         => array( array(), 'rest_missing_callback_param' ),
			'a part the insight doesn’t have' => array( array( 'part' => 'chart' ), 'rest_invalid_param' ),
		);
	}

	public function test_rest_endpoint__should_send_a_negative_vote_without_reasons() {
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );
		$this->answer_service_with( 200, array() );

		$response = $this->send_vote( array( 'sentiment' => 'NEGATIVE' ) );

		$this->assertSame( 200, $response->get_status(), 'A negative vote without reasons should answer 200.' );
		$this->assertCount( 1, $this->service_requests, 'A negative vote without reasons should be sent to the service.' );
		$this->assertSame( $this->get_service_url( '/v1/ai/feedback' ), $this->service_requests[0]['url'], 'A negative vote without reasons should be sent to the feedback endpoint of the service.' );

		$body = json_decode( $this->service_requests[0]['args']['body'], true );

		$this->assertSame( 'NEGATIVE', $body['sentiment'], 'A negative vote should be sent with the `NEGATIVE` sentiment.' );
		$this->assertArrayNotHasKey( 'reasons', $body, 'A vote without reasons should send no `reasons` to the service.' );
	}

	public function test_rest_endpoint__should_send_an_unknown_scenario_and_reason_unchanged() {
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );
		$this->answer_service_with( 200, array() );

		$response = $this->send_vote(
			array(
				'scenario' => 'NEW_SCENARIO',
				'reasons'  => array( 'NEW_REASON' ),
			)
		);

		$this->assertSame( 200, $response->get_status(), 'A vote with an unknown scenario and reason should answer with the status of the service.' );
		$this->assertCount( 1, $this->service_requests, 'A vote with an unknown scenario and reason should be sent to the service.' );
		$this->assertSame( $this->get_service_url( '/v1/ai/feedback' ), $this->service_requests[0]['url'], 'A vote with an unknown scenario and reason should be sent to the feedback endpoint of the service.' );

		$body = json_decode( $this->service_requests[0]['args']['body'], true );

		$this->assertSame( 'NEW_SCENARIO', $body['scenario_code'], 'A scenario the plugin does not know should be sent to the service unchanged.' );
		$this->assertSame( array( 'NEW_REASON' ), $body['reasons'], 'A reason the plugin does not know should be sent to the service unchanged.' );
	}

	public function test_rest_endpoint__should_accept_five_reasons() {
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );
		$this->answer_service_with( 200, array() );

		$response = $this->send_vote( array( 'reasons' => array( 'ACCURATE', 'ACTIONABLE', 'CLEAR_EXPLANATION', 'FOUND_NEW_TREND', 'OTHER' ) ) );

		$this->assertSame( 200, $response->get_status(), 'A vote with five reasons should be accepted.' );
		$this->assertCount( 1, $this->service_requests, 'A vote with five reasons should be sent to the service.' );
	}

	/**
	 * @dataProvider data_invalid_votes
	 *
	 * @param array  $data          The fields of the vote that make it invalid.
	 * @param string $expected_code The code of the error the vote should answer with.
	 */
	public function test_rest_endpoint__should_answer_400_without_a_request_for_an_invalid_vote( array $data, $expected_code ) {
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );

		$response = $this->send_vote( $data );

		$this->assertSame( 400, $response->get_status(), 'An invalid vote should answer 400.' );
		$this->assertSame( $expected_code, $response->get_data()['code'], 'The error should say whether a field of the vote is invalid or missing.' );
		$this->assertSame( array(), $this->service_requests, 'No request should reach the service for an invalid vote.' );
	}

	public function data_invalid_votes() {
		return array(
			'an interaction ID of 25 characters'  => array( array( 'interactionID' => '01M4B0KB2E2VWF72GMV1X4BE0' ), 'rest_invalid_param' ),
			'an interaction ID of 27 characters'  => array( array( 'interactionID' => '01M4B0KB2E2VWF72GMV1X4BE08A' ), 'rest_invalid_param' ),
			'an interaction ID and a line break'  => array( array( 'interactionID' => "01M4B0KB2E2VWF72GMV1X4BE08\n" ), 'rest_invalid_param' ),
			'an interaction ID with the letter I' => array( array( 'interactionID' => '01M4B0KB2E2VWF72GMV1X4BEI8' ), 'rest_invalid_param' ),
			'an empty scenario'                   => array( array( 'scenario' => '' ), 'missing_required_param' ),
			'no sentiment'                        => array( array( 'sentiment' => null ), 'rest_missing_callback_param' ),
			'a NEUTRAL sentiment'                 => array( array( 'sentiment' => 'NEUTRAL' ), 'rest_invalid_param' ),
			'a reason that is not a string'       => array( array( 'reasons' => array( array( 'OTHER' ) ) ), 'rest_invalid_param' ),
			'six reasons'                         => array( array( 'reasons' => array( 'ACCURATE', 'ACTIONABLE', 'CLEAR_EXPLANATION', 'FOUND_NEW_TREND', 'OTHER', 'TOO_VAGUE' ) ), 'rest_invalid_param' ),
		);
	}

	/**
	 * @dataProvider data_service_errors
	 *
	 * @param int $status          The status the service answers with.
	 * @param int $expected_status The status the datapoint should answer with.
	 */
	public function test_rest_endpoint__should_answer_a_service_error_with_its_status_or_500( $status, $expected_status ) {
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );
		$this->answer_service_with( $status, array( 'error' => 'The service refused the vote.' ) );

		$response = $this->send_vote();

		$this->assertSame( $expected_status, $response->get_status(), "A $status from the service should answer $expected_status." );
		$this->assertSame( 'The service refused the vote.', $response->get_data()['message'], 'The error should keep the message of the service.' );
	}

	public function data_service_errors() {
		return array(
			'a 400 stays a 400' => array( 400, 400 ),
			'a 403 stays a 403' => array( 403, 403 ),
			'a 500 stays a 500' => array( 500, 500 ),
			'a 429 becomes 500' => array( 429, 500 ),
			'a 502 becomes 500' => array( 502, 500 ),
		);
	}

	public function test_rest_endpoint__should_refuse_a_view_only_user() {
		$this->switch_to_user( $this->create_view_only_user_of_analytics() );
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );

		$response = $this->send_vote();

		$this->assertSame( 403, $response->get_status(), 'A view-only user should be refused.' );
		$this->assertSame( 'rest_forbidden', $response->get_data()['code'], 'The vote of a view-only user should be refused by the permission check of the datapoint.' );
		$this->assertSame( array(), $this->service_requests, 'No request should reach the service for a view-only user.' );
	}

	public function test_rest_endpoint__should_refuse_an_administrator_who_has_not_connected_site_kit() {
		$this->switch_to_user( $this->factory()->user->create( array( 'role' => 'administrator' ) ) );
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );

		$response = $this->send_vote();

		$this->assertSame( 403, $response->get_status(), 'An administrator who has not connected Site Kit should be refused.' );
		$this->assertSame( 'rest_forbidden', $response->get_data()['code'], 'The vote of an administrator who has not connected Site Kit should be refused by the permission check of the datapoint.' );
		$this->assertSame( array(), $this->service_requests, 'No request should reach the service for an administrator who has not connected Site Kit.' );
	}

	public function test_rest_endpoint__should_send_the_vote_with_the_voters_own_token_when_analytics_is_shared_with_them() {
		$voter_id = $this->factory()->user->create( array( 'role' => 'administrator' ) );

		( new Module_Sharing_Settings( $this->options ) )->set(
			array( Analytics_4::MODULE_SLUG => array( 'sharedRoles' => array( 'administrator' ) ) )
		);
		$this->authenticate_user( $voter_id, array( Analytics_4::READONLY_SCOPE ) );
		( new Authentication( $this->context, $this->options, new User_Options( $this->context, $voter_id ) ) )
			->get_oauth_client()
			->set_token( array( 'access_token' => 'voter-token' ) );

		$this->switch_to_user( $voter_id );
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );
		$this->answer_service_with( 200, array() );

		$response = $this->send_vote();

		$this->assertSame( 200, $response->get_status(), 'An administrator who has connected their own Google account should be able to vote.' );
		$this->assertCount( 1, $this->service_requests, 'The vote of an administrator who has connected their own Google account should be sent to the service.' );
		$this->assertSame( $this->get_service_url( '/v1/ai/feedback' ), $this->service_requests[0]['url'], 'The vote of an administrator who has connected their own Google account should be sent to the feedback endpoint of the service.' );
		$this->assertSame( 'Bearer voter-token', $this->service_requests[0]['args']['headers']['Authorization'] ?? null, 'The vote should run with the voter’s own token, not with the token of the administrator who owns Analytics, even when Analytics is shared with the voter’s role.' );
	}

	public function test_create_request__should_send_nothing_when_the_token_cannot_be_refreshed() {
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );

		$request = $this->analytics->get_datapoint_definition( 'POST:conversion-insights-feedback' )->create_request(
			new Data_Request(
				'POST',
				'modules',
				'analytics-4',
				'conversion-insights-feedback',
				array(
					'interactionID' => '01M4B0KB2E2VWF72GMV1X4BE08',
					'scenario'      => 'GROWTH_VOL_UP_CR_UP_NOT_SEASONAL',
					'sentiment'     => 'POSITIVE',
					'reasons'       => array(),
				)
			)
		);

		$response = $request( $this->create_client_whose_token_refresh_fails( new Google_OAuth_Exception( 'invalid_grant' ) ) );

		$this->assertWPError( $response, 'A vote whose token refresh Google refuses should give an error.' );
		$this->assertSame( array( 'status' => 403 ), $response->get_error_data(), 'The error should have status 403.' );
		$this->assertSame( array(), $this->service_requests, 'No vote should reach the service without an access token.' );
	}

	public function test_rest_endpoint__should_not_be_registered_without_the_feature_flag() {
		$response = $this->send_vote();

		$this->assertSame( 400, $response->get_status(), 'A vote should answer 400 without the `siteGoalsInsights` feature flag.' );
		$this->assertSame( 'invalid_datapoint', $response->get_data()['code'], 'The error should have the `invalid_datapoint` code.' );
	}

	public function test_rest_endpoint__should_not_register_the_traffic_insight_feedback_without_its_feature_flag() {
		$this->enable_insight_datapoints( array( 'siteGoalsInsights' ) );

		$response = $this->send_vote( array( 'part' => 'analysis' ), 'benchmarking-insight-feedback' );

		$this->assertSame( 400, $response->get_status(), 'A vote on the traffic insight should answer 400 without the `trafficInsights` feature flag.' );
		$this->assertSame( 'invalid_datapoint', $response->get_data()['code'], 'A vote on the traffic insight should get the `invalid_datapoint` code without the `trafficInsights` feature flag.' );
	}
}
