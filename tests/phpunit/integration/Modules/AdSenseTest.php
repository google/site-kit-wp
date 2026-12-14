<?php
/**
 * AdSenseTest
 *
 * @package   Google\Site_Kit\Tests\Modules
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 *
 * phpcs:disable PHPCS.Commenting.RequireDocTagDescription -- Pre-existing violations; tracked for follow-up cleanup.
 */

namespace Google\Site_Kit\Tests\Modules;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Modules\Module;
use Google\Site_Kit\Core\Modules\Module_With_Owner;
use Google\Site_Kit\Core\Modules\Module_With_Scopes;
use Google\Site_Kit\Core\Modules\Module_With_Settings;
use Google\Site_Kit\Core\Modules\Module_With_Service_Entity;
use Google\Site_Kit\Core\Storage\Options;
use Google\Site_Kit\Core\Storage\User_Options;
use Google\Site_Kit\Core\Authentication\Authentication;
use Google\Site_Kit\Core\Modules\Modules;
use Google\Site_Kit\Core\REST_API\REST_Routes;
use Google\Site_Kit\Modules\AdSense;
use Google\Site_Kit\Modules\AdSense\Ad_Blocking_Recovery_Tag;
use Google\Site_Kit\Modules\AdSense\Settings;
use Google\Site_Kit\Modules\Analytics_4;
use Google\Site_Kit\Modules\Analytics_4\Synchronize_AdSenseLinked;
use Google\Site_Kit\Tests\Core\Modules\Module_With_Owner_ContractTests;
use Google\Site_Kit\Tests\Core\Modules\Module_With_Scopes_ContractTests;
use Google\Site_Kit\Tests\Core\Modules\Module_With_Service_Entity_ContractTests;
use Google\Site_Kit\Tests\Core\Modules\Module_With_Settings_ContractTests;
use Google\Site_Kit\Tests\TestCase;
use Google\Site_Kit\Tests\FakeHttp;
use Google\Site_Kit\Tests\ModulesHelperTrait;
use Google\Site_Kit_Dependencies\Google\Service\Adsense\AdBlockingRecoveryTag;
use Google\Site_Kit_Dependencies\Google\Service\Adsense\Alert;
use Google\Site_Kit_Dependencies\Google\Service\Adsense\ListAlertsResponse;
use Google\Site_Kit_Dependencies\GuzzleHttp\Promise\FulfilledPromise;
use Google\Site_Kit_Dependencies\GuzzleHttp\Psr7\Response;
use WP_REST_Request;

/**
 * @group Modules
 * @group AdSense
 */
class AdSenseTest extends TestCase {
	use Module_With_Scopes_ContractTests;
	use Module_With_Settings_ContractTests;
	use Module_With_Owner_ContractTests;
	use Module_With_Service_Entity_ContractTests;
	use ModulesHelperTrait;

	public function test_register() {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		remove_all_filters( 'googlesitekit_auth_scopes' );
		remove_all_filters( 'googlesitekit_feature_metrics' );

		$this->assertEmpty( apply_filters( 'googlesitekit_auth_scopes', array() ), 'Auth scopes should be empty before AdSense module registration.' );
		$this->assertFalse( has_filter( 'googlesitekit_feature_metrics' ), 'There should be no filter for features metrics initially.' );

		$adsense->register();

		$this->assertNotEmpty( apply_filters( 'googlesitekit_auth_scopes', array() ), 'Auth scopes should not be empty after AdSense module registration.' );
		$this->assertTrue( has_filter( 'googlesitekit_feature_metrics' ), 'The filter for features metrics should be registered.' );
	}

	public function test_register_template_redirect_amp() {
		$context = $this->get_amp_primary_context();
		$adsense = new AdSense( $context );

		remove_all_actions( 'template_redirect' );
		$adsense->register();

		remove_all_actions( 'wp_body_open' );
		remove_all_filters( 'the_content' );
		remove_all_filters( 'amp_post_template_data' );

		do_action( 'template_redirect' );
		$this->assertFalse( has_action( 'wp_body_open' ), 'WP body open action should not be hooked when module is not connected.' );
		$this->assertFalse( has_filter( 'the_content' ), 'The content filter should not be hooked when module is not connected.' );
		$this->assertFalse( has_filter( 'amp_post_template_data' ), 'AMP post template data filter should not be hooked when module is not connected.' );

		$adsense->get_settings()->merge(
			array(
				'clientID'   => 'ca-pub-12345678',
				'useSnippet' => true,
			)
		);

		do_action( 'template_redirect' );
		$this->assertTrue( has_action( 'wp_body_open' ), 'WP body open action should be hooked when module is connected.' );
		$this->assertTrue( has_filter( 'the_content' ), 'The content filter should be hooked when module is connected.' );
		$this->assertTrue( has_filter( 'amp_post_template_data' ), 'AMP post template data filter should be hooked when module is connected.' );

		// Tag not hooked when blocked.
		remove_all_actions( 'wp_body_open' );
		remove_all_filters( 'the_content' );
		remove_all_filters( 'amp_post_template_data' );
		add_filter( 'googlesitekit_adsense_tag_amp_blocked', '__return_true' );

		do_action( 'template_redirect' );
		$this->assertFalse( has_action( 'wp_body_open' ), 'WP body open action should not be hooked when tag is blocked.' );
		$this->assertFalse( has_filter( 'the_content' ), 'The content filter should not be hooked when tag is blocked.' );
		$this->assertFalse( has_filter( 'amp_post_template_data' ), 'AMP post template data filter should not be hooked when tag is blocked.' );

		// Tag hooked when AMP specifically not blocked.
		add_filter( 'googlesitekit_adsense_tag_amp_blocked', '__return_false' );

		do_action( 'template_redirect' );
		$this->assertTrue( has_action( 'wp_body_open' ), 'WP body open action should be hooked when AMP is not blocked.' );
		$this->assertTrue( has_filter( 'the_content' ), 'The content filter should be hooked when AMP is not blocked.' );
		$this->assertTrue( has_filter( 'amp_post_template_data' ), 'AMP post template data filter should be hooked when AMP is not blocked.' );
	}

	public function test_register_template_redirect_non_amp() {
		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$adsense = new AdSense( $context );

		remove_all_actions( 'template_redirect' );
		$adsense->register();

		remove_all_actions( 'wp_head' );

		do_action( 'template_redirect' );
		$this->assertFalse( has_action( 'wp_head' ), 'wp_head should not be hooked when module is not connected.' );

		$adsense->get_settings()->merge(
			array(
				'clientID'   => 'ca-pub-12345678',
				'useSnippet' => true,
			)
		);

		do_action( 'template_redirect' );
		$this->assertTrue( has_action( 'wp_head' ), 'wp_head should be hooked when module is connected.' );

		// Tag not hooked when blocked.
		remove_all_actions( 'wp_head' );
		add_filter( 'googlesitekit_adsense_tag_blocked', '__return_true' );

		do_action( 'template_redirect' );
		$this->assertFalse( has_action( 'wp_head' ), 'WP head action should not be hooked when tag is blocked.' );

		// Tag hooked when only AMP blocked.
		remove_all_actions( 'wp_head' );
		add_filter( 'googlesitekit_adsense_tag_blocked', '__return_false' );
		add_filter( 'googlesitekit_adsense_tag_amp_blocked', '__return_true' );

		do_action( 'template_redirect' );
		$this->assertTrue( has_action( 'wp_head' ), 'WP head action should be hooked when only AMP is blocked.' );
	}

	public function test_register__reset_analytics_adsense_link_settings() {
		$context   = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$adsense   = new AdSense( $context );
		$analytics = new Analytics_4( $context );

		$analytics->register();

		$analytics->get_settings()->merge(
			array(
				'adSenseLinked'             => true,
				'adSenseLinkedLastSyncedAt' => 1705938374500,
			)
		);

		$adsense->get_settings()->merge(
			array(
				'accountID' => 'pub-1234567890',
			)
		);

		$adsense->register();

		$adsense->get_settings()->merge(
			array(
				'accountID' => 'pub-0987654321',
			)
		);

		$analytics_settings = $analytics->get_settings()->get();

		$this->assertFalse( $analytics_settings['adSenseLinked'], 'AdSense linked setting should be reset when AdSense account ID changes.' );
		$this->assertEquals( $analytics_settings['adSenseLinkedLastSyncedAt'], 0, 'AdSense linked last synced timestamp should be reset when AdSense account ID changes.' );
	}

	public function test_register__if_analytics_is_active_sync_adsense_link_settings() {
		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$adsense = new AdSense( $context );

		remove_all_actions( Synchronize_AdSenseLinked::CRON_SYNCHRONIZE_ADSENSE_LINKED );

		$this->force_connect_modules( Analytics_4::MODULE_SLUG );

		$adsense->register();

		// Set the needed option values so checks can pass.
		$adsense->get_settings()->merge(
			array(
				'accountID'            => 'pub-0987654321',
				'accountSetupComplete' => true,
				'siteSetupComplete'    => true,
			)
		);

		$this->assertEquals(
			did_action( Synchronize_AdSenseLinked::CRON_SYNCHRONIZE_ADSENSE_LINKED ),
			1,
			'AdSense linked synchronization cron action should be triggered once.'
		);
	}

	/**
	 * @dataProvider block_on_consent_provider
	 * @param bool $enabled
	 */
	public function test_block_on_consent_non_amp( $enabled ) {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$adsense->get_settings()->merge(
			array(
				'clientID'   => 'ca-pub-12345678',
				'useSnippet' => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'wp_head' );
		$adsense->register();

		do_action( 'template_redirect' );

		if ( $enabled ) {
			add_filter( 'googlesitekit_adsense_tag_block_on_consent', '__return_true' );
		}

		$output = $this->capture_action( 'wp_head' );

		$this->assertStringContainsString( 'Google AdSense snippet added by Site Kit', $output, 'Output should contain the Google AdSense snippet.' );

		$this->assertMatchesRegularExpression( '/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-12345678(&amp;|&#038;)host=ca-host-pub-2644536267352236/', $output, 'Output should contain the correct AdSense script URL with client ID.' );

		if ( $enabled ) {
			$this->assertMatchesRegularExpression( '/\sdata-block-on-consent\b/', $output, 'Non-AMP output should include data-block-on-consent when enabled.' );
		} else {
			$this->assertDoesNotMatchRegularExpression( '/\sdata-block-on-consent\b/', $output, 'Non-AMP output should not include data-block-on-consent when disabled.' );
		}
	}

	public function test_adsense_platform_tags() {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'wp_head' );

		$adsense->register();

		do_action( 'template_redirect' );

		$output = $this->capture_action( 'wp_head' );

		$this->assertStringContainsString( 'google-adsense-platform-account', $output, 'Output should contain AdSense platform account meta tag.' );
		$this->assertStringContainsString( 'ca-host-pub-2644536267352236', $output, 'Output should contain the correct AdSense host ID.' );

		$this->assertStringContainsString( 'google-adsense-platform-domain', $output, 'Output should contain AdSense platform domain meta tag.' );
		$this->assertStringContainsString( 'sitekit.withgoogle.com', $output, 'Output should contain the correct AdSense domain.' );
	}

	/**
	 * @dataProvider block_on_consent_provider
	 * @param bool $enabled
	 */
	public function test_block_on_consent_amp( $enabled ) {
		$adsense = new AdSense( $this->get_amp_primary_context() );
		$adsense->get_settings()->merge(
			array(
				'clientID'   => 'ca-pub-12345678',
				'useSnippet' => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'wp_body_open' );
		$adsense->register();

		do_action( 'template_redirect' );

		if ( $enabled ) {
			add_filter( 'googlesitekit_adsense_tag_amp_block_on_consent', '__return_true' );
		}

		$output = $this->capture_action( 'wp_body_open' );

		$this->assertStringContainsString( 'Google AdSense AMP snippet added by Site Kit', $output, 'AMP output should include AdSense snippet marker.' );

		$this->assertStringContainsString( 'data-ad-client="ca-pub-12345678"', $output, 'AMP output should include data-ad-client attribute.' );

		if ( $enabled ) {
			$this->assertMatchesRegularExpression( '/\sdata-block-on-consent\b/', $output, 'AMP output should include data-block-on-consent when enabled.' );
		} else {
			$this->assertDoesNotMatchRegularExpression( '/\sdata-block-on-consent\b/', $output, 'AMP output should not include data-block-on-consent when disabled.' );
		}
	}

	/**
	 * @dataProvider block_on_consent_provider
	 * @param bool $enabled
	 */
	public function test_block_on_consent_amp_content( $enabled ) {
		$adsense = new AdSense( $this->get_amp_primary_context() );
		$adsense->get_settings()->merge(
			array(
				'clientID'   => 'ca-pub-12345678',
				'useSnippet' => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'the_content' );
		$adsense->register();

		do_action( 'template_redirect' );

		if ( $enabled ) {
			add_filter( 'googlesitekit_adsense_tag_amp_block_on_consent', '__return_true' );
		}

		// We need to fake the global to allow the hook to add the tag.
		global $wp_query;
		$wp_query->in_the_loop = true;

		$output = apply_filters( 'the_content', 'test content' );

		$this->assertStringContainsString( 'Google AdSense AMP snippet added by Site Kit', $output, 'AMP content output should include AdSense snippet marker.' );

		$this->assertStringContainsString( 'data-ad-client="ca-pub-12345678"', $output, 'AMP content output should include data-ad-client attribute.' );

		if ( $enabled ) {
			$this->assertMatchesRegularExpression( '/\sdata-block-on-consent\b/', $output, 'AMP content output should include data-block-on-consent when enabled.' );
		} else {
			$this->assertDoesNotMatchRegularExpression( '/\sdata-block-on-consent\b/', $output, 'AMP content output should not include data-block-on-consent when disabled.' );
		}
	}

	public function block_on_consent_provider() {
		return array(
			'default (disabled)' => array(
				false,
			),
			'enabled'            => array(
				true,
			),
		);
	}

	/**
	 * @dataProvider data_amp_auto_ads_tag_in_the_loop
	 * @param Context $context
	 */
	public function test_amp_auto_ads_tag_in_the_loop( $context ) {
		$adsense = new AdSense( $context );
		$adsense->get_settings()->merge(
			array(
				'clientID'   => 'ca-pub-12345678',
				'useSnippet' => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'the_content' );
		$adsense->register();

		do_action( 'template_redirect' );

		// Confirm that the tag is not added if we're not in the loop.
		$output = apply_filters( 'the_content', 'test content' );
		$this->assertStringNotContainsString( 'data-ad-client="ca-pub-12345678"', $output, 'Content should not include data-ad-client when not in the loop.' );

		// We need to fake the global to allow the hook to add the tag.
		global $wp_query;
		$wp_query->in_the_loop = true;

		// Confirm that the tag is added when in the loop.
		$output = apply_filters( 'the_content', 'test content' );
		$this->assertStringContainsString( 'data-ad-client="ca-pub-12345678"', $output, 'Content should include data-ad-client when in the loop.' );
	}

	public function test_render__tag_id_attribute() {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$adsense->get_settings()->merge(
			array(
				'clientID'   => 'ca-pub-12345678',
				'useSnippet' => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'wp_head' );
		$adsense->register();

		do_action( 'template_redirect' );

		// Fails if this filter's `googlesitekit_tag` key replaces the tag ID attribute.
		add_filter(
			'googlesitekit_auto_ads_opt',
			function () {
				return array( 'googlesitekit_tag' => 'ca-pub-99999999' );
			}
		);

		$output = $this->capture_action( 'wp_head' );

		$this->assertMatchesRegularExpression( '/<script [^>]*data-googlesitekit-tag="ca-pub-12345678"/', $output, 'The AdSense script should have the client ID in its tag ID attribute.' );
		$this->assertStringNotContainsString( 'ca-pub-99999999', $output, 'A filter should not replace the client ID in the tag ID attribute.' );
		$this->assertStringContainsString( '<!-- Google AdSense snippet added by Site Kit -->', $output, 'The AdSense script should keep its opening comment.' );
		$this->assertStringContainsString( '<!-- End Google AdSense snippet added by Site Kit -->', $output, 'The AdSense script should keep its closing comment.' );
	}

	public function test_render_amp__tag_id_attribute() {
		$adsense = new AdSense( $this->get_amp_primary_context() );
		$adsense->get_settings()->merge(
			array(
				'clientID'   => 'ca-pub-12345678',
				'useSnippet' => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'wp_body_open' );
		$adsense->register();

		do_action( 'template_redirect' );

		// Fails if the tag ID attribute goes through the attributes this filter replaces, or comes after the filter's own `googlesitekit-tag` key.
		add_filter(
			'googlesitekit_amp_auto_ads_attributes',
			function () {
				return array(
					'ad-client'         => 'ca-pub-12345678',
					'googlesitekit-tag' => 'ca-pub-99999999',
				);
			}
		);

		$output = $this->capture_action( 'wp_body_open' );

		preg_match( '/<amp-auto-ads [^>]*?data-googlesitekit-tag="([^"]*)"/', $output, $tag_id_attribute );

		$this->assertSame( 'ca-pub-12345678', $tag_id_attribute[1] ?? '', 'The first tag ID attribute of the amp-auto-ads element should have the client ID.' );
		$this->assertStringContainsString( '<!-- Google AdSense AMP snippet added by Site Kit -->', $output, 'The AMP snippet should keep its opening comment.' );
		$this->assertStringContainsString( '<!-- End Google AdSense AMP snippet added by Site Kit -->', $output, 'The AMP snippet should keep its closing comment.' );
	}

	public function test_amp_content__tag_id_attribute() {
		$adsense = new AdSense( $this->get_amp_primary_context() );
		$adsense->get_settings()->merge(
			array(
				'clientID'   => 'ca-pub-12345678',
				'useSnippet' => true,
			)
		);

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'the_content' );
		$adsense->register();

		do_action( 'template_redirect' );

		// We need to fake the global to allow the hook to add the tag.
		global $wp_query;
		$wp_query->in_the_loop = true;

		$output = apply_filters( 'the_content', 'test content' );

		$this->assertMatchesRegularExpression( '/<amp-auto-ads [^>]*data-googlesitekit-tag="ca-pub-12345678"/', $output, 'The amp-auto-ads element in the content should have the client ID in its tag ID attribute.' );
		$this->assertStringContainsString( '<!-- Google AdSense AMP snippet added by Site Kit -->', $output, 'The AMP snippet in the content should keep its opening comment.' );
		$this->assertStringContainsString( '<!-- End Google AdSense AMP snippet added by Site Kit -->', $output, 'The AMP snippet in the content should keep its closing comment.' );
	}

	public function test_story_auto_ads__tag_id_attribute() {
		register_post_type( 'web-story', array( 'public' => true ) );
		$story_id = $this->factory()->post->create( array( 'post_type' => 'web-story' ) );
		$this->go_to( get_permalink( $story_id ) );

		$adsense = new AdSense( $this->get_amp_primary_context() );
		$adsense->get_settings()->merge(
			array(
				'clientID'         => 'ca-pub-12345678',
				'useSnippet'       => true,
				'webStoriesAdUnit' => '1234567890',
			)
		);

		remove_all_actions( 'template_redirect' );
		remove_all_actions( 'web_stories_print_analytics' );
		$adsense->register();

		do_action( 'template_redirect' );

		$output = $this->capture_action( 'web_stories_print_analytics' );

		$this->assertMatchesRegularExpression( '/<amp-story-auto-ads data-googlesitekit-tag="ca-pub-12345678">/', $output, 'The amp-story-auto-ads element should have the client ID in its tag ID attribute.' );
		$this->assertStringContainsString( '<!-- Google AdSense AMP snippet added by Site Kit -->', $output, 'The story snippet should keep its opening comment.' );
		$this->assertStringContainsString( '<!-- End Google AdSense AMP snippet added by Site Kit -->', $output, 'The story snippet should keep its closing comment.' );

		preg_match( '/<script type="application\/json">(.*?)<\/script>/', $output, $config_json );
		$this->assertArrayHasKey( 1, $config_json, 'The amp-story-auto-ads element should have its JSON configuration.' );
		$this->assertArrayNotHasKey( 'data-googlesitekit-tag', json_decode( $config_json[1], true )['ad-attributes'], 'The ad attributes of the JSON configuration should have no tag ID attribute.' );
	}

	public function data_amp_auto_ads_tag_in_the_loop() {
		return array(
			'primary'   => array(
				$this->get_amp_primary_context(),
			),
			'secondary' => array(
				$this->get_amp_secondary_context(),
			),
		);
	}

	public function test_get_module_scope() {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertContains(
			'https://www.googleapis.com/auth/adsense.readonly',
			$adsense->get_scopes(),
			'Scopes should include AdSense readonly scope.'
		);
	}

	public function test_set_data__sync_ad_blocking_recovery_tags() {
		$user = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user->ID );
		do_action( 'wp_login', $user->user_login, $user );

		$context        = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$options        = new Options( $context );
		$user_options   = new User_Options( $context, $user->ID );
		$authentication = new Authentication( $context, $options, $user_options );
		$adsense        = new AdSense( $context, $options, $user_options, $authentication );

		$authentication->get_oauth_client()->set_granted_scopes(
			$adsense->get_scopes()
		);

		$adsense->get_settings()->merge( array( 'accountID' => 'pub-1234567890' ) );

		FakeHttp::fake_google_http_handler(
			$adsense->get_client(),
			function () {
				$response = new AdBlockingRecoveryTag();
				$response->setTag( 'test-recovery-tag' );
				$response->setErrorProtectionCode( 'test-error-protection-code' );

				return new FulfilledPromise( new Response( 200, array(), json_encode( $response ) ) );
			}
		);

		// Assert that the tags are not available in database before fetching.
		$this->assertOptionNotExists( Ad_Blocking_Recovery_Tag::OPTION, 'Recovery tag option should not exist before sync.' );

		$response = $adsense->set_data( 'sync-ad-blocking-recovery-tags', array() );

		// Assert API response.
		$this->assertNotWPError( $response, 'Sync tags response should not be a WP_Error.' );
		$this->assertEqualSetsWithIndex( array( 'success' => true ), $response->get_data(), 'Sync tags response data should indicate success.' );

		// Assert that the tags are available in database after fetching.
		$this->assertOptionExists( Ad_Blocking_Recovery_Tag::OPTION, 'Recovery tag option should exist after sync.' );
	}

	public function test_get_data__notifications() {
		$user = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user->ID );
		do_action( 'wp_login', $user->user_login, $user );

		$context        = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$options        = new Options( $context );
		$user_options   = new User_Options( $context, $user->ID );
		$authentication = new Authentication( $context, $options, $user_options );
		$adsense        = new AdSense( $context, $options, $user_options, $authentication );

		$authentication->get_oauth_client()->set_granted_scopes(
			$adsense->get_scopes()
		);

		FakeHttp::fake_google_http_handler(
			$adsense->get_client(),
			function () {
				$mock_alert_severe = new Alert();
				$mock_alert_severe->setSeverity( 'SEVERE' );

				$mock_alert_warning = new Alert();
				$mock_alert_warning->setSeverity( 'WARNING' );

				$response = new ListAlertsResponse();
				$response->setAlerts( array( $mock_alert_severe, $mock_alert_warning ) );

				return new FulfilledPromise( new Response( 200, array(), json_encode( $response ) ) );
			}
		);

		// Should return empty array when account ID is not available in settings.
		$response = $adsense->get_data( 'notifications' );
		$this->assertCount( 0, $response, 'Notifications should be empty without account ID.' );

		// Should return an array of `adsense-notification` with `SEVERE` severity when account ID is available.
		$adsense->get_settings()->merge( array( 'accountID' => 'pub-1234567890' ) );

		$response = $adsense->get_data( 'notifications' );
		$this->assertNotWPError( $response, 'Notifications response should not be a WP_Error.' );
		$this->assertCount( 1, $response, 'Notifications should include one severe alert when account ID is set.' );
	}

	public function test_get_data__alerts() {
		$user = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user->ID );
		do_action( 'wp_login', $user->user_login, $user );

		$context        = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$options        = new Options( $context );
		$user_options   = new User_Options( $context, $user->ID );
		$authentication = new Authentication( $context, $options, $user_options );
		$adsense        = new AdSense( $context, $options, $user_options, $authentication );

		$authentication->get_oauth_client()->set_granted_scopes(
			$adsense->get_scopes()
		);

		FakeHttp::fake_google_http_handler(
			$adsense->get_client(),
			function () {
				$mock_alert_severe = new Alert();
				$mock_alert_severe->setSeverity( 'SEVERE' );

				$mock_alert_warning = new Alert();
				$mock_alert_warning->setSeverity( 'WARNING' );

				$response = new ListAlertsResponse();
				$response->setAlerts( array( $mock_alert_severe, $mock_alert_warning ) );

				return new FulfilledPromise( new Response( 200, array(), json_encode( $response ) ) );
			}
		);

		// Should return WP Error when account ID is not provided.
		$response = $adsense->get_data( 'alerts' );
		$this->assertWPError( $response, 'Alerts request without account ID should return WP_Error.' );

		// Should return an array of alerts when account ID is provided.
		$response = $adsense->get_data( 'alerts', array( 'accountID' => 'pub-1234567890' ) );
		$this->assertNotWPError( $response, 'Alerts response should not be a WP_Error when account ID is provided.' );
		$this->assertCount( 2, $response, 'Alerts response should contain two alerts.' );
		$this->assertInstanceOf( 'Google\Site_Kit_Dependencies\Google\Service\Adsense\Alert', $response[0], 'First alert should be an instance of Alert.' );
		$this->assertInstanceOf( 'Google\Site_Kit_Dependencies\Google\Service\Adsense\Alert', $response[1], 'Second alert should be an instance of Alert.' );
	}

	public function test_is_connected() {
		$adsense  = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$options  = new Options( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		$settings = $options->get( Settings::OPTION );

		$this->assertFalse( $settings['accountSetupComplete'], 'Account setup should be incomplete by default.' );
		$this->assertFalse( $settings['siteSetupComplete'], 'Site setup should be incomplete by default.' );
		$this->assertFalse( $adsense->is_connected(), 'Module should not be connected with incomplete setup.' );

		$options->set(
			Settings::OPTION,
			array(
				'accountSetupComplete' => true,
				'siteSetupComplete'    => true,
			)
		);
		$this->assertTrue( $adsense->is_connected(), 'Module should be connected when account and site setup are complete.' );
	}

	public function test_on_deactivation() {
		$context = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$adsense = new AdSense( $context );
		$options = new Options( $context );

		$options->set( Settings::OPTION, 'test-value-settings' );
		$options->set( Ad_Blocking_Recovery_Tag::OPTION, 'test-value-ad-blocking-recovery-tag' );
		$this->assertOptionExists( Settings::OPTION, 'Settings option should exist before deactivation.' );
		$this->assertOptionExists( Ad_Blocking_Recovery_Tag::OPTION, 'Recovery tag option should exist before deactivation.' );

		$adsense->on_deactivation();

		$this->assertOptionNotExists( Settings::OPTION, 'Settings option should be deleted on deactivation.' );
		$this->assertOptionNotExists( Ad_Blocking_Recovery_Tag::OPTION, 'Recovery tag option should be deleted on deactivation.' );

		$analytics = new Analytics_4( $context );
		$analytics->register();
		$analytics->get_settings()->merge(
			array(
				'adSenseLinked'             => true,
				'adSenseLinkedLastSyncedAt' => 1705938374500,
			)
		);

		$adsense->on_deactivation();

		$analytics_settings = $analytics->get_settings()->get();

		$this->assertFalse( $analytics_settings['adSenseLinked'], 'AdSense linked flag should be reset on deactivation.' );
		$this->assertEquals( $analytics_settings['adSenseLinkedLastSyncedAt'], 0, 'AdSense linked last synced timestamp should be reset on deactivation.' );
	}

	public function test_get_datapoints() {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertEqualSets(
			array(
				'notifications',
				'accounts',
				'alerts',
				'clients',
				'report',
				'adunits',
				'sites',
				'sync-ad-blocking-recovery-tags',
			),
			$adsense->get_datapoints(),
			'Datapoints list should match expected AdSense datapoints.'
		);
	}

	/**
	 * @return Module_With_Scopes
	 */
	protected function get_module_with_scopes() {
		return new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
	}

	/**
	 * @return Module|Module_With_Settings
	 */
	protected function get_module_with_settings() {
		return new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
	}

	/**
	 * @return Module_With_Owner
	 */
	protected function get_module_with_owner() {
		return new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
	}

	/**
	 * @return Module_With_Service_Entity
	 */
	protected function get_module_with_service_entity() {
		return new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
	}

	protected function set_up_check_service_entity_access( Module $module ) {
		$module->get_settings()->merge(
			array(
				'accountID' => 'pub-12345678',
			)
		);
	}

	public function test_get_sites_no_account_id_from_rest_api() {
		$user = $this->factory()->user->create_and_get( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user->ID );
		do_action( 'wp_login', $user->user_login, $user );

		$context        = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$options        = new Options( $context );
		$user_options   = new User_Options( $context, $user->ID );
		$authentication = new Authentication( $context, $options, $user_options );
		$adsense        = new AdSense( $context, $options, $user_options, $authentication );
		$adsense->register();

		$authentication->get_oauth_client()->set_granted_scopes(
			$adsense->get_scopes()
		);
		update_option( Modules::OPTION_ACTIVE_MODULES, array( 'adsense' ) );

		$request  = new WP_REST_Request( 'GET', '/' . REST_Routes::REST_ROOT . '/modules/adsense/data/sites' );
		$response = rest_get_server()->dispatch( $request );

		// Confirm the request returns 400 status code.
		$this->assertEquals( 400, $response->get_status(), 'Sites endpoint should return 400 without account ID.' );
	}

	public function test_get_debug_fields() {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertEqualSets(
			array(
				'adsense_account_id',
				'adsense_client_id',
				'adsense_account_status',
				'adsense_site_status',
				'adsense_use_snippet',
				'adsense_web_stories_adunit_id',
				'adsense_setup_completed_timestamp',
				'adsense_abr_use_snippet',
				'adsense_abr_use_error_protection_snippet',
				'adsense_abr_setup_status',
			),
			array_keys( $adsense->get_debug_fields() ),
			'Debug fields keys should match expected list.'
		);
	}

	public function test_get_feature_metrics__adsense_not_connected() {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );

		$this->assertEquals(
			array(
				'adsense_abr_status' => '',
			),
			$adsense->get_feature_metrics(),
			'Feature metrics should return adsense_abr_status as empty when AdSense is not connected.'
		);
	}

	public function test_get_feature_metrics__adsense_not_connected_with_abr_setting() {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		update_option(
			'googlesitekit_adsense_settings',
			array(
				'adBlockingRecoverySetupStatus' => Settings::AD_BLOCKING_RECOVERY_SETUP_STATUS_SETUP_CONFIRMED,
			)
		);

		$this->assertEquals(
			array(
				'adsense_abr_status' => '',
			),
			$adsense->get_feature_metrics(),
			'Feature metrics should return adsense_abr_status as empty when AdSense is not connected, even if a status is set.'
		);
	}

	public function test_get_feature_metrics__adsense_connected_with_abr_setting() {
		$adsense = new AdSense( new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE ) );
		update_option(
			'googlesitekit_adsense_settings',
			array(
				'accountSetupComplete'          => true,
				'siteSetupComplete'             => true,
				'adBlockingRecoverySetupStatus' => Settings::AD_BLOCKING_RECOVERY_SETUP_STATUS_SETUP_CONFIRMED,
			)
		);

		$this->assertEquals(
			array(
				'adsense_abr_status' => Settings::AD_BLOCKING_RECOVERY_SETUP_STATUS_SETUP_CONFIRMED,
			),
			$adsense->get_feature_metrics(),
			'Feature metrics should return adsense_abr_status as empty when AdSense is not connected, even if a status is set.'
		);
	}
}
