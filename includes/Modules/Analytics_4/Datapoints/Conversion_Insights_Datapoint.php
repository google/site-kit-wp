<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Datapoints\Conversion_Insights_Datapoint
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Datapoints
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Datapoints;

use Google\Site_Kit\Core\Permissions\Permissions;
use WP_Error;

/**
 * Base class for the two datapoints of the Site Goals insight:
 * `POST:conversion-insights`, which asks for the insight, and
 * `GET:conversion-insights`, which reads the operation that generates it.
 *
 * They are shareable, so on a view-only dashboard of a role that Analytics is
 * shared with, the request runs with the module owner's Google account, as the
 * reports the insight describes do.
 *
 * @since 1.193.0
 * @since n.e.x.t Declares the datapoints shareable and checks their permission, both moved from `AI_Insight_Datapoint`.
 * @access private
 * @ignore
 */
abstract class Conversion_Insights_Datapoint extends AI_Insight_Datapoint {

	/**
	 * The code of the error for a service response the datapoint can't read.
	 *
	 * @since 1.193.0
	 */
	const INVALID_RESPONSE_ERROR_CODE = 'invalid_conversion_insight_response';

	/**
	 * Checks if the datapoint is shareable.
	 *
	 * @since n.e.x.t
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
	 * user has to reach the datapoint. Declaring the check matters for a
	 * `POST` datapoint in particular: without it, the module data route lets
	 * only users who can manage options write.
	 *
	 * @since 1.193.0
	 * @since n.e.x.t Moved from `AI_Insight_Datapoint`.
	 *
	 * @return bool True if the current user can view the dashboard, false otherwise.
	 */
	public function permission_callback() {
		return current_user_can( Permissions::VIEW_DASHBOARD );
	}

	/**
	 * Gets the insight from the service's answer.
	 *
	 * The service writes one insight for the one entry the request sends, so
	 * the insight is the first entry of `insights`. Its texts are the model's
	 * output, so they pass through unchanged, and the browser renders them as
	 * text. An insight without a `text` is an answer the datapoint can't read,
	 * rather than an empty insight, and an `actionableRecommendation` that
	 * isn't a string is null. `interactionID` and `scenario` are the ones the
	 * feedback endpoint checks a vote against, so they pass through unchanged
	 * too.
	 *
	 * @since 1.193.0
	 *
	 * @param array $response The service's answer, or the response of a succeeded operation.
	 * @return array|null|WP_Error The insight, with `interactionID`, `scenario`, `code`, `text` and `actionableRecommendation`; null when the service wrote no insight: `insights` is missing or empty, its first entry isn't an object, or that entry has the code `NO_INSIGHT`; or an error with status 500 when the insight has no `text`.
	 */
	protected function get_insight( array $response ) {
		$entry = $response['insights'][0] ?? null;

		if ( ! is_array( $entry ) || 'NO_INSIGHT' === ( $entry['code'] ?? null ) ) {
			return null;
		}

		if ( ! isset( $entry['text'] ) || ! is_string( $entry['text'] ) || '' === $entry['text'] ) {
			return $this->get_invalid_response_error();
		}

		return array(
			'interactionID'            => $this->get_string( $response, 'interaction_id' ),
			'scenario'                 => $this->get_string( $response, 'scenario' ),
			'code'                     => $this->get_string( $entry, 'code' ),
			'text'                     => $entry['text'],
			'actionableRecommendation' => $this->get_string( $entry, 'actionable_recommendation' ),
		);
	}

	/**
	 * Gets a field of the service's answer that the browser reads as text.
	 *
	 * @since 1.193.0
	 *
	 * @param array  $entry The answer, or the entry of `insights`, the field is in.
	 * @param string $field The name of the field.
	 * @return string|null The field, or null when it is missing or not a string.
	 */
	private function get_string( array $entry, $field ) {
		return isset( $entry[ $field ] ) && is_string( $entry[ $field ] ) ? $entry[ $field ] : null;
	}
}
