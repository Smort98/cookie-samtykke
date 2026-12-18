( function () {
	'use strict';

	var data = window.cookieSamtykkeData || {};
	var cookieNavn = data.cookieNavn || 'cookie_samtykke';
	var cookieDage = data.cookieDage || 365;
	// Kendte cookienavne pr. valgfri kategori, fx { statistik: [ '_ga', '_ga_*', '_gid' ] }.
	// Et navn, der slutter på *, dækker alle cookies, der starter med resten af navnet.
	var kendteCookies = data.kendteCookies || {};

	function hentCookie( navn ) {
		var match = document.cookie.match( new RegExp( '(?:^|; )' + navn.replace( /[.$?*|{}()[\]\\/+^]/g, '\\$&' ) + '=([^;]*)' ) );
		return match ? match[ 1 ] : null;
	}

	function saetCookie( navn, vaerdi, dage ) {
		var udloeb = new Date();
		udloeb.setTime( udloeb.getTime() + dage * 24 * 60 * 60 * 1000 );
		document.cookie = navn + '=' + encodeURIComponent( vaerdi ) + ';expires=' + udloeb.toUTCString() + ';path=/;SameSite=Lax';
	}

	function hentSamtykke() {
		var raa = hentCookie( cookieNavn );
		if ( ! raa ) {
			return null;
		}
		// En ødelagt eller fremmed værdi tæller som intet valg (banneret vises igen)
		// i stedet for at stoppe hele scriptet.
		try {
			var vaerdi = JSON.parse( decodeURIComponent( raa ) );
			return vaerdi && 'object' === typeof vaerdi && ! Array.isArray( vaerdi ) ? vaerdi : null;
		} catch ( e ) {
			return null;
		}
	}

	/**
	 * Sletter en cookie. En cookie kan være sat på selve værtsnavnet
	 * (www.eksempel.dk) eller på et overliggende domæne (.eksempel.dk, som
	 * Google Analytics gør), og den skal slettes med samme domæne, som den
	 * blev sat med. Derfor prøves alle varianter. Topdomænet alene (.dk)
	 * prøves aldrig. Cookies sat af andre sites (fx facebook.com) og
	 * HttpOnly-cookies kan JavaScript ikke slette.
	 */
	function sletCookie( navn ) {
		var dele     = window.location.hostname.split( '.' );
		var domaener = [ '' ];
		for ( var i = 0; i < dele.length - 1; i++ ) {
			domaener.push( '.' + dele.slice( i ).join( '.' ) );
		}
		domaener.forEach( function ( domaene ) {
			document.cookie = navn + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/' + ( domaene ? ';domain=' + domaene : '' );
		} );
	}

	/**
	 * Sletter de kendte cookies (fra scannerens liste over tjenester) for
	 * hver kategori, den besøgende har sagt nej til. Rører aldrig
	 * samtykke-cookien selv eller nødvendige cookies.
	 */
	function sletAfvisteCookies( samtykke ) {
		var moenstre = [];
		Object.keys( samtykke ).forEach( function ( kategori ) {
			if ( 'nodvendige' !== kategori && false === samtykke[ kategori ] && Array.isArray( kendteCookies[ kategori ] ) ) {
				moenstre = moenstre.concat( kendteCookies[ kategori ] );
			}
		} );
		moenstre = moenstre.filter( function ( m ) {
			return 'string' === typeof m && '' !== m && '*' !== m;
		} );
		if ( ! moenstre.length || ! document.cookie ) {
			return;
		}
		document.cookie.split( ';' ).forEach( function ( del ) {
			var navn = del.split( '=' )[ 0 ].trim();
			if ( ! navn || navn === cookieNavn ) {
				return;
			}
			var match = moenstre.some( function ( m ) {
				return '*' === m.slice( -1 ) ? 0 === navn.indexOf( m.slice( 0, -1 ) ) : navn === m;
			} );
			if ( match ) {
				sletCookie( navn );
			}
		} );
	}

	// De kategorier, hvis spærrede scripts er startet på den viste side.
	var startedeKategorier = {};

	function aktiverGatedeScripts( samtykke ) {
		var elementer = document.querySelectorAll( 'script[type="text/plain"][data-cs-kategori]' );
		elementer.forEach( function ( el ) {
			var kategori = el.getAttribute( 'data-cs-kategori' );
			if ( ! samtykke[ kategori ] ) {
				return;
			}
			startedeKategorier[ kategori ] = true;
			var nyt = document.createElement( 'script' );
			Array.prototype.forEach.call( el.attributes, function ( attr ) {
				if ( 'type' === attr.name || 'data-cs-kategori' === attr.name ) {
					return;
				}
				if ( 'data-cs-src' === attr.name ) {
					nyt.setAttribute( 'src', attr.value );
					return;
				}
				nyt.setAttribute( attr.name, attr.value );
			} );
			if ( ! nyt.src ) {
				nyt.text = el.text;
			}
			el.parentNode.replaceChild( nyt, el );
		} );
	}

	function dispatchOpdateret( samtykke ) {
		document.dispatchEvent( new CustomEvent( 'cookieSamtykkeOpdateret', { detail: samtykke } ) );
	}

	window.cookieSamtykke = {
		harSamtykke: function ( kategori ) {
			if ( 'nodvendige' === kategori ) {
				return true;
			}
			var samtykke = hentSamtykke();
			return !! ( samtykke && samtykke[ kategori ] );
		},
	};

	document.addEventListener( 'DOMContentLoaded', function () {
		var banner    = document.getElementById( 'cookie-samtykke' );
		if ( ! banner ) {
			return;
		}
		var flydende  = document.getElementById( 'cookie-samtykke-flydende' );
		var detaljer  = banner.querySelector( '.cookie-samtykke__detaljer' );
		var knapTilpas = banner.querySelector( '[data-cs-action="tilpas"]' );
		var knapGem    = banner.querySelector( '[data-cs-action="gem"]' );
		var knapAfvis  = banner.querySelector( '[data-cs-action="afvis"]' );
		var knapAccept = banner.querySelector( '[data-cs-action="accepter"]' );
		var checkboxe  = banner.querySelectorAll( '[data-cs-kategori]' );
		// Samtykket, som det var, da siden blev hentet. Scripts kan være
		// startet ud fra det på flere måder (også af temaet selv via PHP).
		var vedIndlaesning = hentSamtykke() || {};

		// "Accepter alle" og "Gem valg": ja eller nej til hver kategori med en
		// checkboks. Kategorier uden checkboks (fx slået fra i indstillingerne)
		// gemmes som et nej, ikke bare udeladt.
		function byggSamtykke( alleTrue ) {
			var samtykke = { nodvendige: true };
			alleValgfrieKategorier().forEach( function ( kategori ) {
				samtykke[ kategori ] = false;
			} );
			checkboxe.forEach( function ( cb ) {
				var kategori = cb.getAttribute( 'data-cs-kategori' );
				samtykke[ kategori ] = alleTrue ? true : cb.checked;
			} );
			return samtykke;
		}

		/**
		 * Alle valgfrie kategorier, siden kender: dem med en checkboks i
		 * banneret, dem der er slået til i indstillingerne, dem et spærret
		 * script på siden hører til (data-cs-kategori), og dem der står i et
		 * tidligere gemt samtykke. Så får også en fremtidig kategori et nej.
		 */
		function alleValgfrieKategorier() {
			var navne = {};
			checkboxe.forEach( function ( cb ) {
				navne[ cb.getAttribute( 'data-cs-kategori' ) ] = true;
			} );
			Object.keys( data.kategorier || {} ).forEach( function ( kategori ) {
				navne[ kategori ] = true;
			} );
			document.querySelectorAll( 'script[data-cs-kategori]' ).forEach( function ( el ) {
				navne[ el.getAttribute( 'data-cs-kategori' ) ] = true;
			} );
			var eksisterende = hentSamtykke();
			if ( eksisterende ) {
				Object.keys( eksisterende ).forEach( function ( kategori ) {
					navne[ kategori ] = true;
				} );
			}
			delete navne.nodvendige;
			return Object.keys( navne );
		}

		// "Afvis ikke-nødvendige": altid nej til alt valgfrit, uanset hvad
		// checkboksene viser lige nu.
		function byggAfvisning() {
			var samtykke = { nodvendige: true };
			alleValgfrieKategorier().forEach( function ( kategori ) {
				samtykke[ kategori ] = false;
			} );
			checkboxe.forEach( function ( cb ) {
				cb.checked = false;
			} );
			return samtykke;
		}

		// Er der et ja (i 'foer', ved indlæsningen eller i startede scripts),
		// som ikke længere er et ja i 'nu'?
		function trukketTilbage( foer, nu ) {
			var tidligereJa = {};
			[ foer || {}, vedIndlaesning, startedeKategorier ].forEach( function ( kilde ) {
				Object.keys( kilde ).forEach( function ( kategori ) {
					if ( kilde[ kategori ] ) {
						tidligereJa[ kategori ] = true;
					}
				} );
			} );
			return Object.keys( tidligereJa ).some( function ( kategori ) {
				return 'nodvendige' !== kategori && ! nu[ kategori ];
			} );
		}

		// Samme adresse hentes på ny med en almindelig GET (ikke reload()), så
		// en side, der var svaret på en formular, ikke sender formularen igen.
		// Uden #-delen, ellers hopper browseren bare ned på siden i stedet for
		// at hente den.
		function hentSidenIgen() {
			window.location.replace( window.location.pathname + window.location.search );
		}

		function gem( samtykke ) {
			var foer = hentSamtykke();
			saetCookie( cookieNavn, JSON.stringify( samtykke ), cookieDage );

			// Er et tidligere ja blevet til et nej, kører de scripts, der blev
			// startet efter det ja, stadig på siden. Dem kan man ikke stoppe
			// pålideligt, så de kendte cookies slettes, og siden hentes igen
			// uden scriptsene. Et ja tæller, hvis det står i den gemte cookie,
			// stod der, da siden blev hentet, eller hvis kategoriens scripts er
			// startet på denne side (fx hvis nejet allerede blev givet i et
			// andet faneblad).
			if ( trukketTilbage( foer, samtykke ) ) {
				sletAfvisteCookies( samtykke );
				dispatchOpdateret( samtykke );
				hentSidenIgen();
				return;
			}

			sletAfvisteCookies( samtykke );
			aktiverGatedeScripts( samtykke );
			dispatchOpdateret( samtykke );
			banner.setAttribute( 'hidden', '' );
			if ( flydende ) {
				flydende.removeAttribute( 'hidden' );
			}
		}

		function visBanner() {
			if ( flydende ) {
				flydende.setAttribute( 'hidden', '' );
			}
			var eksisterende = hentSamtykke();
			if ( eksisterende ) {
				checkboxe.forEach( function ( cb ) {
					var kategori = cb.getAttribute( 'data-cs-kategori' );
					cb.checked = !! eksisterende[ kategori ];
				} );
			}
			banner.removeAttribute( 'hidden' );
		}

		knapTilpas.addEventListener( 'click', function () {
			detaljer.removeAttribute( 'hidden' );
			knapTilpas.setAttribute( 'hidden', '' );
			knapGem.removeAttribute( 'hidden' );
		} );

		knapGem.addEventListener( 'click', function () {
			gem( byggSamtykke( false ) );
		} );

		knapAfvis.addEventListener( 'click', function () {
			gem( byggAfvisning() );
		} );

		knapAccept.addEventListener( 'click', function () {
			gem( byggSamtykke( true ) );
		} );

		document.addEventListener( 'click', function ( e ) {
			var link = e.target.closest && e.target.closest( '[data-cs-genaabn]' );
			if ( ! link ) {
				return;
			}
			e.preventDefault();
			visBanner();
		} );

		var eksisterende = hentSamtykke();
		if ( eksisterende ) {
			// Ryd op efter et nej: fanger også cookies, som et script nåede at
			// sætte lige før genindlæsningen efter et tilbagetrukket ja.
			sletAfvisteCookies( eksisterende );
			aktiverGatedeScripts( eksisterende );
			if ( flydende ) {
				flydende.removeAttribute( 'hidden' );
			}
		} else {
			visBanner();
		}

		// Går den besøgende tilbage til en side, som browseren viser fra sin
		// hukommelse (uden at hente den), kan scripts fra et tidligere ja
		// stadig køre der. Er jaet trukket tilbage i mellemtiden, hentes siden.
		window.addEventListener( 'pageshow', function ( e ) {
			var nu = hentSamtykke();
			if ( e.persisted && nu && trukketTilbage( null, nu ) ) {
				sletAfvisteCookies( nu );
				hentSidenIgen();
			}
		} );
	} );
} )();
