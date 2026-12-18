<?php
/**
 * Class Google\Site_Kit\Core\Admin\Splash_Screen
 *
 * @package   Google\Site_Kit\Core\Admin
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Admin;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Dismissals\Dismissed_Items;
use Google\Site_Kit\Core\HTTP\Redirector;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\Storage\User_Options;

/**
 * The splash screen: where users connect Site Kit, or are sent on to the dashboard.
 *
 * Moved from a closure in `Screens::get_screens()`. Menu registration and the
 * page wrapper still come from the array-based `Screen`, which this class
 * configures; an `Admin_Menu` class takes them over later.
 *
 * @since n.e.x.t
 */
final class Splash_Screen implements Screen_Interface {

	/**
	 * Authentication instance.
	 *
	 * @var Authentication
	 */
	private $authentication;

	/**
	 * User_Options instance.
	 *
	 * @var User_Options
	 */
	private $user_options;

	/**
	 * Redirector instance.
	 *
	 * @var Redirector
	 */
	private $redirector;

	/**
	 * The array-based screen that registers the menu entry and renders the page.
	 *
	 * @var Screen
	 */
	private $screen;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param Authentication $authentication Authentication instance.
	 * @param User_Options   $user_options   User_Options instance.
	 * @param Redirector     $redirector     Redirector instance.
	 */
	public function __construct( Authentication $authentication, User_Options $user_options, Redirector $redirector ) {
		$this->authentication = $authentication;
		$this->user_options   = $user_options;
		$this->redirector     = $redirector;
	}

	/**
	 * Gets the unique slug of the screen.
	 *
	 * @since n.e.x.t
	 *
	 * @return string Slug.
	 */
	public function get_slug() {
		return Screens::PREFIX . 'splash';
	}

	/**
	 * Adds the screen to the WordPress admin.
	 *
	 * @since n.e.x.t
	 *
	 * @param Context $context Plugin context.
	 * @return string Hook suffix of the screen, or an empty string if not added.
	 */
	public function add( Context $context ) {
		return $this->get_screen()->add( $context );
	}

	/**
	 * Enqueues the screen's assets.
	 *
	 * @since n.e.x.t
	 *
	 * @param Assets $assets Assets instance.
	 */
	public function enqueue_assets( Assets $assets ) {
		$this->get_screen()->enqueue_assets( $assets );
	}

	/**
	 * Redirects to the dashboard once the user is authenticated, or has seen the shared dashboard.
	 *
	 * @since n.e.x.t
	 *
	 * @param Context $context Plugin context.
	 */
	public function initialize( Context $context ) {
		$splash_context = $context->input()->filter( INPUT_GET, 'googlesitekit_context' ); // @phpstan-ignore siteKit.nonceVerification (The proxy links here after the user revokes access, and cannot add a nonce (#724).)
		$reset_session  = $context->input()->filter( INPUT_GET, 'googlesitekit_reset_session', FILTER_VALIDATE_BOOLEAN ); // @phpstan-ignore siteKit.nonceVerification (The proxy links here after the user revokes access, and cannot add a nonce (#724).)

		// The proxy's permissions page links here after the user revokes access, and that link can't carry
		// a nonce. So anyone could send a user here, and only a token Google refuses to refresh is removed.
		if ( ! $reset_session && 'revoked' === $splash_context && $this->authentication->is_authenticated() ) {
			$this->authentication->maybe_remove_revoked_token();

			if ( ! $this->authentication->is_authenticated() ) {
				$this->redirector->redirect( add_query_arg( array( 'googlesitekit_reset_session' => 1 ) ) );
				return;
			}
		}

		// Don't consider redirect if the current user cannot access the dashboard (yet).
		if ( ! current_user_can( Permissions::VIEW_DASHBOARD ) ) {
			return;
		}

		if ( $this->should_go_to_dashboard() ) {
			$this->redirector->redirect( $this->get_dashboard_url( $context ) );
		}
	}

	/**
	 * Checks whether the user is authenticated, or has already seen the shared dashboard.
	 *
	 * @return bool True if the user should go to the dashboard.
	 */
	private function should_go_to_dashboard() {
		if ( $this->authentication->is_authenticated() ) {
			return true;
		}

		return ! current_user_can( Permissions::AUTHENTICATE )
			&& ( new Dismissed_Items( $this->user_options ) )->is_dismissed( 'shared_dashboard_splash' )
			&& current_user_can( Permissions::VIEW_SHARED_DASHBOARD );
	}

	/**
	 * Gets the dashboard URL, passing through the supported query arguments.
	 *
	 * @param Context $context Plugin context.
	 * @return string Dashboard URL.
	 */
	private function get_dashboard_url( Context $context ) {
		return $context->admin_url(
			'dashboard',
			array_filter(
				array(
					'notification' => $context->input()->filter( INPUT_GET, 'notification' ), // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
					'panel'        => $context->input()->filter( INPUT_GET, 'panel' ), // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
				),
				function ( $value ) {
					return null !== $value && '' !== $value;
				}
			)
		);
	}

	/**
	 * Gets the array-based screen for the menu entry and page wrapper.
	 *
	 * @return Screen Screen.
	 */
	private function get_screen() {
		if ( null === $this->screen ) {
			$show_in_menu = current_user_can( Permissions::VIEW_SPLASH ) && ! current_user_can( Permissions::VIEW_DASHBOARD );

			$this->screen = new Screen(
				$this->get_slug(),
				array(
					'title'       => __( 'Dashboard', 'google-site-kit' ),
					'capability'  => Permissions::VIEW_SPLASH,
					'parent_slug' => $show_in_menu ? Screen::MENU_SLUG : Screens::PARENT_SLUG_NULL,
				)
			);
		}

		return $this->screen;
	}
}
