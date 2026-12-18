<?php
/**
 * Kun til testene: spærrede scripts, der opfører sig som rigtige
 * sporingsscripts. De sætter cookies med de samme navne som Google
 * Analytics og Meta Pixel (_ga på hele domænet, ligesom GA gør) og tæller,
 * hvor mange gange de har kørt, så testen kan se, om de kører.
 */

// /?cs-klar=1 svarer først 200, når Cookie-samtykke er aktiveret, så
// testene ikke starter, før pluginnet er klar. Svarer før WordPress når at
// omdirigere til sitets rigtige navn.
add_action(
	'plugins_loaded',
	function () {
		if ( isset( $_GET['cs-klar'] ) ) {
			status_header( function_exists( 'cookie_samtykke_render_banner' ) ? 200 : 503 );
			exit;
		}
	},
	999
);

// /?cs-layout=kort viser banneret som lille kort i hjørnet i stedet for bjælke.
add_filter(
	'pre_option_cookie_samtykke_position',
	function ( $vaerdi ) {
		return isset( $_GET['cs-layout'] ) ? sanitize_key( $_GET['cs-layout'] ) : $vaerdi;
	}
);

// /?cs-lange-tekster=1 giver knapperne lange tekster, som en redaktør kunne vælge.
add_filter(
	'pre_option_cookie_samtykke_tekster',
	function ( $vaerdi ) {
		if ( ! isset( $_GET['cs-lange-tekster'] ) ) {
			return $vaerdi;
		}
		return array(
			'afvis_ikke_nodv' => 'Afvis alle undtagen de helt nødvendige cookies',
			'accepter_alle'   => 'Accepter alle cookies og fortsæt til siden',
		);
	}
);

add_action(
	'wp_head',
	function () {
		if ( ! function_exists( 'cookie_samtykke_script' ) ) {
			return;
		}
		cookie_samtykke_script(
			'statistik',
			'',
			"document.cookie='_ga=GA1.1.test;path=/;domain=.cs-test.dk';document.cookie='_ga_TEST=GS1.1.test;path=/';window.csTestStatistik=(window.csTestStatistik||0)+1;"
		);
		cookie_samtykke_script(
			'marketing',
			'',
			"document.cookie='_fbp=fb.1.test;path=/';window.csTestMarketing=(window.csTestMarketing||0)+1;"
		);
		// En kategori uden checkboks i banneret, som en fremtidig kategori.
		cookie_samtykke_script(
			'praeferencer',
			'',
			'window.csTestPraeferencer=(window.csTestPraeferencer||0)+1;'
		);
	}
);
