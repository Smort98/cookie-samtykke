# Test af cookie-banneret

Testene åbner banneret i en rigtig browser (Chromium) og trykker på knapperne, som en besøgende ville gøre.
Bagefter tjekker de, hvad der er gemt i samtykke-cookien, hvilke scripts der kører, og hvilke cookies der er sat.

WordPress kører i **WordPress Playground**: PHP og WordPress kører inde i Node, med SQLite i stedet for MySQL.
Det kræver ikke Docker eller XAMPP. Pluginnet monteres direkte fra denne mappe, så testene altid kører på dine
filer, og den midlertidige WordPress forsvinder igen, når testene er færdige.

Mappen `tests/` kommer ikke med i den zip-fil, sitene henter, når pluginnet opdateres (se `.gitattributes`).

## Første gang

Du skal have Node 24.18 eller nyere (`node -v`). Første kørsel henter WordPress og Chromium fra internettet.

```
cd tests
npm ci
npm run forbered
```

## Kør testene

```
cd tests
npm test
```

Testene kører med PHP 7.4, som er det laveste, pluginnet understøtter. Med en nyere PHP:
`CS_PHP=8.3 npm test` (i PowerShell: `$env:CS_PHP='8.3'; npm test`).

## Hvad testes

- Første besøg: "Afvis ikke-nødvendige" gemmer nej til statistik, marketing og en kategori uden checkboks.
- "Accepter alle", genåbn banneret, "Afvis": alt valgfrit bliver nej, scripts stopper (siden hentes igen),
  og `_ga`, `_ga_*` og `_fbp` slettes. En cookie, der ikke har med sporing at gøre, bliver liggende.
- Flueben under "Tilpas" og så "Afvis": alt valgfrit bliver nej.
- "Accepter alle" og "Gem valg" virker som før og henter ikke siden igen.
- Et nej givet i et andet faneblad stopper også scripts i det første faneblad.
- "Afvis" og "Accepter alle" er samme slags knap, lige store, i temaets accentfarve og inden for skærmen:
  i begge layouts (bjælke og kort), fra 1280 til 320 pixels i bredden og med lange knaptekster.

Testscriptsene, der lader som om de er Google Analytics og Meta Pixel, står i `fixtures/mu-plugins/`.
