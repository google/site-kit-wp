<?php
/**
 * Class Google\Site_Kit\Tests\Modules\Analytics_4\Site_Goals\Metric_LabelsTest
 *
 * @package   Google\Site_Kit\Tests\Modules\Analytics_4\Site_Goals
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Tests\Modules\Analytics_4\Site_Goals;

use Google\Site_Kit\Modules\Analytics_4\Site_Goals\Metric_Labels;
use Google\Site_Kit\Tests\TestCase;

/**
 * @group Analytics_4
 */
class Metric_LabelsTest extends TestCase {

	/**
	 * @dataProvider data_labels
	 *
	 * @param string $goal_type  The goal type of the widget.
	 * @param string $event_name The event name of the insight's entry.
	 * @param string $rate       The title of the widget's rate tile, in English.
	 * @param string $total      The title of the widget's total tile, in English.
	 */
	public function test_get__returns_the_translated_labels_of_the_tiles( $goal_type, $event_name, $rate, $total ) {
		add_filter(
			'gettext',
			fn( $translation, $text, $domain ) => 'google-site-kit' === $domain ? "Translated: $text" : $translation,
			10,
			3
		);

		$this->assertSame(
			array(
				'rate'  => "Translated: $rate",
				'total' => "Translated: $total",
			),
			Metric_Labels::get( $goal_type, $event_name ),
			"The `get()` method should return the translated titles of the `$goal_type` tiles for the event `$event_name`."
		);
	}

	public function data_labels() {
		return array(
			'lead'                        => array( 'lead', 'generate_lead', 'Form completion rate', 'Total form completions' ),
			'ecommerce, with purchase'    => array( 'ecommerce', 'purchase', 'Sales rate', 'Total sales' ),
			'ecommerce, with add_to_cart' => array( 'ecommerce', 'add_to_cart', 'Add to cart rate', 'Products added to cart' ),
		);
	}
}
