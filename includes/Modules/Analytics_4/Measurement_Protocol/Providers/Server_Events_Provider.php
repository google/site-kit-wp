<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Server_Events_Provider
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Util\Post_Title;
use Google\Site_Kit\Core\Util\URL;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Throwable;
use WP_Post;

/**
 * Base class for a provider of server-side events, which adds events to the collector from WordPress hooks.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
abstract class Server_Events_Provider {

	/**
	 * Provider slug, which each provider sets.
	 *
	 * @since n.e.x.t
	 */
	const SLUG = '';

	/**
	 * Plugin context.
	 *
	 * @since n.e.x.t
	 * @var Context
	 */
	protected $context;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param Context $context Plugin context.
	 */
	public function __construct( Context $context ) {
		$this->context = $context;
	}

	/**
	 * Checks whether the provider is active.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if the provider is active, otherwise false.
	 */
	public function is_active() {
		return false;
	}

	/**
	 * Gets the names of the events that the provider sends.
	 *
	 * @since n.e.x.t
	 *
	 * @return array List of event names.
	 */
	abstract public function get_event_names();

	/**
	 * Registers the hooks that add the provider's events to the collector.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	abstract public function register_hooks( Event_Collector $collector );

	/**
	 * Gets the names of the events that the provider sends, as one comma-separated string.
	 *
	 * @since n.e.x.t
	 *
	 * @return string Comma-separated list of event names.
	 */
	public function get_debug_data() {
		return implode( ', ', $this->get_event_names() );
	}

	/**
	 * Gets the params of an event that has a `method`.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $method Value of the `method` param.
	 * @return array Param `method`, then `googlesitekit_event_provider` set to the provider's slug, then the params of the
	 *               page the referer names.
	 */
	protected function get_event_params( $method ) {
		return array_merge(
			array(
				'method'                       => $method,
				'googlesitekit_event_provider' => static::SLUG,
			),
			$this->get_referer_params()
		);
	}

	/**
	 * Gets the address and title of the page the visitor came from, as the referer of the request names it.
	 *
	 * @since n.e.x.t
	 *
	 * @return array Params `page_location` and `page_title`. Where the page is a published post of a viewable post type,
	 *               `page_location` is its permalink. Otherwise `page_location` is the referer with no query string or
	 *               fragment, and there is no `page_title`. An empty array where the referer is missing or is not a page
	 *               of the site.
	 */
	protected function get_referer_params() {
		$referer       = (string) $this->context->input()->filter( INPUT_SERVER, 'HTTP_REFERER' );
		$referer_parts = URL::parse( $referer );
		$home_parts    = URL::parse( home_url() );

		// The path is compared too, because a site in a subdirectory, such as a
		// site of a multisite network, shares its host with other sites.
		if (
			( $referer_parts['scheme'] ?? null ) !== $home_parts['scheme']
			|| ( $referer_parts['host'] ?? null ) !== $home_parts['host']
			|| ( $referer_parts['port'] ?? null ) !== ( $home_parts['port'] ?? null )
			|| 0 !== strpos( trailingslashit( $referer_parts['path'] ?? '' ), trailingslashit( $home_parts['path'] ?? '' ) )
		) {
			return array();
		}

		// On the main site of a network of sites in subdirectories, `home_url()`
		// has no path, so the check above lets the other sites' addresses through.
		if ( is_multisite() ) {
			$site = get_site_by_path( $referer_parts['host'], $referer_parts['path'] ?? '/' );

			if ( ! $site || get_current_blog_id() !== (int) $site->blog_id ) {
				return array();
			}
		}

		// `url_to_postid()` gets the whole referer, with its query string, because
		// with plain permalinks the query string names the post, such as `?p=5`.
		// It removes the fragment itself.
		// phpcs:ignore WordPressVIPMinimum.Functions.RestrictedFunctions.url_to_postid_url_to_postid -- It runs once for an event, not on each page view.
		$post_id = url_to_postid( $referer );
		// `get_post( 0 )` would return the global post. `url_to_postid()` returns
		// the ID in `?p=` even when no such post exists, so `$post` can be null.
		$post = $post_id ? get_post( $post_id ) : null;

		// The visitor's browser sends the referer, so anyone can put the ID of a
		// draft in `?p=`, and Site Kit would send that unpublished title to Analytics.
		if ( $post && $this->is_public_post( $post ) ) {
			return array(
				'page_location' => get_permalink( $post ),
				'page_title'    => Post_Title::get_plain_title( $post ),
			);
		}

		return array(
			'page_location' => preg_replace( '/[?#].*/s', '', $referer ),
		);
	}

	/**
	 * Checks whether a post has a public page.
	 *
	 * @since n.e.x.t
	 *
	 * @param WP_Post $post The post.
	 * @return bool True for a published post of a viewable post type.
	 */
	protected function is_public_post( WP_Post $post ) {
		// An attachment's `post_status` is `inherit`, and `get_post_status()` gives it
		// the status of the post it is attached to, or `publish` when it has none.
		return 'publish' === get_post_status( $post ) && is_post_type_viewable( $post->post_type );
	}

	/**
	 * Checks whether the request asks for a part of a file that does not start at its first byte.
	 *
	 * A browser that resumes a download asks for the rest of the file in a request of its own, with a `Range` header
	 * such as `bytes=1024-`.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if the request has a `Range` header that does not start at the first byte, otherwise false.
	 */
	protected function is_request_for_later_part() {
		$range = (string) $this->context->input()->filter( INPUT_SERVER, 'HTTP_RANGE' );

		return '' !== $range && 0 !== stripos( $range, 'bytes=0-' );
	}

	/**
	 * Runs a callback, and catches any error it throws.
	 *
	 * @since n.e.x.t
	 *
	 * @param callable $callback Callback to run.
	 */
	protected function run_safely( callable $callback ) {
		try {
			$callback();
		} catch ( Throwable $error ) { // phpcs:ignore Generic.CodeAnalysis.EmptyStatement.DetectedCatch
			// The hooks run in the visitor's request, such as the one that posts a
			// comment, so an error would show the visitor an error page in place of
			// the next page.
		}
	}

	/**
	 * Adds a callback to an action, run through `run_safely()`.
	 *
	 * @since n.e.x.t
	 *
	 * @param string   $hook_name     Name of the action.
	 * @param callable $callback      Callback that takes the action's arguments.
	 * @param int      $accepted_args Optional. Number of arguments the callback takes. Default 1.
	 * @param int      $priority      Optional. Priority of the callback. Default 10.
	 */
	protected function add_action_safely( $hook_name, callable $callback, $accepted_args = 1, $priority = 10 ) {
		add_action(
			$hook_name,
			// A plugin can fire the action with fewer arguments than the callback takes, and PHP then throws an
			// `ArgumentCountError`. The arguments reach the callback inside `run_safely()`, so that error is caught.
			fn ( ...$args ) => $this->run_safely( fn () => $callback( ...$args ) ),
			$priority,
			$accepted_args
		);
	}
}
