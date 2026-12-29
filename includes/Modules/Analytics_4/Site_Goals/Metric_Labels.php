<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Site_Goals\Metric_Labels
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Site_Goals
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Site_Goals;

use Google\Site_Kit\Core\Conversion_Tracking\Conversion_Events_Provider;

/**
 * Labels the two key action numbers of a Site Goals widget, as the widget's tiles do.
 *
 * The email report and the insight request both use the labels. The dashboard has its own
 * copies in JavaScript, in `LeadGenerationPerformanceWidget`, `OnlineStorePerformanceWidget`
 * and the PDF version of each. When a label changes here, change it there too.
 *
 * @since n.e.x.t
 * @access private
 * @ignore
 */
class Metric_Labels {

	/**
	 * Gets the labels of a widget's rate and total, in the current locale.
	 *
	 * The email report switches the locale for each recipient, so no label is cached.
	 *
	 * @since 1.187.0
	 * @since n.e.x.t Moved from `Site_Goals_Section_Builder::get_online_store_metric_labels()`, made public and static, and returns the labels of the Leads widget too.
	 *
	 * @param string $goal_type           Goal type, `lead` or `ecommerce`.
	 * @param string $primary_store_event Optional. Store event the Online store widget counts, `purchase` or
	 *                                    `add_to_cart`. Not used for `lead`. Default empty string.
	 * @return array Translated labels, keyed `rate` and `total`.
	 */
	public static function get( $goal_type, $primary_store_event = '' ) {
		if ( Conversion_Events_Provider::CATEGORY_LEAD === $goal_type ) {
			return array(
				'rate'  => __( 'Form completion rate', 'google-site-kit' ),
				'total' => __( 'Total form completions', 'google-site-kit' ),
			);
		}

		if ( 'purchase' === $primary_store_event ) {
			return array(
				'rate'  => __( 'Sales rate', 'google-site-kit' ),
				'total' => __( 'Total sales', 'google-site-kit' ),
			);
		}

		return array(
			'rate'  => __( 'Add to cart rate', 'google-site-kit' ),
			'total' => __( 'Products added to cart', 'google-site-kit' ),
		);
	}
}
