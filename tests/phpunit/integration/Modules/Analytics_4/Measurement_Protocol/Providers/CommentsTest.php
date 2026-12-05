<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers\CommentsTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Measurement_Protocol\Providers;

use Exception;
use Google\Site_Kit\Context;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers\Comments;
use Google\Site_Kit\Tests\Event_Collector_Mock_Trait;
use Google\Site_Kit\Tests\TestCase;
use Throwable;

/**
 * @group Modules
 * @group Analytics_4
 */
class CommentsTest extends TestCase {

	use Event_Collector_Mock_Trait;

	/**
	 * Comments provider instance.
	 *
	 * @var Comments
	 */
	private $comments;

	public function set_up() {
		parent::set_up();

		// Core's own `comment_post` callbacks email the moderator and the post author, and warn for a post that does not exist.
		remove_all_actions( 'comment_post' );

		$this->comments = new Comments( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
	}

	/**
	 * @dataProvider data_approved_statuses
	 *
	 * @param int|string $comment_approved Status that `pre_comment_approved` gives the comment.
	 */
	public function test_register_hooks__adds_submit_and_publish_events_for_approved_comment( $comment_approved ) {
		$this->comments->register_hooks( $this->create_event_collector_mock() );
		add_filter( 'pre_comment_approved', fn () => $comment_approved );

		$comment_id = $this->post_comment( $this->factory()->post->create() );

		$this->assertSame(
			array(
				array( 'comment_submit', "comment_submit:comment:$comment_id", 0 ),
				array( 'comment_publish', "comment_publish:comment:$comment_id", 0 ),
			),
			array_map( fn ( Event $event ) => array( $event->get_name(), $event->get_dedupe_key(), $event->get_specificity() ), $this->added_events ),
			'An approved comment should add `comment_submit` and `comment_publish`, each with the comment ID in its dedupe key and specificity 0.'
		);
	}

	public function data_approved_statuses() {
		return array(
			'approved, as core sets it'     => array( 1 ),
			'approved, as a filter sets it' => array( '1' ),
		);
	}

	public function test_register_hooks__adds_only_submit_event_for_comment_awaiting_moderation() {
		$this->comments->register_hooks( $this->create_event_collector_mock() );
		add_filter( 'pre_comment_approved', fn () => 0 );

		$comment_id = $this->post_comment( $this->factory()->post->create() );

		$this->assertSame(
			array( "comment_submit:comment:$comment_id" ),
			array_map( fn ( Event $event ) => $event->get_dedupe_key(), $this->added_events ),
			'A comment awaiting moderation should add `comment_submit` alone.'
		);
	}

	/**
	 * @dataProvider data_unwanted_statuses
	 *
	 * @param string $comment_approved Status that `pre_comment_approved` gives the comment.
	 */
	public function test_register_hooks__adds_no_event_for_spam_or_trash_comment( $comment_approved ) {
		$this->comments->register_hooks( $this->create_event_collector_mock() );
		add_filter( 'pre_comment_approved', fn () => $comment_approved );

		$this->post_comment( $this->factory()->post->create() );

		$this->assertSame( array(), $this->added_events, "A comment with the `$comment_approved` status should add no event." );
	}

	public function data_unwanted_statuses() {
		return array(
			'spam'  => array( 'spam' ),
			'trash' => array( 'trash' ),
		);
	}

	public function test_register_hooks__adds_no_event_for_comment_on_no_post() {
		$this->comments->register_hooks( $this->create_event_collector_mock() );
		// Fails if the provider calls `get_post( 0 )`, which returns this global post.
		$GLOBALS['post'] = $this->factory()->post->create_and_get();

		$this->post_comment( 0 );

		$this->assertSame( array(), $this->added_events, 'A comment with post ID 0 should add no event.' );
	}

	/**
	 * @dataProvider data_posts_without_public_page
	 *
	 * @param array $post_args Arguments of a post that has no public page.
	 */
	public function test_register_hooks__adds_no_event_for_comment_on_post_without_public_page( $post_args ) {
		$this->comments->register_hooks( $this->create_event_collector_mock() );

		$this->post_comment( $this->factory()->post->create( $post_args ) );

		$this->assertSame( array(), $this->added_events, 'A comment on a post that has no public page, such as a pingback, should add no event.' );
	}

	public function data_posts_without_public_page() {
		return array(
			'draft'        => array( array( 'post_status' => 'draft' ) ),
			'private post' => array( array( 'post_status' => 'private' ) ),
		);
	}

	public function test_register_hooks__adds_params_of_the_post_of_the_comment() {
		$this->comments->register_hooks( $this->create_event_collector_mock() );
		add_filter( 'pre_comment_approved', fn () => 1 );
		$page_id = $this->factory()->post->create(
			array(
				'post_type'  => 'page',
				'post_title' => "It's Q&A time",
			)
		);

		$this->post_comment( $page_id );

		$this->assertCount( 2, $this->added_events, 'An approved comment should add two events.' );
		$this->assertSame(
			array(
				'googlesitekit_post_type'      => 'page',
				'page_location'                => "http://example.org/?page_id=$page_id",
				'page_title'                   => 'It’s Q&A time',
				'googlesitekit_event_provider' => 'comments',
			),
			$this->added_events[1]->get_params(),
			'`comment_publish` should have the post type, address and plain-text title of the page, and the `comments` provider.'
		);
		$this->assertSame(
			$this->added_events[1]->get_params(),
			$this->added_events[0]->get_params(),
			'`comment_submit` should have the same params as `comment_publish`.'
		);
	}

	public function test_register_hooks__adds_no_event_and_no_warning_for_comment_on_post_that_does_not_exist() {
		$this->comments->register_hooks( $this->create_event_collector_mock() );
		$warnings = array();
		// PHPUnit turns a warning into an exception, which `run_safely()` would stop, so the test records warnings itself.
		// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_set_error_handler
		set_error_handler(
			function ( $level, $message ) use ( &$warnings ) {
				$warnings[] = $message;

				return true;
			},
			E_WARNING | E_NOTICE
		);

		try {
			$this->post_comment( 999999 );
		} finally {
			restore_error_handler();
		}

		$this->assertSame( array(), $this->added_events, 'A comment on a post that does not exist should add no event.' );
		$this->assertSame( array(), $warnings, 'A comment on a post that does not exist should raise no PHP warning or notice.' );
	}

	public function test_register_hooks__throws_no_error_when_adding_event_throws() {
		$collector = $this->createMock( Event_Collector::class );
		$collector->method( 'add' )->willThrowException( new Exception( 'Test error.' ) );
		$this->comments->register_hooks( $collector );
		$error = null;

		try {
			$this->post_comment( $this->factory()->post->create() );
		} catch ( Exception $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'An error while adding the event should not reach `wp_new_comment()`.' );
	}

	public function test_register_hooks__throws_no_error_for_comment_post_with_too_few_arguments() {
		$this->comments->register_hooks( $this->create_event_collector_mock() );
		$error = null;

		try {
			do_action( 'comment_post', 1, 1 );
		} catch ( Throwable $thrown ) {
			$error = $thrown;
		}

		$this->assertNull( $error, 'A `comment_post` call with two arguments should not throw an error.' );
	}

	public function test_get_debug_data__returns_event_names() {
		$this->assertSame( 'comment_submit, comment_publish', $this->comments->get_debug_data(), 'The debug data should list `comment_submit` and `comment_publish`.' );
	}

	/**
	 * Posts a visitor's comment through `wp_new_comment()`, which fires `comment_post`.
	 *
	 * @since n.e.x.t
	 *
	 * @param int $post_id ID of the post of the comment.
	 * @return int|false|\WP_Error ID of the comment, or what `wp_new_comment()` returns for a comment it does not save.
	 */
	private function post_comment( $post_id ) {
		return wp_new_comment(
			array(
				'comment_post_ID'      => $post_id,
				'comment_author'       => 'Visitor',
				'comment_author_email' => 'visitor@example.org',
				'comment_author_url'   => '',
				'comment_content'      => 'Thanks for the tips.',
				// Core's comment form always sends a comment type, and WordPress before
				// 5.5 reads it without checking that it is set.
				'comment_type'         => 'comment',
			)
		);
	}
}
