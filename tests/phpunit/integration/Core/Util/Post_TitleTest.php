<?php
/**
 * Class Google\Site_Kit\Tests\Core\Util\Post_TitleTest
 *
 * @package   Google\Site_Kit\Tests\Core\Util
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Util;

use Google\Site_Kit\Core\Util\Post_Title;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Util
 */
class Post_TitleTest extends TestCase {

	public function test_get_plain_title__returns_text_with_no_html_or_entities() {
		$post = $this->factory()->post->create_and_get( array( 'post_title' => "It's <em>Q&A</em> time" ) );

		// `wptexturize()` writes the apostrophe as `&#8217;`, which decodes to `’`.
		$this->assertSame(
			'It’s Q&A time',
			Post_Title::get_plain_title( $post ),
			'The title should have no HTML tag, and its apostrophe and ampersand should not be the HTML entities `&#8217;` and `&#038;`.'
		);
	}

	/**
	 * @dataProvider data_posts_with_title_prefix
	 *
	 * @param array $post_args Arguments of a post that `get_the_title()` would prefix with `Private: ` or `Protected: `.
	 */
	public function test_get_plain_title__returns_title_without_prefix( $post_args ) {
		$post = $this->factory()->post->create_and_get( array_merge( array( 'post_title' => 'Travel tips' ), $post_args ) );

		$this->assertSame( 'Travel tips', Post_Title::get_plain_title( $post ), 'The title should have no `Private: ` or `Protected: ` prefix.' );
	}

	public function data_posts_with_title_prefix() {
		return array(
			'private post'            => array( array( 'post_status' => 'private' ) ),
			'password-protected post' => array( array( 'post_password' => 'secret' ) ),
		);
	}
}
