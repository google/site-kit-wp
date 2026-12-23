<?php
/**
 * Class Google\Site_Kit\Tests\Unit\TestCase
 *
 * @package   Google\Site_Kit\Tests\Unit
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Unit;

use Yoast\PHPUnitPolyfills\TestCases\TestCase as Polyfills_TestCase;

/**
 * Base class for unit tests, which run without WordPress.
 *
 * Extends the PHPUnit Polyfills test case, so tests use `set_up()` and
 * `tear_down()` and run on every PHPUnit version CI uses.
 */
abstract class TestCase extends Polyfills_TestCase {
}
