<?php
/**
 * Module_HomepageTest
 *
 * @package   Google\Site_Kit\Tests\Core\Modules
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Modules;

use Google\Site_Kit\Context;
use Google\Site_Kit\Modules\Ads;
use Google\Site_Kit\Modules\Analytics_4;
use Google\Site_Kit\Modules\PageSpeed_Insights;
use Google\Site_Kit\Modules\Reader_Revenue_Manager;
use Google\Site_Kit\Modules\Search_Console;
use Google\Site_Kit\Modules\Sign_In_With_Google;
use Google\Site_Kit\Modules\Site_Verification;
use Google\Site_Kit\Modules\Tag_Manager;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 */
class Module_HomepageTest extends TestCase {

	/**
	 * @dataProvider data_modules
	 *
	 * @param string $module_class Module class name.
	 * @param string $homepage     Expected homepage URL.
	 */
	public function test_homepage__ignores_translations( $module_class, $homepage ) {
		add_filter(
			'gettext',
			function ( $translation, $text, $domain ) {
				return 'google-site-kit' === $domain && 0 === strpos( $text, 'https://' ) ? 'https://example.com/translated' : $translation;
			},
			10,
			3
		);

		$module = new $module_class( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertSame( $homepage, $module->homepage, 'The module homepage should not be translatable.' );
	}

	public function data_modules() {
		return array(
			'Ads'                    => array( Ads::class, 'https://google.com/ads' ),
			'Analytics_4'            => array( Analytics_4::class, 'https://analytics.google.com/analytics/web' ),
			'PageSpeed_Insights'     => array( PageSpeed_Insights::class, 'https://pagespeed.web.dev' ),
			'Reader_Revenue_Manager' => array( Reader_Revenue_Manager::class, 'https://publishercenter.google.com' ),
			'Search_Console'         => array( Search_Console::class, 'https://search.google.com/search-console' ),
			'Sign_In_With_Google'    => array( Sign_In_With_Google::class, 'https://developers.google.com/identity/gsi/web/guides/overview' ),
			'Site_Verification'      => array( Site_Verification::class, 'https://www.google.com/webmasters/verification/home' ),
			'Tag_Manager'            => array( Tag_Manager::class, 'https://tagmanager.google.com/' ),
		);
	}
}
