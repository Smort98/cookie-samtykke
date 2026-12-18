// @ts-check
const path = require( 'path' );
const { defineConfig } = require( '@playwright/test' );

/*
 * Starter en midlertidig WordPress med WordPress Playground (PHP kørt i
 * Node, med SQLite i stedet for MySQL) – ingen Docker eller XAMPP. Pluginnet
 * monteres direkte fra mappen ovenover, så testen altid kører på de filer,
 * du har på disken. Alt forsvinder igen, når testen er færdig.
 *
 * Sitet hedder www.cs-test.dk. Browseren får besked på at slå det navn op
 * som 127.0.0.1, så cookies kan sættes på hele domænet (.cs-test.dk),
 * præcis som Google Analytics gør på et rigtigt site.
 *
 * PHP-versionen er 7.4 (det laveste, pluginnet understøtter), medmindre du
 * vælger en anden, fx: CS_PHP=8.3 npm test
 */
const PORT     = 9417;
const VAERT    = 'www.cs-test.dk';
const PHP      = process.env.CS_PHP || '7.4';
const PLUGIN   = path.resolve( __dirname, '..' );
const MU       = path.resolve( __dirname, 'fixtures', 'mu-plugins' );
const PLAYGRND = `npx wp-playground-cli server --port=${ PORT } --php=${ PHP } --site-url=http://${ VAERT }:${ PORT }`
	+ ` --mount-dir "${ PLUGIN }" /wordpress/wp-content/plugins/cookie-samtykke`
	+ ` --mount-dir "${ MU }" /wordpress/wp-content/mu-plugins`
	+ ` --blueprint="${ path.resolve( __dirname, 'blueprint.json' ) }"`;

module.exports = defineConfig( {
	testDir: '.',
	testMatch: '*.spec.js',
	timeout: 60_000,
	workers: 1,
	reporter: [ [ 'list' ] ],
	use: {
		baseURL: `http://${ VAERT }:${ PORT }`,
		browserName: 'chromium',
		launchOptions: {
			// Ingen proxy: testsitet findes kun på denne maskine. Ingen lyd.
			args: [ `--host-resolver-rules=MAP ${ VAERT } 127.0.0.1`, '--no-proxy-server', '--mute-audio' ],
		},
	},
	webServer: {
		command: PLAYGRND,
		// Svarer først 200, når WordPress kører, og Cookie-samtykke er aktiveret (se fixtures/mu-plugins).
		url: `http://127.0.0.1:${ PORT }/?cs-klar=1`,
		timeout: 240_000,
		reuseExistingServer: false,
		stdout: 'pipe',
	},
} );
