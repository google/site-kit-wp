<?php
/**
 * Interface Google\Site_Kit\Core\Contracts\Registerable
 *
 * @package   Google\Site_Kit\Core\Contracts
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Contracts;

/**
 * A service that adds its WordPress hooks when registered.
 *
 * `register()` only adds hooks. Real work happens on first use or inside the
 * hook callbacks, so the order in which services are registered doesn't matter.
 *
 * @since n.e.x.t
 */
interface Registerable {

	/**
	 * Adds the service's WordPress hooks.
	 *
	 * @since n.e.x.t
	 */
	public function register();
}
