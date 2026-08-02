<?php
/**
 * Plugin Name: Mikhael Infinite Scroll
 * Description: Extends Divi 5 Blog module with infinite scroll and Load More via [mikhael_infinite_scroll].
 * Version: 1.0.0
 * Author: Mikhael Love
 * Text Domain: mikhael-infinite-scroll
 */

if ( ! defined( 'ABSPATH' ) ) exit;

define( 'MIS_VERSION',    '1.0.0' );
define( 'MIS_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
define( 'MIS_OPTION_KEY', 'mis_settings' );

// ─── Settings ────────────────────────────────────────────────────────────────

function mis_get_settings() {
	return wp_parse_args( get_option( MIS_OPTION_KEY, [] ), [
		'debug' => false,
	] );
}

add_action( 'admin_menu', function () {
	add_options_page(
		'Infinite Scroll',
		'Infinite Scroll',
		'manage_options',
		'mikhael-infinite-scroll',
		'mis_settings_page'
	);
} );

add_action( 'admin_init', function () {
	register_setting( 'mis_settings_group', MIS_OPTION_KEY, [
		'sanitize_callback' => function ( $input ) {
			return [
				'debug' => ! empty( $input['debug'] ),
			];
		},
	] );

	add_settings_section( 'mis_main', '', '__return_false', 'mikhael-infinite-scroll' );

	add_settings_field(
		'mis_debug',
		'Debug logging',
		'mis_field_debug',
		'mikhael-infinite-scroll',
		'mis_main'
	);
} );

function mis_field_debug() {
	$settings = mis_get_settings();
	?>
	<label>
		<input type="checkbox" name="<?php echo esc_attr( MIS_OPTION_KEY ); ?>[debug]" value="1"
			<?php checked( $settings['debug'] ); ?>>
		Output <code>[MIS]</code> diagnostic messages to the browser console
	</label>
	<p class="description">Enable while setting up new loop layouts. Disable for production.</p>
	<?php
}

function mis_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) return;
	?>
	<div class="wrap">
		<h1>Mikhael Infinite Scroll</h1>
		<form method="post" action="options.php">
			<?php
			settings_fields( 'mis_settings_group' );
			do_settings_sections( 'mikhael-infinite-scroll' );
			submit_button();
			?>
		</form>
	</div>
	<?php
}

// ─── Shortcode ───────────────────────────────────────────────────────────────

/**
 * Shortcode: [mikhael_infinite_scroll]
 *
 * Attributes:
 *   autoload       "true"|"false"  (default "false") — use IntersectionObserver instead of button
 *   target_wrapper CSS selector    (default ".et_pb_ajax_pagination_container")
 *   button_text    string          (default "Load More")
 */
function mis_shortcode( $atts ) {
	$atts = shortcode_atts(
		[
			'autoload'       => 'false',
			'target_wrapper' => '.et_pb_ajax_pagination_container',
			'button_text'    => 'Load More',
		],
		$atts,
		'mikhael_infinite_scroll'
	);

	wp_enqueue_script(
		'mikhael-infinite-scroll',
		MIS_PLUGIN_URL . 'assets/js/mis.js',
		[],
		MIS_VERSION,
		true
	);

	$settings = mis_get_settings();
	wp_localize_script( 'mikhael-infinite-scroll', 'misSettings', [
		'debug' => $settings['debug'] ? true : false,
	] );

	mis_maybe_print_styles();

	$config = wp_json_encode( [
		'autoload'      => 'true' === $atts['autoload'],
		'targetWrapper' => $atts['target_wrapper'],
		'buttonText'    => $atts['button_text'],
	] );

	return sprintf(
		'<div class="mis-trigger" data-config="%s"></div>',
		esc_attr( $config )
	);
}
add_shortcode( 'mikhael_infinite_scroll', 'mis_shortcode' );

// ─── Styles ──────────────────────────────────────────────────────────────────

function mis_maybe_print_styles() {
	static $printed = false;
	if ( $printed ) return;
	$printed = true;

	wp_register_style( 'mikhael-infinite-scroll', false );
	wp_enqueue_style( 'mikhael-infinite-scroll' );
	wp_add_inline_style( 'mikhael-infinite-scroll', mis_inline_css() );
}

function mis_inline_css() {
	return '
.mis-managed .wp-pagenavi,
.mis-managed .pagination,
.mis-managed .et_pb_pagination,
.mis-managed .navigation { display: none !important; }

.mis-pagination-hidden { display: none !important; }

.mis-trigger { text-align: center; margin-top: 1.5em; }

.mis-load-more {
	display: inline-block;
	padding: .65em 2em;
	border: 2px solid currentColor;
	border-radius: 3px;
	background: transparent;
	cursor: pointer;
	font-size: 1em;
	font-family: inherit;
	transition: opacity .2s;
}
.mis-load-more.is-loading { opacity: .5; pointer-events: none; cursor: default; }
.mis-trigger.mis-done .mis-load-more { display: none; }
';
}
