<?php
/**
 * Change badge reusable part.
 *
 * @package   Google\Site_Kit\Core\Email_Reporting
 * @copyright 2025 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 *
 * @var float|null $value The percentage change value; renders nothing when `null`.
 */

if ( null === $value ) {
	return;
}

// Round first, so the sign and the color match the value the badge shows.
$rounded_value = round( (float) $value, 1 );
$prefix        = '';
$color         = '#1F4C04';
$background    = '#D8FFC0';
$badge_class   = 'badge-positive';

if ( $rounded_value > 0 ) {
	$prefix = '+';
} elseif ( $rounded_value < 0 ) {
	$prefix      = '-';
	$color       = '#7A1E00';
	$background  = '#FFDED3';
	$badge_class = 'badge-negative';
}

// `round()` can return `-0.0`, which PHP writes as `-0`, so `abs()` drops the sign.
$display_value = $prefix . abs( $rounded_value ) . '%';
?>
<?php /* Outlook requires custom VML for rounded corners. */ ?>
<!--[if mso]>
<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word"style="mso-wrap-style:none; mso-fit-shape-to-text: true; height:28;" arcsize="50%" strokecolor="<?php echo esc_attr( $background ); ?>" fillcolor="<?php echo esc_attr( $background ); ?>">
<w:anchorlock/>
<center style="font-family:Arial,sans-serif; font-size:12px; font-weight:500; color:<?php echo esc_attr( $color ); ?>;">
<?php echo esc_html( $display_value ); ?>
</center>
</v:roundrect>
<![endif]-->
<!--[if !mso]><!-->
<span class="<?php echo esc_attr( $badge_class ); ?>" style="display:inline-block; padding:4px 8px; border-radius:12px; font-size:12px; font-weight:500; background:<?php echo esc_attr( $background ); ?>; color:<?php echo esc_attr( $color ); ?>; mso-hide:all;">
	<?php echo esc_html( $display_value ); ?>
</span>
<!--<![endif]-->
