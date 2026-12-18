<?php
/**
 * Unit test bootstrap.
 *
 * Loads only the autoloaders. WordPress is not loaded, so a unit test that
 * reaches a WordPress function fails at once: test that class as an
 * integration test instead. Never stub WordPress functions here.
 *
 * @package   Google\Site_Kit
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

require_once dirname( __DIR__, 3 ) . '/vendor/autoload.php';
require_once __DIR__ . '/TestCase.php';
