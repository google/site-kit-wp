<?php
/**
 * Class Google\Site_Kit\PHPStan\Nonce_Verification\Nonce_Verification_Rule
 *
 * @package   Google\Site_Kit\PHPStan\Nonce_Verification
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\PHPStan\Nonce_Verification;

use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\CollectedDataNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleErrorBuilder;

/**
 * Reports POST and GET input read in a function that never verifies a nonce.
 *
 * A function verifies a nonce when it calls a WordPress nonce verifier, or calls a
 * method that does, at any depth. Each closure counts as a function of its own.
 *
 * @implements Rule<CollectedDataNode>
 */
final class Nonce_Verification_Rule implements Rule {

	/**
	 * Error identifier, for `@phpstan-ignore` comments.
	 */
	const IDENTIFIER = 'siteKit.nonceVerification';

	/**
	 * Gets the node type this rule handles.
	 *
	 * @return string Node class name.
	 */
	public function getNodeType(): string {
		return CollectedDataNode::class;
	}

	/**
	 * Reports each unverified read.
	 *
	 * @param Node  $node  Collected data node.
	 * @param Scope $scope Scope.
	 * @return array Rule errors.
	 */
	public function processNode( Node $node, Scope $scope ): array {
		$closures  = $node->get( Closure_Collector::class );
		$verifying = array();
		$calls     = array();
		$reads     = array();

		foreach ( $node->get( Call_Collector::class ) as $file => $entries ) {
			foreach ( $entries as list( $owner, $position, $line, $kind, $value ) ) {
				$function = self::function_key( $closures[ $file ] ?? array(), $file, $position, $owner );

				if ( 'verify' === $kind ) {
					$verifying[ $function ] = true;
				} elseif ( 'call' === $kind ) {
					$calls[ $function ][] = $value;
				} else {
					$reads[] = array( $file, $line, $function, $value );
				}
			}
		}

		do {
			$changed = false;
			foreach ( $calls as $function => $methods ) {
				if ( isset( $verifying[ $function ] ) ) {
					continue;
				}
				foreach ( $methods as $method ) {
					if ( isset( $verifying[ $method ] ) ) {
						$verifying[ $function ] = true;
						$changed                = true;
						break;
					}
				}
			}
		} while ( $changed );

		$errors = array();
		foreach ( $reads as list( $file, $line, $function, $type ) ) {
			if ( isset( $verifying[ $function ] ) ) {
				continue;
			}

			$errors[] = RuleErrorBuilder::message( sprintf( 'Request input %s is read in a function that does not verify a nonce.', $type ) )
				->file( $file )
				->line( $line )
				->identifier( self::IDENTIFIER )
				->tip( 'Verify a nonce in this function, or add an @phpstan-ignore comment that says why the read needs no nonce.' )
				->build();
		}

		return $errors;
	}

	/**
	 * Gets the key of the function a call belongs to.
	 *
	 * A call inside a closure belongs to the innermost closure that contains it.
	 *
	 * @param array  $closures Start and end positions of the closures in the file.
	 * @param string $file     File path.
	 * @param int    $position Position of the call in the file.
	 * @param string $owner    Key of the named function that contains the call.
	 * @return string Function key.
	 */
	private static function function_key( array $closures, $file, $position, $owner ) {
		$innermost = null;

		foreach ( $closures as list( $start, $end ) ) {
			if ( $position >= $start && $position <= $end && ( null === $innermost || $start > $innermost ) ) {
				$innermost = $start;
			}
		}

		return null === $innermost ? $owner : 'closure:' . $file . '#' . $innermost;
	}
}
