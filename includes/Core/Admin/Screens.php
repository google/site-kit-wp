<?php
/**
 * Class Google\Site_Kit\Core\Admin\Screens
 *
 * @package   Google\Site_Kit
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\Admin;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Assets;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Authentication\Google_Proxy;
use Google\Site_Kit\Core\Dismissals\Dismissed_Items;
use Google\Site_Kit\Core\Intents\Intents;
use Google\Site_Kit\Core\Key_Metrics\Key_Metrics_Setup_Completed_By;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\Permissions\Permissions;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Core\User\Initial_Setup_Settings;
use Google\Site_Kit\Core\User_Input\Site_Specific_Answers;
use Google\Site_Kit\Core\Util\Feature_Flags;

/**
 * Class managing admin screens.
 *
 * @since 1.0.0
 * @access private
 * @ignore
 */
final class Screens {

	const PREFIX           = 'googlesitekit-';
	const PARENT_SLUG_NULL = self::PREFIX . 'null';

	/**
	 * Plugin context.
	 *
	 * @since 1.0.0
	 * @var Context
	 */
	private $context;

	/**
	 * Assets API instance.
	 *
	 * @since 1.0.0
	 * @var Assets
	 */
	private $assets;

	/**
	 * Modules instance.
	 *
	 * @since 1.7.0
	 * @var Modules
	 */
	private $modules;

	/**
	 * Authentication instance.
	 *
	 * @since 1.72.0
	 * @var Authentication
	 */
	private $authentication;

	/**
	 * Intents instance.
	 *
	 * @since 1.189.0
	 * @var Intents
	 */
	private $intents;

	/**
	 * User_Options instance.
	 *
	 * @since 1.167.0
	 * @var User_Options
	 */
	private $user_options;

	/**
	 * Associative array of $hook_suffix => $screen pairs.
	 *
	 * @since 1.0.0
	 * @var array
	 */
	private $screens = array();

	/**
	 * Constructor.
	 *
	 * @since 1.0.0
	 *
	 * @param Context        $context Plugin context.
	 * @param Assets         $assets  Optional. Assets API instance. Default is a new instance.
	 * @param Modules        $modules Optional. Modules instance. Default is a new instance.
	 * @param Authentication $authentication  Optional. Authentication instance. Default is a new instance.
	 * @param Intents        $intents  Optional. Intents instance. Default is a new instance.
	 * @param User_Options   $user_options  Optional. User_Options instance. Default is a new instance.
	 */
	public function __construct(
		Context $context,
		?Assets $assets = null,
		?Modules $modules = null,
		?Authentication $authentication = null,
		?Intents $intents = null,
		?User_Options $user_options = null
	) {
		$this->context        = $context;
		$this->assets         = $assets ?: new Assets( $this->context );
		$this->modules        = $modules ?: new Modules( $this->context );
		$this->authentication = $authentication ?: new Authentication( $this->context );
		$this->intents        = $intents ?: new Intents();
		$this->user_options   = $user_options ?: new User_Options( $this->context );
	}

	/**
	 * Registers functionality through WordPress hooks.
	 *
	 * @since 1.0.0
	 */
	public function register() {
		if ( $this->context->is_network_mode() ) {
			add_action(
				'network_admin_menu',
				function () {
					$this->add_screens();
				}
			);
		}

		add_action(
			'admin_menu',
			function () {
				$this->add_screens();
			}
		);

		add_action(
			'admin_enqueue_scripts',
			function ( $hook_suffix ) {
				$this->enqueue_screen_assets( $hook_suffix );
			}
		);

		add_action(
			'admin_page_access_denied',
			function () {
				// Redirect dashboard to splash if no dashboard access (yet).
				$this->no_access_redirect_dashboard_to_splash();
				// Explain why a user who can't sign in can't continue the intent the splash was opened for.
				$this->no_access_explain_intent_on_splash();
				// Redirect splash to (shared) dashboard if splash is dismissed.
				$this->no_access_redirect_splash_to_dashboard();

				// Redirect module pages to dashboard.
				$this->no_access_redirect_module_to_dashboard();
			}
		);

		// Ensure the menu icon always is rendered correctly, without enqueueing a global CSS file.
		add_action(
			'admin_head',
			function () {
				?>
				<style type="text/css">
					#adminmenu .toplevel_page_googlesitekit-dashboard img {
						width: 16px;
						vertical-align: middle;
					}
					#adminmenu .toplevel_page_googlesitekit-dashboard.current img,
					#adminmenu .toplevel_page_googlesitekit-dashboard.wp-has-current-submenu img {
						opacity: 1;
					}
					/* WordPress places its own menu icons 7px from the top of the icon box. */
					#adminmenu .toplevel_page_googlesitekit-dashboard div.wp-menu-image.svg {
						background-position: center 7px;
					}
				</style>
				<?php
			}
		);

		$remove_notices_callback = function () {
			global $hook_suffix;

			if ( empty( $hook_suffix ) ) {
				return;
			}

			if ( isset( $this->screens[ $hook_suffix ] ) ) {
				remove_all_actions( current_action() );
			}
		};
		add_action( 'admin_notices', $remove_notices_callback, -9999 );
		add_action( 'network_admin_notices', $remove_notices_callback, -9999 );
		add_action( 'all_admin_notices', $remove_notices_callback, -9999 );

		add_filter( 'custom_menu_order', '__return_true' );
		add_filter(
			'menu_order',
			function ( array $menu_order ) {
				// Move the Site Kit dashboard menu item to be one after the index.php item if it exists.
				$dashboard_index = array_search( 'index.php', $menu_order, true );

				if ( false === $dashboard_index ) {
					return $menu_order;
				}

				foreach ( $menu_order as $key => $value ) {
					if ( strpos( $value, self::PREFIX ) === 0 ) {
						unset( $menu_order[ $key ] );
						array_splice( $menu_order, $dashboard_index + 1, 0, $value );
						break;
					}
				}

				return $menu_order;
			}
		);
	}

	/**
	 * Gets the Screen instance for a given hook suffix.
	 *
	 * @since 1.11.0
	 * @since 1.193.0 Returns null for an empty hook suffix.
	 *
	 * @param string|null $hook_suffix The hook suffix associated with the screen to retrieve.
	 * @return Screen|null Screen instance if available, otherwise null;
	 */
	public function get_screen( $hook_suffix ) {
		// `$hook_suffix` is null outside admin screens, and PHP 8.5 deprecates null as an array key.
		if ( empty( $hook_suffix ) ) {
			return null;
		}

		return isset( $this->screens[ $hook_suffix ] ) ? $this->screens[ $hook_suffix ] : null;
	}

	/**
	 * Adds all screens to the admin.
	 *
	 * @since 1.0.0
	 */
	private function add_screens() {
		$screens = $this->get_screens();

		array_walk( $screens, array( $this, 'add_screen' ) );
	}

	/**
	 * Adds the given screen to the admin.
	 *
	 * @since 1.0.0
	 *
	 * @param Screen $screen Screen to add.
	 */
	private function add_screen( Screen $screen ) {
		$hook_suffix = $screen->add( $this->context );
		if ( empty( $hook_suffix ) ) {
			return;
		}

		add_action(
			"load-{$hook_suffix}",
			function () use ( $screen ) {
				$screen->initialize( $this->context );
			}
		);

		$this->screens[ $hook_suffix ] = $screen;
	}

	/**
	 * Enqueues assets if a plugin screen matches the given hook suffix.
	 *
	 * @since 1.0.0
	 *
	 * @param string $hook_suffix Hook suffix for the current admin screen.
	 */
	private function enqueue_screen_assets( $hook_suffix ) {
		if ( ! isset( $this->screens[ $hook_suffix ] ) ) {
			return;
		}

		$this->screens[ $hook_suffix ]->enqueue_assets( $this->assets );
		$this->modules->enqueue_assets();
	}

	/**
	 * Redirects from the dashboard to the splash screen if permissions to access the dashboard are currently not met.
	 *
	 * Dashboard permission access is conditional based on whether the user has successfully authenticated. When
	 * e.g. accessing the dashboard manually or having it open in a separate tab while disconnecting in the other tab,
	 * it is a better user experience to redirect to the splash screen so that the user can re-authenticate.
	 *
	 * The only time the dashboard should fail with the regular WordPress permissions error is when the current user is
	 * not eligible for accessing Site Kit entirely, i.e. if they are not allowed to authenticate.
	 *
	 * @since 1.12.0
	 * @since 1.190.0 Added the `purpose=intent` argument when the request has an intent.
	 */
	private function no_access_redirect_dashboard_to_splash() {
		global $plugin_page;

		// At this point, our preferred `$hook_suffix` is not set, and the dashboard page will not even be registered,
		// so we need to rely on the `$plugin_page` global here.
		if ( ! isset( $plugin_page ) || self::PREFIX . 'dashboard' !== $plugin_page ) {
			return;
		}

		if ( current_user_can( Permissions::VIEW_SPLASH ) ) {
			$notification = $this->context->input()->filter( INPUT_GET, 'notification' ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
			$panel        = $this->context->input()->filter( INPUT_GET, 'panel' ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)

			// The splash only needs the purpose to sign the user in for the intent:
			// the service adds the intent arguments back when it returns the user.
			$purpose = '' !== $this->get_intent_attributes( $this->context )['slug'] ? Google_Proxy::PURPOSE_INTENT : null;

			wp_safe_redirect(
				$this->context->admin_url(
					'splash',
					array_filter(
						array(
							'notification'              => $notification,
							'panel'                     => $panel,
							Google_Proxy::PARAM_PURPOSE => $purpose,
						),
						function ( $value ) {
							return null !== $value && '' !== $value;
						}
					)
				)
			);
			exit;
		}
	}

	/**
	 * Explains to a user who can't sign in to Site Kit that only administrators can continue an intent.
	 *
	 * The Site Kit Service sends a user who hasn't signed in to Site Kit with their Google account to the splash
	 * screen with `purpose=intent`. A user who can't sign in can only open the splash screen as a view-only user
	 * who hasn't dismissed it yet, which the splash screen handles itself. Everyone else would get the generic
	 * WordPress permissions error, or be redirected to the dashboard without being told why.
	 *
	 * The splash screen URL doesn't say which intent it was opened for, so the message doesn't name it.
	 *
	 * @since 1.190.0
	 */
	private function no_access_explain_intent_on_splash() {
		global $plugin_page;

		if ( ! isset( $plugin_page ) || self::PREFIX . 'splash' !== $plugin_page ) {
			return;
		}

		if ( Google_Proxy::PURPOSE_INTENT !== $this->context->input()->filter( INPUT_GET, Google_Proxy::PARAM_PURPOSE ) ) { // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
			return;
		}

		// A site can give the capability to sign in to other roles, and the message would be wrong for them.
		if ( current_user_can( Permissions::AUTHENTICATE ) ) {
			return;
		}

		$title   = __( 'You need administrator access to continue', 'google-site-kit' );
		$message = sprintf(
			'<h1>%s</h1><p>%s</p>',
			esc_html( $title ),
			esc_html__( 'Only administrators of this site can sign in to Site Kit and finish this setup. Ask one of them to give you administrator access, then go back to where you started and try again.', 'google-site-kit' )
		);

		// A view-only user can still use the dashboard, which the splash screen would otherwise have redirected them to.
		if ( current_user_can( Permissions::VIEW_DASHBOARD ) ) {
			$message .= sprintf(
				'<p><a href="%s">%s</a></p>',
				esc_url( $this->context->admin_url( 'dashboard' ) ),
				esc_html__( 'Go to dashboard', 'google-site-kit' )
			);
		}

		wp_die( $message, esc_html( $title ), 403 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Every part of the message is escaped above.
	}

	/**
	 * Redirects from the splash to the dashboard screen if permissions to access the splash are currently not met.
	 *
	 * Admins always have the ability to view the splash page, so this redirects non-admins who have access
	 * to view the shared dashboard if the splash has been dismissed.
	 * Currently the dismissal check is built into the capability for VIEW_SPLASH so this is implied.
	 *
	 * @since 1.77.0
	 */
	private function no_access_redirect_splash_to_dashboard() {
		global $plugin_page;

		if ( ! isset( $plugin_page ) || self::PREFIX . 'splash' !== $plugin_page ) {
			return;
		}

		if ( current_user_can( Permissions::VIEW_DASHBOARD ) ) {
			$notification = $this->context->input()->filter( INPUT_GET, 'notification' ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
			$panel        = $this->context->input()->filter( INPUT_GET, 'panel' ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)

			wp_safe_redirect(
				$this->context->admin_url(
					'dashboard',
					array_filter(
						array(
							'notification' => $notification,
							'panel'        => $panel,
						),
						function ( $value ) {
							return null !== $value && '' !== $value;
						}
					)
				)
			);
			exit;
		}
	}

	/**
	 * Redirects module pages to the dashboard or splash based on user capability.
	 *
	 * @since 1.69.0
	 */
	private function no_access_redirect_module_to_dashboard() {
		global $plugin_page;

		$legacy_module_pages = array(
			self::PREFIX . 'module-adsense',
			self::PREFIX . 'module-analytics',
			self::PREFIX . 'module-search-console',
		);

		if ( ! in_array( $plugin_page, $legacy_module_pages, true ) ) {
			return;
		}

		// Note: the use of add_query_arg is intentional below because it preserves
		// the current query parameters in the URL.
		if ( current_user_can( Permissions::VIEW_DASHBOARD ) ) {
			wp_safe_redirect(
				add_query_arg( 'page', self::PREFIX . 'dashboard' )
			);
			exit;
		}

		if ( current_user_can( Permissions::VIEW_SPLASH ) ) {
			wp_safe_redirect(
				add_query_arg( 'page', self::PREFIX . 'splash' )
			);
			exit;
		}
	}

	/**
	 * Redirects the dashboard to the setup step the current user has not finished yet,
	 * unless the request has an intent, which takes priority.
	 *
	 * @since 1.183.0
	 * @since 1.190.0 Moved from the dashboard screen's `initialize_callback` and skipped for requests with an intent.
	 * @since n.e.x.t Skips the site purpose step when the site already has a purpose answer.
	 */
	private function redirect_dashboard_to_unfinished_setup_step() {
		if ( ! $this->authentication->is_authenticated() ) {
			return;
		}

		if ( '' !== $this->get_intent_attributes( $this->context )['slug'] ) {
			return;
		}

		$initial_setup_settings      = ( new Initial_Setup_Settings( $this->user_options ) )->get();
		$is_analytics_setup_complete = $initial_setup_settings['isAnalyticsSetupComplete'] ?? null;
		$has_site_purpose_answer     = $initial_setup_settings['hasSitePurposeAnswer'] ?? null;

		if ( false === $is_analytics_setup_complete ) {
			$this->analytics_setup_incomplete_redirect_dashboard_to_setup();
			return;
		}

		if ( false !== $has_site_purpose_answer ) {
			return;
		}

		// The splash screen sets this user's `hasSitePurposeAnswer` to `false` on
		// every sign-in outside an intent, but the purpose answer is saved for the
		// whole site, so only ask when the site has no answer yet.
		$site_answers = ( new Site_Specific_Answers( new Options( $this->context ) ) )->get();

		if ( empty( $site_answers['purpose']['values'] ) ) {
			$this->no_site_purpose_answer_redirect_dashboard_to_setup();
		}
	}

	/**
	 * Redirects dashboard to provide a site purpose answer.
	 *
	 * @since 1.183.0
	 */
	private function no_site_purpose_answer_redirect_dashboard_to_setup() {
		wp_safe_redirect(
			$this->context->admin_url(
				'key-metrics-setup',
				array(
					'showProgress' => 'true',
				)
			)
		);

		exit;
	}

	/**
	 * Redirects dashboard to complete analytics setup.
	 *
	 * @since 1.183.0
	 */
	private function analytics_setup_incomplete_redirect_dashboard_to_setup() {
		$slug          = $this->context->input()->filter( INPUT_GET, 'slug' ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
		$show_progress = $this->context->input()->filter( INPUT_GET, 'showProgress', FILTER_VALIDATE_BOOLEAN ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
		$re_auth       = $this->context->input()->filter( INPUT_GET, 'reAuth', FILTER_VALIDATE_BOOLEAN ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)

		if ( 'analytics-4' === $slug && $re_auth && $show_progress ) {
			return;
		}

		$is_analytics_connected = $this->modules->is_module_connected( 'analytics-4' );

		if ( $is_analytics_connected ) {
			$this->no_site_purpose_answer_redirect_dashboard_to_setup();
		}

		wp_safe_redirect(
			$this->context->admin_url(
				'dashboard',
				array(
					'slug'         => 'analytics-4',
					'showProgress' => 'true',
					'reAuth'       => 'true',
				)
			)
		);

		exit;
	}

	/**
	 * Gets the intent slug and code to render on the main dashboard.
	 *
	 * Both are empty unless the request names an intent that is registered and available and the
	 * current user may set up Site Kit.
	 *
	 * @since 1.189.0
	 *
	 * @param Context $context Plugin context.
	 * @return string[] Intent slug from the `intent` argument under `slug`, and one-time code from
	 *                  the `intent_code` argument under `code`.
	 */
	private function get_intent_attributes( Context $context ) {
		$intent = $context->input()->filter( INPUT_GET, 'intent' ) ?: ''; // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
		$code   = $context->input()->filter( INPUT_GET, 'intent_code' ) ?: ''; // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)

		if (
			! $intent
			|| ! $code
			|| ! current_user_can( Permissions::SETUP )
			|| null === $this->intents->get_intent( $intent )
		) {
			return array(
				'slug' => '',
				'code' => '',
			);
		}

		return array(
			'slug' => $intent,
			'code' => $code,
		);
	}

	/**
	 * Gets available admin screens.
	 *
	 * @since 1.0.0
	 *
	 * @return array List of Screen instances.
	 */
	private function get_screens() {
		$show_splash_in_menu = current_user_can( Permissions::VIEW_SPLASH ) && ! current_user_can( Permissions::VIEW_DASHBOARD );

		$screens = array(
			new Screen(
				self::PREFIX . 'dashboard',
				array(
					'title'               => __( 'Dashboard', 'google-site-kit' ),
					'capability'          => Permissions::VIEW_DASHBOARD,
					'enqueue_callback'    => function ( Assets $assets ) {
						if ( $this->context->input()->filter( INPUT_GET, 'permaLink' ) ) { // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
							$assets->enqueue_asset( 'googlesitekit-entity-dashboard' );
						} else {
							$assets->enqueue_asset( 'googlesitekit-main-dashboard' );
						}
					},
					'initialize_callback' => function () {
						$this->redirect_dashboard_to_unfinished_setup_step();
					},
					'render_callback'     => function ( Context $context ) {
						$is_view_only = ! $this->authentication->is_authenticated();

						$setup_slug = htmlspecialchars( $context->input()->filter( INPUT_GET, 'slug' ) ?: '', ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401 ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
						$reauth = $context->input()->filter( INPUT_GET, 'reAuth', FILTER_VALIDATE_BOOLEAN ); // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
						if ( $context->input()->filter( INPUT_GET, 'permaLink' ) ) { // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
							?>
							<div id="js-googlesitekit-entity-dashboard" data-view-only="<?php echo esc_attr( $is_view_only ); ?>" class="googlesitekit-page"></div>
							<?php
						} else {
							$setup_module_slug = $setup_slug && $reauth ? $setup_slug : '';

							if ( $setup_module_slug ) {
								$active_modules = $this->modules->get_active_modules();

								if ( ! array_key_exists( $setup_module_slug, $active_modules ) ) {
									try {
										$module_details = $this->modules->get_module( $setup_module_slug );
										/* translators: %s: The module name */
										$message        = sprintf( __( 'The %s module cannot be set up as it has not been activated yet.', 'google-site-kit' ), $module_details->name );
									} catch ( \Exception $e ) {
										$message = $e->getMessage();
									}

									wp_die( sprintf( '<span class="googlesitekit-notice">%s</span>', esc_html( $message ) ), 403 );
								}
							}

							$intent_attributes = $this->get_intent_attributes( $context );
							?>
							<div id="js-googlesitekit-main-dashboard" data-view-only="<?php echo esc_attr( $is_view_only ); ?>" data-setup-module-slug="<?php echo esc_attr( $setup_module_slug ); ?>" data-intent-slug="<?php echo esc_attr( $intent_attributes['slug'] ); ?>" data-intent-code="<?php echo esc_attr( $intent_attributes['code'] ); ?>" class="googlesitekit-page"></div>
							<?php
						}
					},
				)
			),
			new Screen(
				self::PREFIX . 'splash',
				array(
					'title'               => __( 'Dashboard', 'google-site-kit' ),
					'capability'          => Permissions::VIEW_SPLASH,
					'parent_slug'         => $show_splash_in_menu ? Screen::MENU_SLUG : self::PARENT_SLUG_NULL,
					// This callback will redirect to the dashboard on successful authentication.
					'initialize_callback' => function ( Context $context ) {
						// Get the dismissed items for this user.
						$user_options = new User_Options( $context );
						$dismissed_items = new Dismissed_Items( $user_options );

						$splash_context = $context->input()->filter( INPUT_GET, 'googlesitekit_context' ); // @phpstan-ignore siteKit.nonceVerification (The proxy links here after the user revokes access, and cannot add a nonce (#724).)
						$reset_session  = $context->input()->filter( INPUT_GET, 'googlesitekit_reset_session', FILTER_VALIDATE_BOOLEAN ); // @phpstan-ignore siteKit.nonceVerification (The proxy links here after the user revokes access, and cannot add a nonce (#724).)

						// The proxy's permissions page links here after the user revokes access, and that link can't carry
						// a nonce. So anyone could send a user here, and only a token Google refuses to refresh is removed.
						if ( ! $reset_session && 'revoked' === $splash_context && $this->authentication->is_authenticated() ) {
							$this->authentication->maybe_remove_revoked_token();

							if ( ! $this->authentication->is_authenticated() ) {
								wp_safe_redirect( add_query_arg( array( 'googlesitekit_reset_session' => 1 ) ) );
								exit;
							}
						}

						// Don't consider redirect if the current user cannot access the dashboard (yet).
						if ( ! current_user_can( Permissions::VIEW_DASHBOARD ) ) {
							return;
						}

						// Redirect to dashboard if user is authenticated or if
						// they have already accessed the shared dashboard.
						if (
							$this->authentication->is_authenticated() ||
							(
								! current_user_can( Permissions::AUTHENTICATE ) &&
								$dismissed_items->is_dismissed( 'shared_dashboard_splash' ) &&
								current_user_can( Permissions::VIEW_SHARED_DASHBOARD )
							)
						) {
							wp_safe_redirect(
								$context->admin_url(
									'dashboard',
									array_filter(
										array(
											// Pass through supported params, or remove if none.
											'notification' => $context->input()->filter( INPUT_GET, 'notification' ), // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
											'panel'        => $context->input()->filter( INPUT_GET, 'panel' ), // @phpstan-ignore siteKit.nonceVerification (Read-only; changes nothing on the site.)
										),
										function ( $value ) {
											return null !== $value && '' !== $value;
										}
									)
								)
							);
							exit;
						}
					},
				)
			),
			new Screen(
				self::PREFIX . 'settings',
				array(
					'title'      => __( 'Settings', 'google-site-kit' ),
					'capability' => Permissions::MANAGE_OPTIONS,
				)
			),
		);

		if ( Feature_Flags::enabled( 'featureDiscoveryHub' ) ) {
			array_splice(
				$screens,
				2,
				0,
				array(
					new Screen(
						self::PREFIX . 'features',
						array(
							'title'            => __( 'Add Features', 'google-site-kit' ),
							'menu_title'       => sprintf(
								/* translators: %s: New features count badge. */
								__( 'Add Features %s', 'google-site-kit' ),
								'<span class="menu-counter googlesitekit-features-badge count-0"><span aria-hidden="true" class="count"></span><span class="screen-reader-text"></span></span>'
							),
							'capability'       => Permissions::MANAGE_OPTIONS,
							'enqueue_callback' => function ( Assets $assets ) {
								$assets->enqueue_asset( 'googlesitekit-features' );
							},
							'render_callback'  => function () {
								?>
								<div id="js-googlesitekit-features" class="googlesitekit-page"></div>
								<?php
							},
						)
					),
				)
			);
		}

		$screens[] = new Screen(
			self::PREFIX . 'user-input',
			array(
				'title'       => __( 'User Input', 'google-site-kit' ),
				'capability'  => Permissions::MANAGE_OPTIONS,
				'parent_slug' => self::PARENT_SLUG_NULL,
			)
		);

		$screens[] = new Screen(
			self::PREFIX . 'ad-blocking-recovery',
			array(
				'title'       => __( 'Ad Blocking Recovery', 'google-site-kit' ),
				'capability'  => Permissions::MANAGE_OPTIONS,
				'parent_slug' => self::PARENT_SLUG_NULL,
			)
		);

		$screens[] = new Screen(
			self::PREFIX . 'metric-selection',
			array(
				'title'               => __( 'Select Key Metrics', 'google-site-kit' ),
				'capability'          => Permissions::MANAGE_OPTIONS,
				'parent_slug'         => self::PARENT_SLUG_NULL,
				// This callback will redirect to the dashboard if key metrics is already set up.
				'initialize_callback' => function ( Context $context ) {
					$options = new Options( $context );
					$is_key_metrics_setup = ( new Key_Metrics_Setup_Completed_By( $options ) )->get();

					if ( $is_key_metrics_setup ) {
						wp_safe_redirect(
							$context->admin_url( 'dashboard' )
						);

						exit;
					}
				},
			)
		);

		$screens[] = new Screen(
			self::PREFIX . 'key-metrics-setup',
			array(
				'title'       => __( 'Key Metrics Setup', 'google-site-kit' ),
				'capability'  => Permissions::MANAGE_OPTIONS,
				'parent_slug' => self::PARENT_SLUG_NULL,
			)
		);

		return $screens;
	}
}
