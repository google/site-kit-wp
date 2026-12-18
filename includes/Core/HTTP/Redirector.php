<?php
/**
 * Class Google\Site_Kit\Core\HTTP\Redirector
 *
 * @package   Google\Site_Kit\Core\HTTP
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\HTTP;

use Google\Site_Kit\Core\Util\Exit_Handler;

/**
 * Redirects and ends the request.
 *
 * Replaces `wp_safe_redirect(); exit;` pairs. Integration tests keep catching
 * redirects with `RedirectException`, which `TestCase` throws from the
 * `wp_redirect_status` filter before the exit runs. Tests of a single class
 * can pass a fake Redirector instead.
 *
 * @since n.e.x.t
 */
class Redirector {

	/**
	 * Exit handler.
	 *
	 * @var Exit_Handler
	 */
	private $exit_handler;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param Exit_Handler $exit_handler Optional. Exit handler. Default is a new instance.
	 */
	public function __construct( ?Exit_Handler $exit_handler = null ) {
		$this->exit_handler = $exit_handler ?: new Exit_Handler();
	}

	/**
	 * Redirects to a URL on an allowed host, then ends the request.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $url URL to redirect to.
	 */
	public function redirect( $url ) {
		wp_safe_redirect( $url ); // phpcs:ignore WordPressVIPMinimum.Security.ExitAfterRedirect.NoExit -- Exit_Handler ends the request on the next line.
		$this->exit_handler->invoke();
	}
}
