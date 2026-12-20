<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\Server_Events_ProviderTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers;

use Exception;
use Google\Site_Kit\Context;
use Google\Site_Kit\Tests\MutableInput;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Modules
 * @group Analytics_4
 */
class Server_Events_ProviderTest extends TestCase {

	/**
	 * Provider whose protected methods the test calls.
	 *
	 * @var FakeServerEventsProvider
	 */
	private $provider;

	public function set_up() {
		parent::set_up();

		$this->provider = new FakeServerEventsProvider( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE, new MutableInput() ) );
	}

	public function tear_down() {
		unset( $_SERVER['HTTP_REFERER'], $_SERVER['HTTP_RANGE'] );
		// The test framework resets the permalink structure only for core tests.
		$this->set_permalink_structure( '' );

		parent::tear_down();
	}

	public function test_get_event_params__returns_method_passed_in_with_provider_slug_and_page_of_referer() {
		$this->set_permalink_structure( '/%postname%/' );
		$this->factory()->post->create(
			array(
				'post_title' => 'Travel tips',
				'post_name'  => 'travel-tips',
			)
		);
		$_SERVER['HTTP_REFERER'] = 'http://example.org/travel-tips/';

		$this->assertSame(
			array(
				'method'                       => 'google',
				'googlesitekit_event_provider' => 'fake',
				'page_location'                => 'http://example.org/travel-tips/',
				'page_title'                   => 'Travel tips',
			),
			$this->provider->call_get_event_params( 'google' ),
			"The params should be the `method` passed in, then the provider's slug as `googlesitekit_event_provider`, then the permalink and title of the referer's post."
		);
	}

	/**
	 * @dataProvider data_referer_suffixes
	 *
	 * @param string $suffix Query string or fragment after the address of the post.
	 */
	public function test_get_referer_params__returns_permalink_and_title_of_post( $suffix ) {
		$this->set_permalink_structure( '/%postname%/' );
		$this->factory()->post->create(
			array(
				'post_title' => "It's Q&A time",
				'post_name'  => 'q-and-a',
			)
		);
		$_SERVER['HTTP_REFERER'] = "http://example.org/q-and-a/$suffix";

		$this->assertSame(
			array(
				'page_location' => 'http://example.org/q-and-a/',
				'page_title'    => 'It’s Q&A time',
			),
			$this->provider->call_get_referer_params(),
			"The params should have the permalink of the post, without `$suffix`, and its title as plain text."
		);
	}

	public function test_get_referer_params__returns_permalink_of_page_with_plain_permalinks() {
		$page_id                 = $this->factory()->post->create(
			array(
				'post_type'  => 'page',
				'post_title' => 'My account',
			)
		);
		$_SERVER['HTTP_REFERER'] = "http://example.org/?page_id=$page_id&utm_source=newsletter";

		$this->assertSame(
			array(
				'page_location' => "http://example.org/?page_id=$page_id",
				'page_title'    => 'My account',
			),
			$this->provider->call_get_referer_params(),
			'With plain permalinks, the params should have the permalink of the page, with the query string that names the page and without the rest.'
		);
	}

	public function data_referer_suffixes() {
		return array(
			'query string and fragment' => array( '?utm_source=newsletter#comments' ),
			'fragment alone'            => array( '#comments' ),
		);
	}

	/**
	 * @dataProvider data_login_page_suffixes
	 *
	 * @param string $suffix Query string or fragment after the address of the login page.
	 */
	public function test_get_referer_params__returns_no_title_for_referer_that_names_no_post( $suffix ) {
		// Fails if the provider calls `get_post( 0 )`, which returns this global post.
		$GLOBALS['post']         = $this->factory()->post->create_and_get();
		$_SERVER['HTTP_REFERER'] = "http://example.org/wp-login.php$suffix";

		$this->assertSame(
			array( 'page_location' => 'http://example.org/wp-login.php' ),
			$this->provider->call_get_referer_params(),
			"The params of an address that names no post, such as the login page, should have the address without `$suffix`, and no title."
		);
	}

	public function data_login_page_suffixes() {
		return array(
			'query string' => array( '?action=register' ),
			'fragment'     => array( '#login' ),
		);
	}

	/**
	 * @dataProvider data_posts_without_public_page
	 *
	 * @param array $post_args Arguments of a post that has no public page.
	 */
	public function test_get_referer_params__returns_no_title_for_post_without_public_page( $post_args ) {
		$post_id                 = $this->factory()->post->create( array_merge( array( 'post_title' => 'Travel tips' ), $post_args ) );
		$_SERVER['HTTP_REFERER'] = "http://example.org/?p=$post_id";

		$this->assertSame(
			array( 'page_location' => 'http://example.org/' ),
			$this->provider->call_get_referer_params(),
			'The params of a post that has no public page should have the address without the query string, and no title.'
		);
	}

	public function data_posts_without_public_page() {
		return array(
			'draft'                        => array( array( 'post_status' => 'draft' ) ),
			'post of a type with no pages' => array( array( 'post_type' => 'wp_block' ) ),
		);
	}

	public function test_get_referer_params__returns_title_of_attachment_page() {
		// Fails if the provider checks the attachment's own `post_status`, which is `inherit`.
		$attachment_id           = $this->factory()->attachment->create_object(
			array(
				'file'       => 'map.jpg',
				'post_title' => 'Map',
			)
		);
		$_SERVER['HTTP_REFERER'] = "http://example.org/?attachment_id=$attachment_id";

		$this->assertSame(
			array(
				'page_location' => "http://example.org/?attachment_id=$attachment_id",
				'page_title'    => 'Map',
			),
			$this->provider->call_get_referer_params(),
			'The params of an attachment page should have its permalink and the title of the attachment.'
		);
	}

	public function test_get_referer_params__returns_home_page_of_site_in_subdirectory() {
		add_filter( 'pre_option_home', fn () => 'http://example.org/blog' );
		$_SERVER['HTTP_REFERER'] = 'http://example.org/blog';

		$this->assertSame(
			array( 'page_location' => 'http://example.org/blog' ),
			$this->provider->call_get_referer_params(),
			'The params should have the home page of a site in a subdirectory, whose address has no trailing slash.'
		);
	}

	/**
	 * @dataProvider data_referers_outside_the_site
	 *
	 * @param string|null $referer Referer of the request, or null where the request has no referer.
	 */
	public function test_get_referer_params__returns_no_params_for_referer_outside_the_site( $referer ) {
		add_filter( 'pre_option_home', fn () => 'http://example.org/blog' );
		$_SERVER['HTTP_REFERER'] = $referer;

		$this->assertSame( array(), $this->provider->call_get_referer_params(), 'A missing referer, or one that is not a page of the site, should give no params.' );
	}

	public function data_referers_outside_the_site() {
		return array(
			'another host'              => array( 'http://example.com/blog/' ),
			'another scheme'            => array( 'https://example.org/blog/' ),
			'another port'              => array( 'http://example.org:8080/blog/' ),
			'path that starts the same' => array( 'http://example.org/blogroll/' ),
			'home path later in a path' => array( 'http://example.org/shop/blog/' ),
			'no referer'                => array( null ),
		);
	}

	/**
	 * @group ms-required
	 */
	public function test_get_referer_params__returns_no_params_on_main_site_for_referer_on_another_site_of_the_network() {
		$this->factory()->blog->create( array( 'path' => '/sub2/' ) );
		$_SERVER['HTTP_REFERER'] = 'http://example.org/sub2/travel-tips/';

		$this->assertSame( array(), $this->provider->call_get_referer_params(), 'On the main site, an address on another site of the network should give no params.' );
	}

	/**
	 * @group ms-required
	 */
	public function test_get_referer_params__returns_no_params_for_referer_on_no_site_of_the_network() {
		// Fails if the provider reads the ID of the site that `get_site_by_path()` does not find.
		add_filter( 'pre_get_site_by_path', '__return_false' );
		$_SERVER['HTTP_REFERER'] = 'http://example.org/travel-tips/';

		$this->assertSame( array(), $this->provider->call_get_referer_params(), 'An address on no site of the network should give no params.' );
	}

	/**
	 * @dataProvider data_ranges_from_first_byte
	 *
	 * @param string|null $range `Range` header of the request, or null if the request has none.
	 */
	public function test_is_request_for_later_part__returns_false_for_request_from_first_byte( $range ) {
		$_SERVER['HTTP_RANGE'] = $range;

		$this->assertFalse( $this->provider->call_is_request_for_later_part(), 'A request with no `Range` header, or one from the first byte, should not ask for a later part of the file.' );
	}

	public function data_ranges_from_first_byte() {
		return array(
			'no Range header'             => array( null ),
			'whole file'                  => array( 'bytes=0-' ),
			'first part'                  => array( 'bytes=0-1023' ),
			'case-insensitive whole file' => array( 'Bytes=0-' ),
		);
	}

	/**
	 * @dataProvider data_ranges_after_first_byte
	 *
	 * @param string $range `Range` header of the request.
	 */
	public function test_is_request_for_later_part__returns_true_for_later_part( $range ) {
		$_SERVER['HTTP_RANGE'] = $range;

		$this->assertTrue( $this->provider->call_is_request_for_later_part(), 'A request that does not start at the first byte should ask for a later part of the file.' );
	}

	public function data_ranges_after_first_byte() {
		return array(
			'later part' => array( 'bytes=1024-' ),
			'last bytes' => array( 'bytes=-500' ),
		);
	}

	public function test_run_safely__runs_callback_and_stops_its_error() {
		$has_run = false;
		$error   = null;

		try {
			$this->provider->call_run_safely(
				function () use ( &$has_run ) {
					$has_run = true;

					throw new Exception( 'Test error.' );
				}
			);
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertTrue( $has_run, 'The callback should run.' );
		$this->assertNull( $error, 'The error of the callback should not reach the code that runs it.' );
	}
}
