<?php
/**
 * Base_Data_ProviderTest
 *
 * @package   Google\Site_Kit\Tests\Core\Assets
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Assets;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Assets\Base_Data_Provider;
use Google\Site_Kit\Tests\TestCase;

/**
 * The detailed base data tests stay in AssetsTest, where they check the printed
 * `_googlesitekitBaseData` global. These check the provider on its own, with no
 * hooks fired and nothing enqueued.
 *
 * @group Assets
 */
class Base_Data_ProviderTest extends TestCase {

	public function test_get_name() {
		$this->assertSame( 'base', ( new Base_Data_Provider( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->get_name(), 'The provider should be named base.' );
	}

	public function test_get_data__applies_the_public_filter() {
		add_filter(
			'googlesitekit_inline_base_data',
			function ( $data ) {
				$data['fromFilter'] = true;
				return $data;
			}
		);

		$data = ( new Base_Data_Provider( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) ) )->get_data();

		$this->assertTrue( $data['fromFilter'], 'The googlesitekit_inline_base_data filter should still apply.' );
		$this->assertSame( trailingslashit( home_url() ), $data['homeURL'], 'The data should include the home URL.' );
	}
}
