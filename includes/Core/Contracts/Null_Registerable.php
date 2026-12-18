<?php
/**
 * Class Google\Site_Kit\Core\Contracts\Null_Registerable
 *
 * @package   Google\Site_Kit\Core\Contracts
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Contracts;

/**
 * A service that does nothing when registered.
 *
 * Lets wiring code decide a condition once, e.g. a feature flag:
 * `$flags->enabled( 'x' ) ? new X() : new Null_Registerable()`.
 *
 * @since n.e.x.t
 */
final class Null_Registerable implements Registerable {

	/**
	 * Does nothing.
	 *
	 * @since n.e.x.t
	 */
	public function register() {
	}
}
