<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Benchmarking\Pure_PHP_BoundaryTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Benchmarking
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Benchmarking;

use Google\Site_Kit\Tests\TestCase;

/**
 * Ensures the standalone-compatible benchmarking computation classes stay free
 * of WordPress runtime dependencies so they can run outside WordPress.
 *
 * @group Analytics_4
 * @group Benchmarking
 */
class Pure_PHP_BoundaryTest extends TestCase {

	/**
	 * Disallowed WordPress symbol patterns in standalone benchmarking files.
	 *
	 * @var string[]
	 */
	const FORBIDDEN_WP_PATTERNS = array(
		'/\bWP_[A-Za-z0-9_]+\b/',
		'/\bwp_[a-z0-9_]+\s*\(/',
		'/\b(apply_filters|do_action|add_filter|add_action|get_option|update_option|get_posts|get_post|get_the_category|url_to_postid|home_url|untrailingslashit|trailingslashit|__|_e|_x|_n|esc_html|esc_url|sanitize_text_field)\s*\(/',
	);

	/**
	 * Benchmarking classes that must remain strictly free of WordPress calls.
	 *
	 * @var string[]
	 */
	const PURE_FILES = array(
		'Content_Screen.php',
		'Key_Factors.php',
		'Page_Classifier.php',
		'Period_Baseline.php',
		'Source_Classifier.php',
		'Typical_Traffic_Availability.php',
		'Wire_Format.php',
	);

	public function test_pure_php_classes_have_no_wordpress_dependencies() {
		$dir        = dirname( __DIR__, 6 ) . '/includes/Modules/Analytics_4/Benchmarking';
		$violations = array();

		foreach ( self::PURE_FILES as $filename ) {
			$path = $dir . '/' . $filename;
			$this->assertFileExists( $path, "Expected benchmarking class file {$filename} to exist." );

			// phpcs:ignore WordPressVIPMinimum.Performance.FetchingRemoteData.FileGetContentsUnknown
			$code = $this->strip_comments( file_get_contents( $path ) );
			foreach ( self::FORBIDDEN_WP_PATTERNS as $pattern ) {
				if ( preg_match( $pattern, $code, $matches ) ) {
					$violations[] = $filename . ': matched "' . $matches[0] . '"';
				}
			}
		}

		$this->assertSame( array(), $violations, implode( "\n", $violations ) );
	}

	/**
	 * Strips PHP comments so docblock mentions do not trigger false positives.
	 *
	 * @param string $source Raw PHP source.
	 * @return string Code without comments.
	 */
	private function strip_comments( $source ) {
		$out = '';
		foreach ( token_get_all( $source ) as $token ) {
			if ( is_array( $token ) && in_array( $token[0], array( T_COMMENT, T_DOC_COMMENT ), true ) ) {
				continue;
			}
			$out .= is_array( $token ) ? $token[1] : $token;
		}
		return $out;
	}
}
