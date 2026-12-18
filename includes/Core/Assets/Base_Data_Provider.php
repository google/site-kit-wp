<?php
/**
 * Class Google\Site_Kit\Core\Assets\Base_Data_Provider
 *
 * @package   Google\Site_Kit\Core\Assets
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Assets;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Util\Date;
use Google\Site_Kit\Core\Util\Feature_Flags;
use Google\Site_Kit\Core\Util\Plugin_Status;
use Google\Site_Kit\Core\Util\Product_Post_Type;
use Google\Site_Kit\Core\Util\URL;

/**
 * Provides the base client data.
 *
 * @since n.e.x.t
 */
final class Base_Data_Provider implements Client_Data_Provider {

	/**
	 * Plugin context.
	 *
	 * @var Context
	 */
	private $context;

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
	 * Gets the name of this block of client data.
	 *
	 * @since n.e.x.t
	 *
	 * @return string Name.
	 */
	public function get_name(): string {
		return 'base';
	}

	/**
	 * Gets the most basic data the client needs on every Site Kit screen.
	 *
	 * Delivered today as the `_googlesitekitBaseData` global.
	 *
	 * @since n.e.x.t Moved from `Assets::get_inline_base_data()`.
	 *
	 * @return array Base data.
	 */
	public function get_data(): array {
		global $wpdb, $wp_rewrite;
		$site_url           = $this->context->get_reference_site_url();
		$product_type       = Product_Post_Type::get();
		$product_post_type  = $product_type ? $product_type->name : null;
		$woocommerce_active = class_exists( 'WooCommerce' );

		$inline_data = array(
			'homeURL'              => trailingslashit( $this->context->get_canonical_home_url() ),
			'referenceSiteURL'     => esc_url_raw( trailingslashit( $site_url ) ),
			'adminURL'             => esc_url_raw( trailingslashit( admin_url() ) ),
			'assetsURL'            => esc_url_raw( $this->context->url( 'dist/assets/' ) ),
			'widgetsAdminURL'      => esc_url_raw( $this->get_widgets_admin_url() ),
			'blogPrefix'           => $wpdb->get_blog_prefix(),
			'ampMode'              => $this->context->get_amp_mode(),
			'isNetworkMode'        => $this->context->is_network_mode(),
			'timezone'             => get_option( 'timezone_string' ),
			'startOfWeek'          => (int) get_option( 'start_of_week' ),
			'siteName'             => wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES ),
			'siteLocale'           => $this->context->get_locale(),
			'enabledFeatures'      => Feature_Flags::get_enabled_features(),
			'webStoriesActive'     => defined( 'WEBSTORIES_VERSION' ),
			'postTypes'            => $this->get_post_types(),
			'storagePrefix'        => $this->get_storage_prefix(),
			'wpPrivacyURL'         => get_privacy_policy_url(),
			'referenceDate'        => Date::reference_date(),
			'productPostType'      => $product_post_type,
			'productPathPrefix'    => $this->get_post_type_path_prefix( $product_post_type ),
			'usingPlainPermalinks' => ! $wp_rewrite->using_permalinks(),
			'wooCommerceActive'    => $woocommerce_active,
			'wooCommerceInstalled' => $woocommerce_active || Plugin_Status::is_plugin_installed( 'woocommerce/woocommerce.php' ),
		);

		/**
		 * Filters the most basic inline data to pass to JS.
		 *
		 * This should not include anything remotely expensive to compute.
		 *
		 * @since 1.2.0
		 *
		 * @param array $data Base data.
		 */
		return apply_filters( 'googlesitekit_inline_base_data', $inline_data );
	}

	/**
	 * Gets the available public post type slugs and their labels.
	 *
	 * @since 1.81.0
	 *
	 * @return array Available post types array with their respective slugs and labels.
	 */
	private function get_post_types() {
		$post_types     = array();
		$all_post_types = get_post_types( array( 'public' => true ), 'objects' );
		foreach ( $all_post_types as $post_type_slug => $post_type_obj ) {
			$post_types[] = array(
				'slug'  => $post_type_slug,
				'label' => $post_type_obj->label,
			);
		}
		return $post_types;
	}

	/**
	 * Gets the widgets admin edit page or block editor URL depending
	 * on the current theme.
	 *
	 * Themes which have FSE support do not have the old widgets admin screen. Such
	 * themes only have the option to edit widgets directly in the block editor.
	 *
	 * @since 1.81.0
	 *
	 * @return string The admin widgets page or block editor URL.
	 */
	private function get_widgets_admin_url() {
		$current_theme = wp_get_theme();

		if ( method_exists( $current_theme, 'is_block_theme' ) && $current_theme->is_block_theme() ) {
			return admin_url( 'site-editor.php' );
		}

		if ( count( $GLOBALS['wp_registered_sidebars'] ) > 0 ) {
			return admin_url( 'widgets.php' );
		}

		return '';
	}

	/**
	 * Gets the prefix for the client side cache key.
	 *
	 * Cache key is scoped to user session and blog_id to isolate the
	 * cache between users and sites (in multisite).
	 *
	 * @since 1.92.0
	 *
	 * @return string Storage prefix.
	 */
	private function get_storage_prefix() {
		$current_user  = wp_get_current_user();
		$auth_cookie   = wp_parse_auth_cookie();
		$blog_id       = get_current_blog_id();
		$session_token = isset( $auth_cookie['token'] ) ? $auth_cookie['token'] : '';

		return wp_hash( $current_user->user_login . '|' . $session_token . '|' . $blog_id );
	}

	/**
	 * Gets the path that the URL of every post of a post type starts with.
	 *
	 * The part of the post type's permalink structure before its first rewrite
	 * tag, such as `product/` in `product/%product%`, is the same in the URL of
	 * every post of the type. The path starts with the path of the reference
	 * site URL, which the dashboard builds its page links from.
	 *
	 * @since 1.191.0
	 *
	 * @param string|null $post_type The post type name, or `null` for none.
	 * @return string|null The path, such as `/product/`, or `null` for no post type, no permalink structure, or a structure that starts with a rewrite tag.
	 */
	private function get_post_type_path_prefix( $post_type ) {
		global $wp_rewrite;

		// `get_extra_permastruct()` reads the name as an array key, and PHP 8.5
		// deprecates `null` as an array key.
		if ( ! $post_type ) {
			return null;
		}

		// On plain permalinks, `get_extra_permastruct()` returns `false` for
		// every post type.
		$permastruct = $wp_rewrite->get_extra_permastruct( $post_type );

		if ( ! $permastruct ) {
			return null;
		}

		$path = (string) strstr( $permastruct, '%', true );

		if ( '' === trim( $path, '/' ) ) {
			return null;
		}

		return URL::parse(
			trailingslashit( $this->context->get_reference_site_url() ) . ltrim( $path, '/' ),
			PHP_URL_PATH
		);
	}
}
