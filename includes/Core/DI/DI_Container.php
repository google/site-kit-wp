<?php
/**
 * Class Google\Site_Kit\Core\DI\DI_Container
 *
 * @package   Google\Site_Kit\Core\DI
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 *
 * phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exceptions here are developer-facing programming errors, never output. Escaping would tie this WordPress-free class to WordPress.
 */

namespace Google\Site_Kit\Core\DI;

use Google\Site_Kit\Core\DI\Exception\Container_Exception;
use Google\Site_Kit\Core\DI\Exception\Not_Found_Exception;
use Throwable;

/**
 * Builds services lazily and shares the ones that hold state.
 *
 * Only `Plugin`, service providers, and explicit factories reference the
 * container. Every other class receives its dependencies through its constructor.
 *
 * @since n.e.x.t
 */
final class DI_Container {

	const TYPE_VALUE   = 'value';
	const TYPE_SERVICE = 'service';
	const TYPE_FACTORY = 'factory';

	/**
	 * Entries keyed by ID, each an array with `type` and `value` or `creator`.
	 *
	 * @var array
	 */
	private $entries = array();

	/**
	 * Shared instances created so far, keyed by ID.
	 *
	 * @var array
	 */
	private $instances = array();

	/**
	 * IDs currently being created, in order, to detect cycles.
	 *
	 * @var array
	 */
	private $resolving = array();

	/**
	 * Whether the container is sealed.
	 *
	 * @var bool
	 */
	private $sealed = false;

	/**
	 * Stores a plain value.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $id    Entry ID.
	 * @param mixed  $value Value.
	 */
	public function set_value( string $id, $value ): void {
		$this->add(
			$id,
			array(
				'type'  => self::TYPE_VALUE,
				'value' => $value,
			)
		);
	}

	/**
	 * Stores the creator of a shared service, built on first use.
	 *
	 * @since n.e.x.t
	 *
	 * @param string          $id      Entry ID, usually the class name.
	 * @param callable|string $creator Callable receiving the container, or a class name with no constructor arguments.
	 */
	public function set_service( string $id, $creator ): void {
		$this->add(
			$id,
			array(
				'type'    => self::TYPE_SERVICE,
				'creator' => $this->validate_creator( $id, $creator ),
			)
		);
	}

	/**
	 * Stores the creator of a service that is built anew on every `get()`.
	 *
	 * @since n.e.x.t
	 *
	 * @param string          $id      Entry ID, usually the class name.
	 * @param callable|string $creator Callable receiving the container, or a class name with no constructor arguments.
	 */
	public function set_factory( string $id, $creator ): void {
		$this->add(
			$id,
			array(
				'type'    => self::TYPE_FACTORY,
				'creator' => $this->validate_creator( $id, $creator ),
			)
		);
	}

	/**
	 * Replaces the creator of an existing service or factory entry.
	 *
	 * Used through `Container_Builder` overrides, mostly by tests.
	 *
	 * @since n.e.x.t
	 *
	 * @param string          $id      Entry ID.
	 * @param callable|string $creator Callable receiving the container, or a class name.
	 *
	 * @throws Not_Found_Exception When the entry doesn't exist.
	 * @throws Container_Exception When sealed, or when its shared instance was already built.
	 */
	public function replace( string $id, $creator ): void {
		$this->assert_not_sealed( $id );
		if ( ! isset( $this->entries[ $id ] ) ) {
			throw new Not_Found_Exception( sprintf( 'Cannot replace "%s": no such entry.', $id ) );
		}
		if ( isset( $this->instances[ $id ] ) ) {
			throw new Container_Exception( sprintf( 'Cannot replace "%s": its shared instance was already built.', $id ) );
		}
		$type = self::TYPE_VALUE === $this->entries[ $id ]['type'] ? self::TYPE_SERVICE : $this->entries[ $id ]['type'];

		$this->entries[ $id ] = array(
			'type'    => $type,
			'creator' => $this->validate_creator( $id, $creator ),
		);
	}

	/**
	 * Gets an entry, building and caching shared services on first use.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $id Entry ID.
	 * @return mixed The entry.
	 *
	 * @throws Not_Found_Exception When the entry doesn't exist. Creation errors are reported as Container_Exception.
	 */
	public function get( string $id ) {
		if ( array_key_exists( $id, $this->instances ) ) {
			return $this->instances[ $id ];
		}
		if ( ! isset( $this->entries[ $id ] ) ) {
			throw new Not_Found_Exception( sprintf( 'No container entry "%s".', $id ) );
		}

		$entry = $this->entries[ $id ];
		if ( self::TYPE_VALUE === $entry['type'] ) {
			return $entry['value'];
		}

		$instance = $this->create( $id, $entry['creator'] );
		if ( self::TYPE_SERVICE === $entry['type'] ) {
			$this->instances[ $id ] = $instance;
		}

		return $instance;
	}

	/**
	 * Checks whether an entry exists.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $id Entry ID.
	 * @return bool True if the entry exists.
	 */
	public function has( string $id ): bool {
		return isset( $this->entries[ $id ] );
	}

	/**
	 * Gets the entry type.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $id Entry ID.
	 * @return string One of the `TYPE_*` constants.
	 *
	 * @throws Not_Found_Exception When the entry doesn't exist.
	 */
	public function get_type( string $id ): string {
		if ( ! isset( $this->entries[ $id ] ) ) {
			throw new Not_Found_Exception( sprintf( 'No container entry "%s".', $id ) );
		}
		return $this->entries[ $id ]['type'];
	}

	/**
	 * Gets every entry ID.
	 *
	 * @since n.e.x.t
	 *
	 * @return string[] Entry IDs.
	 */
	public function get_ids(): array {
		return array_keys( $this->entries );
	}

	/**
	 * Gets the shared instances built so far that are of the given type.
	 *
	 * Services that haven't been built hold no state yet, so they are left out.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $type Class or interface name.
	 * @return object[] Built instances of the type.
	 */
	public function get_built_instances( string $type ): array {
		return array_values(
			array_filter(
				$this->instances,
				function ( $instance ) use ( $type ) {
					return $instance instanceof $type;
				}
			)
		);
	}

	/**
	 * Prevents any further changes to the entries.
	 *
	 * @since n.e.x.t
	 */
	public function seal(): void {
		$this->sealed = true;
	}

	/**
	 * Checks whether the container is sealed.
	 *
	 * @since n.e.x.t
	 *
	 * @return bool True if sealed.
	 */
	public function is_sealed(): bool {
		return $this->sealed;
	}

	/**
	 * Adds a new entry.
	 *
	 * @param string $id    Entry ID.
	 * @param array  $entry Entry.
	 *
	 * @throws Container_Exception When sealed or the ID already exists.
	 */
	private function add( string $id, array $entry ): void {
		$this->assert_not_sealed( $id );
		if ( isset( $this->entries[ $id ] ) ) {
			throw new Container_Exception( sprintf( 'Container entry "%s" is already registered.', $id ) );
		}
		$this->entries[ $id ] = $entry;
	}

	/**
	 * Builds an instance, detecting cycles and wrapping creator errors.
	 *
	 * @param string   $id      Entry ID.
	 * @param callable $creator Creator.
	 * @return mixed Instance.
	 *
	 * @throws Container_Exception On a cycle, or when the creator throws.
	 */
	private function create( string $id, callable $creator ) {
		if ( in_array( $id, $this->resolving, true ) ) {
			throw new Container_Exception( sprintf( 'Circular dependency: %s -> %s', implode( ' -> ', $this->resolving ), $id ) );
		}

		$this->resolving[] = $id;
		try {
			return $creator( $this );
		} catch ( Container_Exception $e ) {
			throw $e;
		} catch ( Throwable $e ) {
			throw new Container_Exception( sprintf( 'Creating "%s" failed: %s', $id, $e->getMessage() ), 0, $e );
		} finally {
			array_pop( $this->resolving );
		}
	}

	/**
	 * Turns a creator into a callable.
	 *
	 * @param string          $id      Entry ID.
	 * @param callable|string $creator Callable, or class name.
	 * @return callable Creator.
	 *
	 * @throws Container_Exception When the creator is neither callable nor an existing class.
	 */
	private function validate_creator( string $id, $creator ): callable {
		if ( is_string( $creator ) && class_exists( $creator ) ) {
			return function () use ( $creator ) {
				return new $creator();
			};
		}
		if ( is_callable( $creator ) ) {
			return $creator;
		}
		throw new Container_Exception( sprintf( 'The creator for "%s" is neither callable nor an existing class.', $id ) );
	}

	/**
	 * Throws when sealed.
	 *
	 * @param string $id Entry ID being changed.
	 *
	 * @throws Container_Exception When sealed.
	 */
	private function assert_not_sealed( string $id ): void {
		if ( $this->sealed ) {
			throw new Container_Exception( sprintf( 'Cannot change "%s": the container is sealed.', $id ) );
		}
	}
}
