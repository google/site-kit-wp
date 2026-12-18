<?php
/**
 * Class Google\Site_Kit\Core\DI\Container_Builder
 *
 * @package   Google\Site_Kit\Core\DI
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Core\DI;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\DI\Exception\Container_Exception;

/**
 * Builds the container from the service providers, applies overrides, and seals it.
 *
 * `Plugin` builds with no overrides. Tests build the same production graph
 * and override only the entries they need.
 *
 * @since n.e.x.t
 */
final class Container_Builder {

	/**
	 * Service providers.
	 *
	 * @var Service_Provider[]
	 */
	private $providers = array();

	/**
	 * Constructor.
	 *
	 * Providers are given as class names and take no constructor arguments:
	 * they only describe wiring, so they need nothing to be built. Instances
	 * are accepted too, e.g. anonymous providers in tests.
	 *
	 * @since n.e.x.t
	 *
	 * @param array $providers Service provider class names or instances, in registration order. Keys are kept.
	 *
	 * @throws Container_Exception When an entry is not a service provider.
	 */
	public function __construct( array $providers ) {
		foreach ( $providers as $key => $provider ) {
			if ( is_string( $provider ) && class_exists( $provider ) ) {
				$provider = new $provider();
			}
			if ( ! $provider instanceof Service_Provider ) {
				throw new Container_Exception( 'Every service provider must implement Service_Provider.' );
			}
			$this->providers[ $key ] = $provider;
		}
	}

	/**
	 * Gets the service provider instances.
	 *
	 * @since n.e.x.t
	 *
	 * @return Service_Provider[] Providers, with their original keys, in registration order.
	 */
	public function get_providers(): array {
		return $this->providers;
	}

	/**
	 * Builds a sealed container.
	 *
	 * @since n.e.x.t
	 *
	 * @param Context $context   Plugin context.
	 * @param array   $overrides Optional. Creators keyed by entry ID, applied with `replace()`.
	 * @return DI_Container Sealed container.
	 */
	public function build( Context $context, array $overrides = array() ): DI_Container {
		$container = new DI_Container();
		$container->set_value( Context::class, $context );

		foreach ( $this->providers as $provider ) {
			$provider->define_services( $container );
		}

		foreach ( $overrides as $id => $creator ) {
			$container->replace( $id, $creator );
		}

		$container->seal();

		return $container;
	}
}
