<?php
/**
 * Class Google\Site_Kit\PHPStan\Nonce_Verification\Tests\Nonce_Verification_RuleTest
 *
 * @package   Google\Site_Kit\PHPStan\Nonce_Verification\Tests
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\PHPStan\Nonce_Verification\Tests;

use Google\Site_Kit\PHPStan\Nonce_Verification\Call_Collector;
use Google\Site_Kit\PHPStan\Nonce_Verification\Closure_Collector;
use Google\Site_Kit\PHPStan\Nonce_Verification\Nonce_Verification_Rule;
use PHPStan\Rules\Rule;
use PHPStan\Testing\RuleTestCase;

/**
 * @extends RuleTestCase<Nonce_Verification_Rule>
 */
class Nonce_Verification_RuleTest extends RuleTestCase {

	const TIP = 'Verify a nonce in this function, or add an @phpstan-ignore comment that says why the read needs no nonce.';

	protected function getRule(): Rule {
		return new Nonce_Verification_Rule();
	}

	protected function getCollectors(): array {
		return array(
			new Call_Collector( $this->createReflectionProvider() ),
			new Closure_Collector(),
		);
	}

	public static function getAdditionalConfigFiles(): array {
		return array_merge(
			parent::getAdditionalConfigFiles(),
			array(
				__DIR__ . '/../../../../vendor/szepeviktor/phpstan-wordpress/extension.neon',
				__DIR__ . '/phpstan.neon',
			)
		);
	}

	public function test_reports_unverified_reads() {
		$this->analyse(
			array( __DIR__ . '/data/reads.php' ),
			array(
				array( 'Request input INPUT_POST is read in a function that does not verify a nonce.', 30, self::TIP ),
				array( 'Request input INPUT_GET is read in a function that does not verify a nonce.', 34, self::TIP ),
				array( 'Request input INPUT_POST is read in a function that does not verify a nonce.', 38, self::TIP ),
				array( 'Request input INPUT_POST is read in a function that does not verify a nonce.', 63, self::TIP ),
				array( 'Request input INPUT_POST is read in a function that does not verify a nonce.', 96, self::TIP ),
				array( 'Request input INPUT_POST is read in a function that does not verify a nonce.', 103, self::TIP ),
				array( 'Request input INPUT_POST is read in a function that does not verify a nonce.', 112, self::TIP ),
			)
		);
	}
}
