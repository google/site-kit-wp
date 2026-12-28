<?php
/**
 * Supported_REST_EndpointsTest
 *
 * @package   Google\Site_Kit\Tests
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use WP_REST_Request;

/**
 * Covers the REST endpoints Site Kit supports for external use: the module report endpoints.
 *
 * Unlike the rest of what Site Kit registers (see Registration_SnapshotTest),
 * these must keep working for code outside Site Kit, so they are checked
 * directly rather than through a snapshot.
 *
 * @group Root
 */
class Supported_REST_EndpointsTest extends TestCase {

	use RestTestTrait;

	/**
	 * Module slug and datapoint of each supported report endpoint.
	 */
	const REPORT_ENDPOINTS = array(
		array( 'analytics-4', 'report' ),
		array( 'search-console', 'searchanalytics' ),
	);

	public function tear_down() {
		parent::tear_down();
		unset( $GLOBALS['wp_rest_server'] );
	}

	public function data_report_endpoints() {
		$data = array();
		foreach ( self::REPORT_ENDPOINTS as list( $slug, $datapoint ) ) {
			$data[ "$slug $datapoint" ] = array( $slug, $datapoint );
		}
		return $data;
	}

	/**
	 * @dataProvider data_report_endpoints
	 *
	 * @param string $slug      Module slug.
	 * @param string $datapoint Datapoint name.
	 */
	public function test_report_endpoint_datapoint_exists( $slug, $datapoint ) {
		$module = ( new Modules( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->get_module( $slug );

		$this->assertContains( $datapoint, $module->get_datapoints(), "The $slug module should provide the $datapoint datapoint." );
	}

	/**
	 * @dataProvider data_report_endpoints
	 *
	 * @param string $slug      Module slug.
	 * @param string $datapoint Datapoint name.
	 */
	public function test_report_endpoint_is_routed_and_requires_permission( $slug, $datapoint ) {
		$this->register_rest_routes();

		$response = rest_get_server()->dispatch(
			new WP_REST_Request( 'GET', '/' . REST_Routes::REST_ROOT . "/modules/$slug/data/$datapoint" )
		);

		$this->assertContains(
			$response->get_status(),
			array( 401, 403 ),
			"GET $slug/data/$datapoint should be routed, and refused without permission."
		);
	}
}
