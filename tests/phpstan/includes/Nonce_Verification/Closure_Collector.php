<?php
/**
 * Class Google\Site_Kit\PHPStan\Nonce_Verification\Closure_Collector
 *
 * @package   Google\Site_Kit\PHPStan\Nonce_Verification
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\PHPStan\Nonce_Verification;

use PhpParser\Node;
use PhpParser\Node\FunctionLike;
use PhpParser\Node\Expr\ArrowFunction;
use PhpParser\Node\Expr\Closure;
use PHPStan\Analyser\Scope;
use PHPStan\Collectors\Collector;

/**
 * Collects where each closure and arrow function starts and ends in its file.
 *
 * A closure is usually a callback that runs on its own, so its calls are checked
 * apart from the function that contains it.
 *
 * @implements Collector<FunctionLike, array{0: int, 1: int}>
 */
final class Closure_Collector implements Collector {

	/**
	 * Gets the node type this collector handles.
	 *
	 * @return string Node class name.
	 */
	public function getNodeType(): string {
		return FunctionLike::class;
	}

	/**
	 * Collects the position of a closure.
	 *
	 * @param Node  $node  Function node.
	 * @param Scope $scope Scope of the node.
	 * @return array|null Start and end positions, or null when the node is not a closure.
	 */
	public function processNode( Node $node, Scope $scope ) {
		if ( ! $node instanceof Closure && ! $node instanceof ArrowFunction ) {
			return null;
		}

		return array( $node->getStartFilePos(), $node->getEndFilePos() );
	}
}
