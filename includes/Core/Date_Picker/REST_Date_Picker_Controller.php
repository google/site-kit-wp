<?php
/**
 * Class Google\Site_Kit\Core\Date_Picker\REST_Date_Picker_Controller
 *
 * @package   Google\Site_Kit\Core\Date_Picker
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Date_Picker;

use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\REST_API\REST_Route;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use WP_REST_Request;
use WP_REST_Response;
use WP_REST_Server;

/**
 * Class for handling the REST routes of the date picker usage record.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class REST_Date_Picker_Controller {

	/**
	 * Date_Picker_Settings instance.
	 *
	 * @since n.e.x.t
	 * @var Date_Picker_Settings
	 */
	protected $settings;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param Date_Picker_Settings $settings Date_Picker_Settings instance.
	 */
	public function __construct( Date_Picker_Settings $settings ) {
		$this->settings = $settings;
	}

	/**
	 * Registers functionality through WordPress hooks.
	 *
	 * @since n.e.x.t
	 */
	public function register() {
		add_filter(
			'googlesitekit_rest_routes',
			function ( $routes ) {
				return array_merge( $routes, $this->get_rest_routes() );
			}
		);

		add_filter(
			'googlesitekit_apifetch_preload_paths',
			function ( $paths ) {
				return array_merge(
					$paths,
					array(
						'/' . REST_Routes::REST_ROOT . '/core/site/data/date-picker-usage',
					)
				);
			}
		);
	}

	/**
	 * Gets REST route instances.
	 *
	 * @since n.e.x.t
	 *
	 * @return REST_Route[] List of REST_Route objects.
	 */
	protected function get_rest_routes() {
		$can_view_dashboard = function () {
			return current_user_can( Permissions::VIEW_DASHBOARD );
		};

		return array(
			new REST_Route(
				'core/site/data/date-picker-usage',
				array(
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => function () {
						return new WP_REST_Response( $this->settings->get() );
					},
					'permission_callback' => $can_view_dashboard,
				)
			),
			new REST_Route(
				'core/site/data/date-picker-usage',
				array(
					'methods'             => WP_REST_Server::CREATABLE,
					'callback'            => function ( WP_REST_Request $request ) {
						$mode = $request['data']['mode'];
						// The default range is always a preset, so any other kind of selection is not the default.
						$is_active = $request['data']['active'] || 'preset' !== $mode;

						return new WP_REST_Response( $this->settings->record_usage( $mode, $is_active ) );
					},
					'permission_callback' => $can_view_dashboard,
					'args'                => array(
						'data' => array(
							'type'       => 'object',
							'required'   => true,
							'properties' => array(
								'mode'   => array(
									'type'     => 'string',
									'required' => true,
									'enum'     => Date_Picker_Settings::ALLOWED_MODES,
								),
								'active' => array(
									'type'     => 'boolean',
									'required' => true,
								),
							),
						),
					),
				)
			),
		);
	}
}
