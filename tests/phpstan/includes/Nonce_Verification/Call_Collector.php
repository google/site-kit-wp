<?php
/**
 * Class Google\Site_Kit\PHPStan\Nonce_Verification\Call_Collector
 *
 * @package   Google\Site_Kit\PHPStan\Nonce_Verification
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\PHPStan\Nonce_Verification;

use PhpParser\Node;
use PhpParser\Node\Expr\CallLike;
use PhpParser\Node\Expr\ConstFetch;
use PhpParser\Node\Expr\FuncCall;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\NullsafeMethodCall;
use PhpParser\Node\Expr\StaticCall;
use PhpParser\Node\Identifier;
use PhpParser\Node\Name;
use PHPStan\Analyser\Scope;
use PHPStan\Collectors\Collector;
use PHPStan\Reflection\ClassReflection;
use PHPStan\Reflection\MethodReflection;
use PHPStan\Reflection\ReflectionProvider;
use PHPStan\Type\ObjectType;

/**
 * Collects the calls that matter for nonce verification.
 *
 * For each call, it records the function that makes it and one of these:
 * - `verify`: a call to a WordPress nonce verifier.
 * - `call`: a call to a method, as `Declaring_Class::method`.
 * - `read`: a read of POST or GET input through `Input::filter()` or `filter_input()`.
 *
 * @implements Collector<CallLike, array{0: string, 1: int, 2: int, 3: string, 4: string}>
 */
final class Call_Collector implements Collector {

	/**
	 * Input class whose `filter()` method reads request input.
	 */
	const INPUT_CLASS = 'Google\\Site_Kit\\Core\\Util\\Input';

	/**
	 * WordPress functions that verify a nonce.
	 */
	const VERIFIERS = array( 'wp_verify_nonce', 'check_admin_referer', 'check_ajax_referer' );

	/**
	 * Input types that a request can set.
	 */
	const INPUT_TYPES = array( 'INPUT_POST', 'INPUT_GET' );

	/**
	 * Reflection provider.
	 *
	 * @var ReflectionProvider
	 */
	private $reflection_provider;

	/**
	 * Constructor.
	 *
	 * @param ReflectionProvider $reflection_provider Reflection provider.
	 */
	public function __construct( ReflectionProvider $reflection_provider ) {
		$this->reflection_provider = $reflection_provider;
	}

	/**
	 * Gets the node type this collector handles.
	 *
	 * @return string Node class name.
	 */
	public function getNodeType(): string {
		return CallLike::class;
	}

	/**
	 * Collects data about one call.
	 *
	 * @param Node  $node  Call node.
	 * @param Scope $scope Scope of the call.
	 * @return array|null Collected data, or null when the call does not matter.
	 */
	public function processNode( Node $node, Scope $scope ) {
		if ( $node instanceof FuncCall ) {
			return $this->process_function_call( $node, $scope );
		}

		if ( $node instanceof MethodCall || $node instanceof NullsafeMethodCall ) {
			if ( ! $node->name instanceof Identifier ) {
				return null;
			}

			$name = $node->name->toLowerString();

			if ( 'filter' === $name && ( new ObjectType( self::INPUT_CLASS ) )->isSuperTypeOf( $scope->getType( $node->var ) )->yes() ) {
				return $this->read( $node, $scope );
			}

			return $this->method_call( $node, $scope, $scope->getType( $node->var )->getObjectClassReflections(), $name );
		}

		if ( $node instanceof StaticCall ) {
			if ( ! $node->name instanceof Identifier || ! $node->class instanceof Name ) {
				return null;
			}

			$class_name = $scope->resolveName( $node->class );
			if ( ! $this->reflection_provider->hasClass( $class_name ) ) {
				return null;
			}

			return $this->method_call( $node, $scope, array( $this->reflection_provider->getClass( $class_name ) ), $node->name->toLowerString() );
		}

		return null;
	}

	/**
	 * Collects data about a function call.
	 *
	 * @param FuncCall $node  Call node.
	 * @param Scope    $scope Scope of the call.
	 * @return array|null Collected data, or null when the call does not matter.
	 */
	private function process_function_call( FuncCall $node, Scope $scope ) {
		if ( ! $node->name instanceof Name ) {
			return null;
		}

		$name = $this->reflection_provider->resolveFunctionName( $node->name, $scope );
		if ( null === $name ) {
			return null;
		}

		$name = strtolower( $name );

		if ( in_array( $name, self::VERIFIERS, true ) ) {
			return $this->entry( $node, $scope, 'verify', $name );
		}

		if ( 'filter_input' === $name ) {
			return $this->read( $node, $scope );
		}

		return null;
	}

	/**
	 * Collects data about a method call.
	 *
	 * @param CallLike          $node    Call node.
	 * @param Scope             $scope   Scope of the call.
	 * @param ClassReflection[] $classes Classes the method may be called on.
	 * @param string            $name    Method name, lowercase.
	 * @return array|null Collected data, or null when the method cannot be resolved.
	 */
	private function method_call( CallLike $node, Scope $scope, array $classes, $name ) {
		foreach ( $classes as $class ) {
			if ( $class->hasMethod( $name ) ) {
				return $this->entry( $node, $scope, 'call', self::method_key( $class->getMethod( $name, $scope ) ) );
			}
		}

		return null;
	}

	/**
	 * Collects data about a read of request input.
	 *
	 * @param CallLike $node  Call node.
	 * @param Scope    $scope Scope of the call.
	 * @return array|null Collected data, or null when the read is not of POST or GET input.
	 */
	private function read( CallLike $node, Scope $scope ) {
		$args = $node->getArgs();
		if ( ! isset( $args[0] ) || ! $args[0]->value instanceof ConstFetch ) {
			return null;
		}

		$type = strtoupper( $args[0]->value->name->toString() );
		if ( ! in_array( $type, self::INPUT_TYPES, true ) ) {
			return null;
		}

		return $this->entry( $node, $scope, 'read', $type );
	}

	/**
	 * Builds one collected entry.
	 *
	 * @param Node   $node  Call node.
	 * @param Scope  $scope Scope of the call.
	 * @param string $kind  Entry kind: `verify`, `call` or `read`.
	 * @param string $value Verifier name, method key or input type.
	 * @return array Collected data.
	 */
	private function entry( Node $node, Scope $scope, $kind, $value ) {
		return array( self::owner_key( $scope ), $node->getStartFilePos(), $node->getStartLine(), $kind, $value );
	}

	/**
	 * Gets the key of the function that contains the scope.
	 *
	 * A read or call outside any function belongs to its file.
	 *
	 * @param Scope $scope Scope.
	 * @return string Function key.
	 */
	private static function owner_key( Scope $scope ) {
		$function = $scope->getFunction();

		if ( $function instanceof MethodReflection ) {
			return self::method_key( $function );
		}

		if ( null !== $function ) {
			return 'function:' . strtolower( $function->getName() );
		}

		return 'file:' . $scope->getFile();
	}

	/**
	 * Gets the key of a method: its declaring class and its lowercase name.
	 *
	 * @param MethodReflection $method Method.
	 * @return string Method key.
	 */
	private static function method_key( MethodReflection $method ) {
		return $method->getDeclaringClass()->getName() . '::' . strtolower( $method->getName() );
	}
}
