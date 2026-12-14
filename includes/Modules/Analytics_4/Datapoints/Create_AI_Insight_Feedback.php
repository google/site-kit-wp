<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Datapoints\Create_AI_Insight_Feedback
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Datapoints
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Datapoints;

use Google\Site_Kit\Core\Modules\Schema_Aware_Datapoint;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\REST_API\Data_Request;
use Google\Site_Kit\Core\REST_API\Exception\Invalid_Param_Exception;
use Google\Site_Kit\Core\REST_API\Exception\Missing_Required_Param_Exception;

/**
 * Class for the datapoints that send a vote on a generated insight to the
 * Site Kit service, such as `POST:conversion-insights-feedback` for the Site
 * Goals insight.
 *
 * The service links the vote to the generation that wrote the insight through
 * the insight's `interactionID`. The `scenario` is sent as the insight had it,
 * because the service accepts only the scenario codes it writes into insights.
 *
 * Each insight has a datapoint of its own, which names the insight's
 * `feature` for the service. An insight that has parts, each with its own
 * text, also lists them, and a vote then names the part it is about.
 *
 * The datapoint is not shareable, so a vote always runs with the current
 * user's own Google account, never with the module owner's.
 *
 * @since 1.194.0
 * @access private
 * @ignore
 */
class Create_AI_Insight_Feedback extends AI_Insight_Datapoint implements Schema_Aware_Datapoint {

	/**
	 * The statuses of the service's answer that the datapoint passes on. The
	 * service refuses a vote with a 400 or a 403. The datapoint answers any
	 * other failure, such as a 429, with a 500.
	 *
	 * @since 1.194.0
	 */
	const PASSED_ERROR_STATUSES = array( 400, 403 );

	/**
	 * The most reasons a vote can have.
	 *
	 * @since 1.194.0
	 */
	const MAX_REASONS = 5;

	/**
	 * The insight's name for the service, such as `conversion`.
	 *
	 * @since 1.194.0
	 * @var string
	 */
	private $feature;

	/**
	 * The parts of the insight a vote can be about, or an empty list for an
	 * insight without parts.
	 *
	 * @since 1.194.0
	 * @var string[]
	 */
	private $insight_parts;

	/**
	 * Constructor.
	 *
	 * @since 1.194.0
	 *
	 * @param array $definition Definition fields, with the `feature` that names the insight for the service and, for an insight with parts, its `insight_parts`.
	 */
	public function __construct( array $definition ) {
		parent::__construct( $definition );

		$this->feature       = $definition['feature'];
		$this->insight_parts = $definition['insight_parts'] ?? array();
	}

	/**
	 * Checks whether the current user is allowed to access the datapoint.
	 *
	 * The vote is sent with the current user's own Google account, so a
	 * view-only user, and an administrator who hasn't connected Site Kit, are
	 * refused before anything is sent.
	 *
	 * @since 1.194.0
	 *
	 * @return bool True if the current user has connected their own Google account, false otherwise.
	 */
	public function permission_callback() {
		return current_user_can( Permissions::VIEW_AUTHENTICATED_DASHBOARD );
	}

	/**
	 * Gets the schema of the parameters the datapoint accepts.
	 *
	 * The schema has no `pattern` for `interactionID`, no `minLength` for
	 * `scenario`, and no `maxItems` for `reasons`, because WordPress checks
	 * those only from version 5.5. `create_request()` checks them instead.
	 *
	 * @since 1.194.0
	 *
	 * @return array Map of parameter names to their schemas.
	 */
	public function get_args_schema() {
		$schema = array(
			'interactionID' => array(
				'type'     => 'string',
				'required' => true,
			),
			'scenario'      => array(
				'type'     => 'string',
				'required' => true,
			),
			'sentiment'     => array(
				'type'     => 'string',
				'enum'     => array( 'POSITIVE', 'NEGATIVE' ),
				'required' => true,
			),
			'reasons'       => array(
				'type'    => 'array',
				'items'   => array(
					'type' => 'string',
				),
				'default' => array(),
			),
		);

		if ( ! empty( $this->insight_parts ) ) {
			$schema['part'] = array(
				'type'     => 'string',
				'enum'     => $this->insight_parts,
				'required' => true,
			);
		}

		return $schema;
	}

	/**
	 * Creates a request object.
	 *
	 * @since 1.194.0
	 *
	 * @param Data_Request $data_request Data request object.
	 * @return callable Closure that sends the vote. It returns `success` as true, or an error.
	 * @throws Invalid_Param_Exception Thrown when `interactionID` isn't a ULID, or there are more than five `reasons`.
	 * @throws Missing_Required_Param_Exception Thrown when `scenario` is empty.
	 */
	public function create_request( Data_Request $data_request ) {
		$interaction_id = $data_request['interactionID'];
		$scenario       = $data_request['scenario'];
		$reasons        = $data_request['reasons'];

		// A ULID is 26 characters of Crockford's Base32, which leaves out
		// the letters I, L, O, and U. `\z` ends the match at the end of the
		// string, where `$` would also accept a line break after the ID.
		if ( ! preg_match( '/^[0-9A-HJKMNP-TV-Z]{26}\z/', $interaction_id ) ) {
			throw new Invalid_Param_Exception( 'interactionID' );
		}

		if ( empty( $scenario ) ) {
			throw new Missing_Required_Param_Exception( 'scenario' );
		}

		if ( count( $reasons ) > self::MAX_REASONS ) {
			throw new Invalid_Param_Exception( 'reasons' );
		}

		$feedback = array(
			'interaction_id' => $interaction_id,
			'feature'        => $this->feature,
			'scenario_code'  => $scenario,
			'sentiment'      => $data_request['sentiment'],
		);

		if ( ! empty( $this->insight_parts ) ) {
			$feedback['insight_part'] = $data_request['part'];
		}

		if ( ! empty( $reasons ) ) {
			$feedback['reasons'] = $reasons;
		}

		return function ( $client ) use ( $feedback ) {
			$access_token = $this->get_access_token( $client );

			if ( is_wp_error( $access_token ) ) {
				return $access_token;
			}

			$response = $this->get_google_proxy()->send_ai_feedback( $this->get_credentials(), $access_token, $feedback );

			if ( is_wp_error( $response ) ) {
				return $this->get_error( $response );
			}

			return array( 'success' => true );
		};
	}
}
