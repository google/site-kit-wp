<?php
/**
 * PHP-Scoper configuration file.
 *
 * @package   Google\Site_Kit
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

use Symfony\Component\Finder\Finder;

// The packages to prefix are passed by bin/prefix-dependencies.php, which decides which packages are production dependencies.
$packages = array_filter( explode( ',', (string) getenv( 'GOOGLESITEKIT_PREFIX_PACKAGES' ) ) );
if ( empty( $packages ) ) {
	// Without any packages, the finder below would match every file in `vendor`, including dev packages.
	throw new InvalidArgumentException( 'No packages to prefix. Run `composer run prefix-dependencies` instead.' );
}

return array(
	'prefix'                  => 'Google\\Site_Kit_Dependencies',
	'finders'                 => array(
		// All files of the packages to prefix.
		Finder::create()
			->files()
			->in( __DIR__ . '/vendor' )
			// Match package directories exactly, e.g. so that `google/apiclient` doesn't also match `google/apiclient-services-*`.
			->path(
				array_map(
					fn ( $name ) => '#^' . preg_quote( $name, '#' ) . '/#',
					$packages
				)
			)
			->ignoreVCS( true )
			->notName( '/LICENSE|.*\\.md|.*\\.dist|Makefile|composer\\.(json|lock)/' )
			->exclude(
				array(
					'doc',
					'test',
					'test_old',
					'tests',
					'Tests',
					'vendor-bin',
					'.github',
				)
			),
	),
	'exclude-files'           => array(
		// This dependency is a global function which should remain global.
		'vendor/ralouphie/getallheaders/src/getallheaders.php',
		// PHP-Scoper writes files relative to the deepest directory common to all input files. Copying a
		// file from `vendor/composer` keeps that directory `vendor` even when only one package is prefixed,
		// so each package is always written to `<output-dir>/<package-name>`.
		'vendor/composer/installed.php',
	),
	'patchers'                => array(
		function ( $file_path, $prefix, $contents ) {
			// Avoid prefixing the `static` keyword in some places.
			$contents = str_replace( "\\$prefix\\static", 'static', $contents );

			// Use double backslashes for class names in strings.
			$doubled_backslash_prefix = str_replace( '\\', '\\\\', $prefix );

			if ( false !== strpos( $file_path, 'vendor/google/apiclient/' ) ) {
				$contents = str_replace( "'\\\\GuzzleHttp\\\\ClientInterface", "'\\\\" . $doubled_backslash_prefix . '\\\\GuzzleHttp\\\\ClientInterface', $contents );
				$contents = str_replace( "'Google_", "'" . $prefix . '\Google_', $contents );
			}
			if ( false !== strpos( $file_path, 'vendor/google/auth/' ) ) {
				$contents = str_replace( "'GuzzleHttp\\\\ClientInterface", "'" . $doubled_backslash_prefix . '\\\\GuzzleHttp\\\\ClientInterface', $contents );
			}
			if ( false !== strpos( $file_path, 'apiclient-services-analyticsadmin.v1alpha' ) ) {
				// Put v1alpha library in alternate namespace to avoid collision with v1beta for some things.
				$contents = preg_replace(
					// Use a regular expression to avoid prefixing those that have V1alpha already.
					'/GoogleAnalyticsAdmin(V1alpha)?/',
					'GoogleAnalyticsAdminV1alpha',
					$contents
				);
			}
			if ( preg_match( '#vendor/symfony/polyfill-[^/]+/(bootstrap(80)?\.php|Resources/stubs/.+\.php)$#', $file_path ) ) {
				// Symfony polyfills declare global functions and classes, e.g. `str_contains()` and `Normalizer`,
				// which must stay global. Prefixed code refers to them by their global names, so a polyfill
				// declared in the prefixed namespace would leave them undefined on PHP versions or hosts that
				// lack them. The bootstrap files declare the functions and the `Resources/stubs` files declare
				// the classes, which are loaded through the class map.
				$contents = preg_replace(
					'/^namespace ' . preg_quote( $prefix, '/' ) . ';\R/m',
					'',
					$contents,
					1
				);
				// Without the namespace, the stubs' relative references to the prefixed polyfill implementations,
				// e.g. `extends Symfony\Polyfill\Intl\Normalizer\Normalizer`, must be fully qualified.
				$contents = preg_replace( '/(?<![\\\\\w])Symfony\\\\Polyfill\\\\/', '\\\\' . str_replace( '\\', '\\\\', $prefix ) . '\\\\Symfony\\\\Polyfill\\\\', $contents );
				// PHP-Scoper aliases each stub class to its global name, which it now already has.
				$contents = preg_replace( '/^[ \t]*\\\\class_alias\(.*\);\R?/m', '', $contents );
			}
			if ( false !== strpos( $file_path, 'phpseclib' ) ) {
				// phpseclib dynamically constructs FQCNs from partial strings that
				// PHP-Scoper can't automatically prefix, e.g.:
				// $fqmain = 'phpseclib3\Math\BigInteger\Engines\' . $main
				//
				// This prefixes any string-quoted 'phpseclib3' namespace reference,
				// handling both single (\) and double (\\) backslash escaping forms
				// that may result from php-parser's normalization of single-quoted strings.
				//
				// Pattern (regex):  /'\\{0,2}phpseclib3(?=\\)/
				// '           — opening single quote of the string literal
				// \\{0,2}     — 0, 1, or 2 literal backslashes (covers all escaping forms)
				// phpseclib3  — the namespace root.
				// (?=\\)      — lookahead: must be followed by a backslash (avoids false matches).
				$prefixed_ns = str_replace( '\\', '\\\\', "\\{$prefix}\\phpseclib3" );
				$contents    = preg_replace_callback(
					"/'\\\\{0,2}phpseclib3(?=\\\\)/",
					fn() => "'" . $prefixed_ns,
					$contents
				);
			}

			return $contents;
		},
	),
	'expose-namespaces'       => array(),
	'expose-global-constants' => false,
	'expose-global-classes'   => false,
	'expose-global-functions' => false,
);
