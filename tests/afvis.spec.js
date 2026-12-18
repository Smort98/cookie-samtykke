// @ts-check
const { test, expect } = require( '@playwright/test' );

const banner  = ( page ) => page.locator( '#cookie-samtykke' );
const knap    = ( page, handling ) => page.locator( `#cookie-samtykke [data-cs-action="${ handling }"]` );
const flueben = ( page, kategori ) => page.locator( `#cookie-samtykke input[data-cs-kategori="${ kategori }"]` );

/** Den gemte samtykke-cookie som et objekt, eller null. */
async function samtykke( page ) {
	const c = ( await page.context().cookies() ).find( ( x ) => 'cookie_samtykke' === x.name );
	return c ? JSON.parse( decodeURIComponent( c.value ) ) : null;
}

/** Navnene på alle cookies, browseren har for sitet. */
async function cookieNavne( page ) {
	return ( await page.context().cookies() ).map( ( c ) => c.name );
}

/** Hvor mange gange de spærrede testscripts har kørt på den viste side. */
async function koersler( page ) {
	return page.evaluate( () => ( {
		statistik: window.csTestStatistik || 0,
		marketing: window.csTestMarketing || 0,
		praeferencer: window.csTestPraeferencer || 0,
	} ) );
}

/*
 * Et mærke på den viste side. Er det der stadig efter et klik, blev siden
 * ikke hentet igen. Er det væk, blev den.
 */
async function saetMaerke( page ) {
	await page.evaluate( () => {
		window.csSammeSide = true;
	} );
}
async function erSammeSide( page ) {
	return page.evaluate( () => true === window.csSammeSide );
}

/** Klik på en knap, der skal hente siden igen, og vent til den nye side er klar. */
async function klikOgVentPaaNySide( page, locator ) {
	await saetMaerke( page );
	await Promise.all( [ page.waitForEvent( 'load' ), locator.click() ] );
	await expect( banner( page ) ).toBeHidden();
	expect( await erSammeSide( page ) ).toBe( false );
}

async function genaabnBanner( page ) {
	await page.locator( '#cookie-samtykke-flydende' ).click();
	await expect( banner( page ) ).toBeVisible();
}

const ALT_NEJ   = { nodvendige: true, statistik: false, marketing: false, praeferencer: false };
const INGEN_KOE = { statistik: 0, marketing: 0, praeferencer: 0 };

test.describe( 'knapperne', () => {
	test.beforeEach( async ( { page } ) => {
		await page.goto( '/' );
		await expect( banner( page ) ).toBeVisible();
	} );

	test( 'første besøg: "Afvis" gemmer nej til alt valgfrit', async ( { page } ) => {
		await saetMaerke( page );
		await knap( page, 'afvis' ).click();

		expect( await samtykke( page ) ).toEqual( ALT_NEJ );
		await expect( banner( page ) ).toBeHidden();
		expect( await koersler( page ) ).toEqual( INGEN_KOE );
		expect( await erSammeSide( page ) ).toBe( true );

		// Også efter en ny sidevisning: intet kører, og banneret kommer ikke igen.
		await page.reload();
		await expect( banner( page ) ).toBeHidden();
		expect( await koersler( page ) ).toEqual( INGEN_KOE );
	} );

	test( 'først "Accepter alle", så genåbn banneret og "Afvis": alt valgfrit bliver nej, scripts stopper og cookies slettes', async ( { page } ) => {
		// En cookie, der ikke har noget med sporing at gøre, må ikke blive slettet.
		await page.context().addCookies( [ { name: 'min_egen_cookie', value: '1', url: page.url() } ] );

		await knap( page, 'accepter' ).click();
		expect( await samtykke( page ) ).toEqual( { nodvendige: true, statistik: true, marketing: true, praeferencer: false } );
		expect( await koersler( page ) ).toMatchObject( { statistik: 1, marketing: 1 } );
		expect( await cookieNavne( page ) ).toEqual( expect.arrayContaining( [ '_ga', '_ga_TEST', '_fbp' ] ) );
		// _ga er sat på hele domænet (.cs-test.dk), som Google Analytics gør.
		expect( ( await page.context().cookies() ).find( ( c ) => '_ga' === c.name )?.domain ).toBe( '.cs-test.dk' );

		await genaabnBanner( page );
		// Banneret viser det gemte ja.
		await expect( flueben( page, 'statistik' ) ).toBeChecked();
		await expect( flueben( page, 'marketing' ) ).toBeChecked();

		await klikOgVentPaaNySide( page, knap( page, 'afvis' ) );

		expect( await samtykke( page ) ).toEqual( ALT_NEJ );
		expect( await koersler( page ) ).toEqual( INGEN_KOE );
		const navne = await cookieNavne( page );
		expect( navne ).not.toContain( '_ga' );
		expect( navne ).not.toContain( '_ga_TEST' );
		expect( navne ).not.toContain( '_fbp' );
		expect( navne ).toContain( 'min_egen_cookie' );
		expect( navne ).toContain( 'cookie_samtykke' );

		// Næste gang banneret åbnes, viser det nejet.
		await genaabnBanner( page );
		await expect( flueben( page, 'statistik' ) ).not.toBeChecked();
		await expect( flueben( page, 'marketing' ) ).not.toBeChecked();
	} );

	test( 'flueben under "Tilpas" og så "Afvis": alt valgfrit bliver nej', async ( { page } ) => {
		await knap( page, 'tilpas' ).click();
		await flueben( page, 'statistik' ).check();
		await flueben( page, 'marketing' ).check();

		await saetMaerke( page );
		await knap( page, 'afvis' ).click();

		expect( await samtykke( page ) ).toEqual( ALT_NEJ );
		expect( await koersler( page ) ).toEqual( INGEN_KOE );
		await expect( flueben( page, 'statistik' ) ).not.toBeChecked();
		await expect( flueben( page, 'marketing' ) ).not.toBeChecked();
		expect( await erSammeSide( page ) ).toBe( true );
	} );

	test( '"Accepter alle" virker som før', async ( { page } ) => {
		await saetMaerke( page );
		await knap( page, 'accepter' ).click();

		expect( await samtykke( page ) ).toEqual( { nodvendige: true, statistik: true, marketing: true, praeferencer: false } );
		await expect( banner( page ) ).toBeHidden();
		expect( await koersler( page ) ).toMatchObject( { statistik: 1, marketing: 1 } );
		expect( await erSammeSide( page ) ).toBe( true );

		await page.reload();
		await expect( banner( page ) ).toBeHidden();
		expect( await koersler( page ) ).toMatchObject( { statistik: 1, marketing: 1 } );
	} );

	test( '"Gem valg" virker som før', async ( { page } ) => {
		await knap( page, 'tilpas' ).click();
		await expect( knap( page, 'gem' ) ).toBeVisible();
		await flueben( page, 'statistik' ).check();

		await saetMaerke( page );
		await knap( page, 'gem' ).click();

		expect( await samtykke( page ) ).toEqual( { nodvendige: true, statistik: true, marketing: false, praeferencer: false } );
		await expect( banner( page ) ).toBeHidden();
		expect( await koersler( page ) ).toMatchObject( { statistik: 1, marketing: 0 } );
		expect( await erSammeSide( page ) ).toBe( true );
	} );

	test( '"Gem valg", der fjerner et tidligere ja, henter siden igen og sletter kun den afviste kategoris cookies', async ( { page } ) => {
		await knap( page, 'accepter' ).click();
		await genaabnBanner( page );
		await knap( page, 'tilpas' ).click();
		await flueben( page, 'marketing' ).uncheck();

		await klikOgVentPaaNySide( page, knap( page, 'gem' ) );

		expect( await samtykke( page ) ).toEqual( { nodvendige: true, statistik: true, marketing: false, praeferencer: false } );
		expect( await koersler( page ) ).toMatchObject( { statistik: 1, marketing: 0 } );
		const navne = await cookieNavne( page );
		expect( navne ).not.toContain( '_fbp' );
		expect( navne ).toContain( '_ga' );
	} );

	test( 'nej givet i et andet faneblad: "Afvis" stopper stadig scripts, der kører i dette faneblad', async ( { page } ) => {
		await knap( page, 'accepter' ).click();
		expect( await koersler( page ) ).toMatchObject( { statistik: 1, marketing: 1 } );

		// Faneblad 2 siger nej.
		const andet = await page.context().newPage();
		await andet.goto( '/' );
		await genaabnBanner( andet );
		await klikOgVentPaaNySide( andet, knap( andet, 'afvis' ) );
		await andet.close();

		// Faneblad 1 kører stadig scriptsene fra før. "Afvis" her skal stoppe dem.
		await genaabnBanner( page );
		await klikOgVentPaaNySide( page, knap( page, 'afvis' ) );
		expect( await koersler( page ) ).toEqual( INGEN_KOE );
		expect( await samtykke( page ) ).toEqual( ALT_NEJ );
	} );

	test( 'tilbagetrukket ja på en adresse med #: siden hentes alligevel igen', async ( { page } ) => {
		await page.goto( '/?side=1#anker' );
		await knap( page, 'accepter' ).click();
		await genaabnBanner( page );

		await klikOgVentPaaNySide( page, knap( page, 'afvis' ) );

		expect( new URL( page.url() ).search ).toBe( '?side=1' );
		expect( await koersler( page ) ).toEqual( INGEN_KOE );
	} );

	test( 'tilbage til en side fra browserens hukommelse efter et nej: siden hentes igen', async ( { page } ) => {
		await knap( page, 'accepter' ).click();
		expect( await koersler( page ) ).toMatchObject( { statistik: 1, marketing: 1 } );

		// Nejet gives et andet sted.
		const andet = await page.context().newPage();
		await andet.goto( '/' );
		await genaabnBanner( andet );
		await klikOgVentPaaNySide( andet, knap( andet, 'afvis' ) );
		await andet.close();

		// Som når browseren viser den gamle side fra sin hukommelse (tilbage-knappen).
		await saetMaerke( page );
		await Promise.all( [
			page.waitForEvent( 'load' ),
			page.evaluate( () => window.dispatchEvent( new PageTransitionEvent( 'pageshow', { persisted: true } ) ) ),
		] );
		expect( await erSammeSide( page ) ).toBe( false );
		expect( await koersler( page ) ).toEqual( INGEN_KOE );
	} );
} );

test( 'en ødelagt samtykke-cookie tæller som intet valg, og "Afvis" virker', async ( { page } ) => {
	await page.goto( '/' );
	await page.context().addCookies( [ { name: 'cookie_samtykke', value: '%E0%A4%A', url: page.url() } ] );
	await page.reload();
	await expect( banner( page ) ).toBeVisible();

	await knap( page, 'afvis' ).click();
	expect( await samtykke( page ) ).toEqual( ALT_NEJ );
} );

for ( const layout of [ 'bjaelke', 'kort' ] ) {
	for ( const [ enhed, bredde ] of [ [ 'computer', 1280 ], [ 'tablet', 700 ], [ 'telefon', 375 ], [ 'smal telefon', 320 ] ] ) {
		for ( const lange of [ false, true ] ) {
			const navn = `"Afvis" og "Accepter alle" er samme slags knap, lige store og i temaets farve (${ layout }, ${ enhed }${ lange ? ', lange tekster' : '' })`;
			test( navn, async ( { page } ) => {
				await page.setViewportSize( { width: bredde, height: 800 } );
				await page.goto( `/?cs-layout=${ layout }${ lange ? '&cs-lange-tekster=1' : '' }` );
				await expect( banner( page ) ).toBeVisible();
				await expect( banner( page ) ).toHaveClass( new RegExp( `cookie-samtykke--${ layout }` ) );

				const afvis  = knap( page, 'afvis' );
				const accept = knap( page, 'accepter' );
				const [ a, b ] = [ await afvis.boundingBox(), await accept.boundingBox() ];
				if ( ! a || ! b ) {
					throw new Error( 'Knapperne er ikke synlige' );
				}
				expect( Math.abs( a.width - b.width ) ).toBeLessThan( 1 );
				expect( Math.abs( a.height - b.height ) ).toBeLessThan( 1 );

				const udseende = ( el ) => el.evaluate( ( e ) => {
					const s = getComputedStyle( e );
					return [ s.backgroundColor, s.color, s.borderColor, s.fontSize, s.fontWeight, s.borderRadius, s.paddingTop, s.paddingLeft ].join( '|' );
				} );
				expect( await udseende( afvis ) ).toBe( await udseende( accept ) );

				// Begge har temaets accentfarve (--cs-accent) som baggrund.
				const accent = await page.evaluate( () => {
					const proeve = document.createElement( 'span' );
					proeve.style.background = 'var(--cs-accent)';
					document.getElementById( 'cookie-samtykke' ).appendChild( proeve );
					const farve = getComputedStyle( proeve ).backgroundColor;
					proeve.remove();
					return farve;
				} );
				expect( accent ).not.toBe( 'rgba(0, 0, 0, 0)' );
				expect( await afvis.evaluate( ( e ) => getComputedStyle( e ).backgroundColor ) ).toBe( accent );

				// Intet stikker ud over skærmens kant, hverken siden eller banneret.
				const [ scroll, klient ] = await page.evaluate( () => [ document.documentElement.scrollWidth, document.documentElement.clientWidth ] );
				expect( scroll ).toBeLessThanOrEqual( klient );
				const boks = await page.locator( '#cookie-samtykke .cookie-samtykke__boks' ).boundingBox();
				expect( boks.x ).toBeGreaterThanOrEqual( 0 );
				expect( boks.x + boks.width ).toBeLessThanOrEqual( bredde + 0.5 );
				for ( const k of [ a, b ] ) {
					expect( k.x ).toBeGreaterThanOrEqual( boks.x );
					expect( k.x + k.width ).toBeLessThanOrEqual( boks.x + boks.width + 0.5 );
				}
			} );
		}
	}
}
