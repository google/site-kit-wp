<?php
/**
 * Interface Google\Site_Kit\Core\Assets\Client_Data_Provider
 *
 * @package   Google\Site_Kit\Core\Assets
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Assets;

/**
 * Curates a named block of data for the client.
 *
 * A provider says what data the client gets, not how it gets there. `Assets`
 * delivers it, today as a JS global on a `Script_Data` asset.
 *
 * @since n.e.x.t
 */
interface Client_Data_Provider {

	/**
	 * Gets the stable name of this block of client data, e.g. `base`.
	 *
	 * @since n.e.x.t
	 *
	 * @return string Name.
	 */
	public function get_name(): string;

	/**
	 * Gets the data.
	 *
	 * @since n.e.x.t
	 *
	 * @return array Data.
	 */
	public function get_data(): array;
}
