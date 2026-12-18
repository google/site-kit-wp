<?php
/**
 * Class Google\Site_Kit\Core\Assets\Asset_Enqueuer
 *
 * @package   Google\Site_Kit\Core\Assets
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Assets;

use Google\Site_Kit\Core\Contracts\Registerable;
use Google\Site_Kit\Core\Permissions\Permissions;

/**
 * Enqueues the assets of each context on the WordPress hook for that context.
 *
 * @since n.e.x.t
 */
final class Asset_Enqueuer implements Registerable {

	/**
	 * The asset context enqueued on each hook.
	 */
	const CONTEXT_BY_HOOK = array(
		'admin_print_scripts-edit.php' => Asset::CONTEXT_ADMIN_POSTS,
		'admin_enqueue_scripts'        => Asset::CONTEXT_ADMIN_GLOBAL,
		'enqueue_block_assets'         => Asset::CONTEXT_ADMIN_BLOCK_EDITOR,
		'enqueue_block_editor_assets'  => Asset::CONTEXT_ADMIN_POST_EDITOR,
	);

	/**
	 * Assets instance.
	 *
	 * @var Assets
	 */
	private $assets;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param Assets $assets Assets instance.
	 */
	public function __construct( Assets $assets ) {
		$this->assets = $assets;
	}

	/**
	 * Adds a hook for each context, for users who can use Site Kit.
	 *
	 * @since n.e.x.t
	 */
	public function register() {
		if ( ! current_user_can( Permissions::VIEW_SPLASH ) && ! current_user_can( Permissions::VIEW_DASHBOARD ) ) {
			return;
		}

		foreach ( array_keys( self::CONTEXT_BY_HOOK ) as $hook ) {
			// Block assets are also enqueued on the front end, where Site Kit doesn't need them.
			if ( 'enqueue_block_assets' === $hook && ! is_admin() ) {
				continue;
			}
			add_action( $hook, array( $this, 'enqueue_for_current_hook' ) );
		}
	}

	/**
	 * Enqueues the assets of the context that belongs to the hook being run.
	 *
	 * @since n.e.x.t
	 */
	public function enqueue_for_current_hook() {
		$context = self::CONTEXT_BY_HOOK[ current_filter() ] ?? null;

		// On the posts list, assets load only for the 'post' post type.
		if ( Asset::CONTEXT_ADMIN_POSTS === $context && 'post' !== ( $GLOBALS['post_type'] ?? null ) ) {
			return;
		}

		if ( $context ) {
			$this->assets->enqueue_context( $context );
		}
	}
}
