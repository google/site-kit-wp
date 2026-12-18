<?php
/**
 * Class Google\Site_Kit\Tests\Core\Conversion_Tracking\Conversion_Event_Providers\Content_Events_With_Failing_Intl
 *
 * @package   Google\Site_Kit\Tests\Core\Conversion_Tracking\Conversion_Event_Providers
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Core\Conversion_Tracking\Conversion_Event_Providers;

use Google\Site_Kit\Context;
use Google\Site_Kit\Core\Conversion_Tracking\Conversion_Event_Providers\Content_Events;
use IntlException;

/**
 * Content events provider whose International Components for Unicode (ICU)
 * can't create a word splitter.
 *
 * The ICU on a test server works. This subclass stands in for a server where
 * PHP has the `intl` extension but ICU fails to create a word splitter, so the
 * tests cover the path that server takes.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Content_Events_With_Failing_Intl extends Content_Events {

	/**
	 * Whether creating the word splitter throws `IntlException` instead of
	 * returning `null`.
	 *
	 * @since n.e.x.t
	 * @var bool
	 */
	private $throws;

	/**
	 * Constructor.
	 *
	 * @since n.e.x.t
	 *
	 * @param Context $context Plugin context.
	 * @param bool    $throws  Optional. Whether creating the word splitter throws
	 *                         `IntlException` instead of returning `null`.
	 *                         Default false.
	 */
	public function __construct( Context $context, $throws = false ) {
		parent::__construct( $context );

		$this->throws = $throws;
	}

	/**
	 * Fails to create a word splitter, as ICU does on the affected servers.
	 *
	 * @since n.e.x.t
	 *
	 * @return null Always `null`, unless the constructor asked for an exception.
	 * @throws IntlException When the constructor asked for an exception.
	 */
	protected function create_word_splitter() {
		if ( $this->throws ) {
			throw new IntlException( 'ICU could not create a word splitter.' );
		}

		return null;
	}
}
