<?php
/**
 * Class Google\Site_Kit\Core\Modules\Tags\Module_Web_Tag
 *
 * @package   Google\Site_Kit\Core\Modules\Tags
 * @copyright 2021 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 *
 * phpcs:disable PHPCS.Commenting.RequireDocTagDescription -- Pre-existing violations; tracked for follow-up cleanup.
 */

namespace Google\Site_Kit\Core\Modules\Tags;

use Google\Site_Kit\Core\Tags\Blockable_Tag_Interface;

/**
 * Base class for Web tag.
 *
 * @since 1.24.0
 * @access private
 * @ignore
 */
abstract class Module_Web_Tag extends Module_Tag implements Blockable_Tag_Interface {

	/**
	 * Checks whether or not the tag should be blocked from rendering.
	 *
	 * @since 1.24.0
	 *
	 * @return bool TRUE if the tag should be blocked, otherwise FALSE.
	 */
	public function is_tag_blocked() {
		/**
		 * Filters whether or not the tag should be blocked from rendering.
		 *
		 * @since 1.24.0
		 *
		 * @param bool $blocked Whether or not the tag output is suppressed. Default: false.
		 */
		return (bool) apply_filters( "googlesitekit_{$this->module_slug}_tag_blocked", false );
	}

	/**
	 * Gets the HTML attributes for a script tag that may potentially require user consent before loading.
	 *
	 * @since 1.24.0
	 *
	 * @return string HTML attributes to add if the tag requires consent to load, or an empty string.
	 */
	public function get_tag_blocked_on_consent_attribute() {
		if ( $this->is_tag_blocked_on_consent() ) {
			return ' type="text/plain" data-block-on-consent';
		}

		return '';
	}

	/**
	 * Gets the array of HTML attributes for a script tag that may potentially require user consent before loading.
	 *
	 * @since 1.41.0
	 *
	 * @return array containing HTML attributes to add if the tag requires consent to load, or an empty array.
	 */
	public function get_tag_blocked_on_consent_attribute_array() {
		if ( $this->is_tag_blocked_on_consent() ) {
			return array(
				'type'                  => 'text/plain',
				'data-block-on-consent' => true,
			);
		}

		return array();
	}

	/**
	 * Check if the tag is set to be manually blocked for consent.
	 *
	 * @since 1.122.0
	 *
	 * @return bool
	 */
	protected function is_tag_blocked_on_consent() {
		$deprecated_args = (array) $this->get_tag_blocked_on_consent_deprecated_args();

		/**
		 * Filters whether the tag requires user consent before loading.
		 *
		 * @since 1.24.0
		 *
		 * @param bool $blocked Whether or not the tag requires user consent to load. Default: false.
		 */
		if ( $deprecated_args ) {
			return (bool) apply_filters_deprecated(
				"googlesitekit_{$this->module_slug}_tag_block_on_consent",
				array( false ),
				...$deprecated_args
			);
		}

		return (bool) apply_filters( "googlesitekit_{$this->module_slug}_tag_block_on_consent", false );
	}

	/**
	 * Get contextual arguments for apply_filters_deprecated if block_on_consent is deprecated.
	 *
	 * @since 1.122.0
	 *
	 * @return array
	 */
	protected function get_tag_blocked_on_consent_deprecated_args() {
		return array();
	}

	/**
	 * Fires the "googlesitekit_{module_slug}_init_tag" action to let 3rd party plugins to perform required setup.
	 *
	 * @since 1.24.0
	 */
	protected function do_init_tag_action() {
		/**
		 * Fires when the tag has been initialized which means that the tag will be rendered in the current request.
		 *
		 * @since 1.24.0
		 *
		 * @param string $tag_id Tag ID.
		 */
		do_action( "googlesitekit_{$this->module_slug}_init_tag", $this->tag_id );
	}

	/**
	 * Adds HTML attributes to the opening tag of each script element with a source in the given HTML.
	 *
	 * The text of an inline script, such as a post's product ID, never gets them.
	 *
	 * @since 1.122.0
	 * @since 1.158.0 Remove src from signature & replacement.
	 * @since n.e.x.t Moved from `Analytics_4\Web_Tag::add_legacy_block_on_consent_attributes()`, and skips the text of each inline script.
	 *
	 * @param string $tag        The HTML of the script tags.
	 * @param string $attributes The attributes to add, each after a space.
	 * @return string The HTML with the attributes on each script tag with a source.
	 */
	protected function add_attributes_to_script_with_src( $tag, $attributes ) {
		// Each part has one script element at most, so its first `<script` is that element's opening tag.
		$parts = preg_split( '/(?<=<\/script>)/i', $tag );

		foreach ( $parts as $index => $part ) {
			$start = stripos( $part, '<script' );

			if ( false === $start ) {
				continue;
			}

			$parts[ $index ] = substr( $part, 0, $start ) . preg_replace(
				'/^(<script)\b([^>]*?\ssrc\s*=)/i',
				'$1' . $attributes . '$2',
				substr( $part, $start )
			);
		}

		return implode( '', $parts );
	}
}
