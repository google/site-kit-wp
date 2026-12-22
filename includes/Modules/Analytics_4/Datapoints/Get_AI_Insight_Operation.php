<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Datapoints\Get_AI_Insight_Operation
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
use WP_Error;

/**
 * Class for the `GET` datapoint of a generated insight, such as
 * `GET:benchmarking-insight`, which reads the operation that generates the
 * insight.
 *
 * The browser reads the operation that the insight's `POST` datapoint
 * returned until it is done. Reading an operation doesn't count against the
 * service's rate limit and starts no work, and a failed generation shows as a
 * failed operation, so the browser never has to ask for the insight again to
 * find out whether it is coming.
 *
 * Every insight's operation is read from the same endpoint of the service, so
 * each insight's `GET` datapoint is an instance of this class, with the
 * insight's reader for the response of a succeeded operation.
 *
 * The datapoint is shareable, so on a view-only dashboard of a role that
 * Analytics is shared with, the request runs with the module owner's Google
 * account, as the reports the insight describes do.
 *
 * @since 1.193.0
 * @since 1.194.0 Renamed from `Get_Conversion_Insight`, and reads the insight with the reader of the insight it is defined for.
 * @since 1.194.0 Declares itself shareable and checks its permission, both moved from `AI_Insight_Datapoint`.
 * @access private
 * @ignore
 */
class Get_AI_Insight_Operation extends AI_Insight_Datapoint implements Schema_Aware_Datapoint {

	/**
	 * The statuses of a failed read of an operation that the browser acts on.
	 *
	 * The service refuses a read with a 400, a 403 or a 404, and never with a
	 * 409 or a 429, since a read doesn't count against its rate limit. Any
	 * other failure of the read, such as a 503 for a read that ran past its
	 * time limit, is a 500, so the browser never takes a failed read for an
	 * operation that an instance shutdown interrupted. Only an operation that
	 * failed with code 503 is a 503.
	 *
	 * @since 1.193.0
	 */
	const PASSED_ERROR_STATUSES = array( 400, 403, 404 );

	/**
	 * The longest operation ID the datapoint accepts.
	 *
	 * @since 1.193.0
	 */
	const MAX_OPERATION_ID_LENGTH = 256;

	/**
	 * Checks if the datapoint is shareable.
	 *
	 * @since 1.194.0
	 *
	 * @return bool True, so a view-only user's request runs with the module owner's Google account.
	 */
	public function is_shareable() {
		return true;
	}

	/**
	 * Checks whether the current user is allowed to access the datapoint.
	 *
	 * The generated insight is part of the shared dashboard, so a view-only
	 * user has to reach the datapoint.
	 *
	 * @since 1.193.0
	 * @since 1.194.0 Moved from `AI_Insight_Datapoint`.
	 *
	 * @return bool True if the current user can view the dashboard, false otherwise.
	 */
	public function permission_callback() {
		return current_user_can( Permissions::VIEW_DASHBOARD );
	}

	/**
	 * Gets the schema of the parameters the datapoint accepts.
	 *
	 * `create_request()` also checks that `operationID` isn't empty, which a
	 * required string can be, and its length, because WordPress checks
	 * `maxLength` only from version 5.5.
	 *
	 * @since 1.193.0
	 *
	 * @return array Map of parameter names to their schemas.
	 */
	public function get_args_schema() {
		return array(
			'operationID' => array(
				'type'      => 'string',
				'required'  => true,
				'maxLength' => self::MAX_OPERATION_ID_LENGTH,
			),
		);
	}

	/**
	 * Creates a request object.
	 *
	 * @since 1.193.0
	 *
	 * @param Data_Request $data_request Data request object.
	 * @return callable Closure that reads the operation. It returns `done` and `state`, with the `insight` once the operation succeeded, or with the seconds to wait before the next read as `retryAfter` while it runs, when the service sent them; or an error, such as a 503 when an instance shutdown interrupted the operation, or a 500 when the generation failed.
	 * @throws Missing_Required_Param_Exception Thrown when `operationID` is missing.
	 * @throws Invalid_Param_Exception Thrown when `operationID` isn't a string of at most `MAX_OPERATION_ID_LENGTH` characters.
	 */
	public function create_request( Data_Request $data_request ) {
		$operation_id = $data_request['operationID'];

		if ( empty( $operation_id ) ) {
			throw new Missing_Required_Param_Exception( 'operationID' );
		}

		// Code that calls `create_request()` directly skips the schema, so the
		// type is checked here too.
		if ( ! is_string( $operation_id ) || strlen( $operation_id ) > self::MAX_OPERATION_ID_LENGTH ) {
			throw new Invalid_Param_Exception( 'operationID' );
		}

		return function ( $client ) use ( $operation_id ) {
			$access_token = $this->get_access_token( $client );

			if ( is_wp_error( $access_token ) ) {
				return $access_token;
			}

			$operation = $this->get_google_proxy()->get_ai_operation( $this->get_credentials(), $access_token, $operation_id );

			if ( is_wp_error( $operation ) ) {
				return $this->get_error( $operation );
			}

			return $this->parse_operation( $operation );
		};
	}

	/**
	 * Gets the state of an operation, and its insight once it succeeded.
	 *
	 * @since 1.193.0
	 *
	 * @param mixed $operation The operation, as the service returned it.
	 * @return array|WP_Error The state as `done` and `state`, with the `insight` once the operation succeeded, or with `retryAfter` while it runs, when the service sent it; or an error when it failed.
	 */
	private function parse_operation( $operation ) {
		$reader = $this->get_insight_reader();

		if ( ! is_array( $operation ) ) {
			return $reader->get_invalid_response_error();
		}

		$state = isset( $operation['state'] ) ? $operation['state'] : '';

		if ( 'FAILED' === $state ) {
			return $reader->get_failed_operation_error( isset( $operation['error'] ) ? $operation['error'] : array() );
		}

		if ( 'SUCCEEDED' === $state ) {
			if ( ! isset( $operation['response'] ) || ! is_array( $operation['response'] ) ) {
				return $reader->get_invalid_response_error();
			}

			$insight = $reader->read( $operation['response'] );

			if ( is_wp_error( $insight ) ) {
				return $insight;
			}

			return array(
				'done'    => true,
				'state'   => 'SUCCEEDED',
				'insight' => $insight,
			);
		}

		// A done operation is either succeeded or failed.
		if ( ! empty( $operation['done'] ) ) {
			return $reader->get_invalid_response_error();
		}

		return $this->with_retry_after(
			array(
				'done'  => false,
				'state' => 'RUNNING',
			),
			$operation
		);
	}
}
