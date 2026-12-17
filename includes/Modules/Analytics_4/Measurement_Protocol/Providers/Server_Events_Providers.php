<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Server_Events_Providers
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Context;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use LogicException;

/**
 * Class for the registry of server-side event providers.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Server_Events_Providers {

	/**
	 * Provider classes, keyed by provider slug.
	 *
	 * @since n.e.x.t
	 */
	const PROVIDERS = array(
		Comments::SLUG               => Comments::class,
		Accounts::SLUG               => Accounts::class,
		WooCommerce::SLUG            => WooCommerce::class,
		Easy_Digital_Downloads::SLUG => Easy_Digital_Downloads::class,
		Sign_In_With_Google::SLUG    => Sign_In_With_Google::class,
		Ultimate_Member::SLUG        => Ultimate_Member::class,
		Paid_Memberships_Pro::SLUG   => Paid_Memberships_Pro::class,
		Tutor_LMS::SLUG              => Tutor_LMS::class,
		LearnDash::SLUG              => LearnDash::class,
		MemberPress::SLUG            => MemberPress::class,
		LifterLMS::SLUG              => LifterLMS::class,
	);

	/**
	 * Plugin context.
	 *
	 * @since n.e.x.t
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
	 * Registers the hooks of each active provider.
	 *
	 * @since n.e.x.t
	 *
	 * @param Event_Collector $collector Collector of the request's server-side events.
	 */
	public function register( Event_Collector $collector ) {
		foreach ( $this->get_active_providers() as $provider ) {
			$provider->register_hooks( $collector );
		}
	}

	/**
	 * Gets the active providers.
	 *
	 * @since n.e.x.t
	 *
	 * @return Server_Events_Provider[] Active providers, keyed by provider slug.
	 * @throws LogicException Thrown for a provider class that does not exist or does not extend `Server_Events_Provider`.
	 */
	public function get_active_providers() {
		$active_providers = array();

		foreach ( static::PROVIDERS as $provider_slug => $provider_class ) {
			// `is_subclass_of()` also returns false for a class that does not exist.
			if ( ! is_subclass_of( $provider_class, Server_Events_Provider::class ) ) {
				throw new LogicException(
					sprintf(
						"The '%1\$s' class must exist and extend %2\$s",
						esc_html( $provider_class ),
						Server_Events_Provider::class
					)
				);
			}

			$provider = new $provider_class( $this->context );

			if ( $provider->is_active() ) {
				$active_providers[ $provider_slug ] = $provider;
			}
		}

		return $active_providers;
	}
}
