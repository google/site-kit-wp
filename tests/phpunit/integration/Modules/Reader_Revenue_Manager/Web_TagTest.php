<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Reader_Revenue_Manager\Web_TagTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Reader_Revenue_Manager
 * @copyright 2024 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Reader_Revenue_Manager;

use Google\Site_Kit\Modules\Reader_Revenue_Manager;
use Google\Site_Kit\Modules\Reader_Revenue_Manager\Web_Tag;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 * @group Reader_Revenue_Manager
 */
class Web_TagTest extends TestCase {
	const PUBLICATION_ID = '12345';

	const EXPECTED_SNIPPET_STRINGS = array(
		'Google Reader Revenue Manager snippet added by Site Kit',
		'https://news.google.com/swg/js/v1/swg-basic.js',
		'(self.SWG_BASIC=self.SWG_BASIC||[]).push(basicSubscriptions=>{basicSubscriptions.init({"type":"NewsArticle","isPartOfType":["Product"],"isPartOfProductId":"' . self::PUBLICATION_ID . ':openaccess","clientOptions":{"theme":"light","lang":"en-US"}});});',
	);

	public function set_up() {
		parent::set_up();

		$web_tag = new Web_Tag(
			self::PUBLICATION_ID,
			Reader_Revenue_Manager::MODULE_SLUG
		);
		$web_tag->register();
		$web_tag->set_product_id( 'openaccess' );
	}

	public function test_snippet_inserted() {
		do_action( 'wp_enqueue_scripts' );

		$footer_html = $this->capture_action( 'wp_footer' );

		foreach ( self::EXPECTED_SNIPPET_STRINGS as $snippet_string ) {
			$this->assertStringContainsString( $snippet_string, $footer_html, 'Footer HTML should contain expected Reader Revenue Manager snippet: ' . $snippet_string );
		}
	}

	public function test_snippet_tag_id_attribute() {
		do_action( 'wp_enqueue_scripts' );

		$footer_html = $this->capture_action( 'wp_footer' );

		// Checks the attribute and the source alone, because WordPress versions print the rest of the tag differently.
		$this->assertMatchesRegularExpression(
			'/<script data-googlesitekit-tag="12345"[^>]*\ssrc=["\']https:\/\/news\.google\.com\/swg\/js\/v1\/swg-basic\.js/',
			$footer_html,
			'The swg-basic.js script should have the publication ID in its tag ID attribute.'
		);
		$this->assertSame( 1, substr_count( $footer_html, 'data-googlesitekit-tag' ), 'The inline script before swg-basic.js should have no tag ID attribute.' );
		$this->assertStringContainsString( '<!-- End Google Reader Revenue Manager snippet added by Site Kit -->', $footer_html, 'The snippet should keep its closing comment.' );
	}

	public function test_snippet_tag_id_attribute__product_id_with_script_text() {
		// phpcs:disable WordPress.WP.EnqueuedResources.NonEnqueuedScript -- A product ID with script tag text.
		// Fails if the tag ID attribute lands inside the inline script, whose quotes it then breaks.
		// WordPress 7.0 and later escape `<script` there, so the test checks where the attribute lands, not the product ID.
		add_filter(
			'googlesitekit_reader_revenue_manager_product_id',
			function () {
				return 'x<script src=y';
			}
		);

		do_action( 'wp_enqueue_scripts' );

		$footer_html = $this->capture_action( 'wp_footer' );

		$this->assertMatchesRegularExpression(
			'/<script data-googlesitekit-tag="12345"[^>]*\ssrc=["\']https:\/\/news\.google\.com\/swg\/js\/v1\/swg-basic\.js/',
			$footer_html,
			'The swg-basic.js script should have the tag ID attribute when the product ID has script tag text.'
		);
		$this->assertSame( 1, substr_count( $footer_html, 'data-googlesitekit-tag' ), 'Only the swg-basic.js script should have the tag ID attribute.' );
		// phpcs:enable WordPress.WP.EnqueuedResources.NonEnqueuedScript
	}
}
