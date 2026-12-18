# Ændringer

## 1.2.1

- Rettet: "Afvis ikke-nødvendige" gemmer nu altid et nej til alle valgfrie kategorier (statistik, marketing og eventuelle andre). Før gemte knappen de flueben, der stod i banneret, så en besøgende, der tidligere havde sagt ja eller havde sat flueben under "Tilpas", fik gemt et ja.
- Trækker en besøgende et ja tilbage, slettes de kendte cookies for de kategorier (fx `_ga`, `_gid`, `_fbp`), og siden genindlæses, så scripts, der kørte efter det tidligere ja, stopper med det samme. Cookies sat af andre domæner (fx YouTube og Google Maps) kan et plugin ikke slette.
- "Afvis ikke-nødvendige" og "Accepter alle" er nu samme slags knap, lige brede og i temaets accentfarve, så det er lige så let at sige nej som ja.
- Nyt filter til udviklere: `cookie_samtykke_kendte_cookies` til at tilføje egne cookienavne, der skal slettes ved et nej. Nødvendige cookies (login, kurv, betaling) bliver aldrig slettet.
- Matomos cookies hedder nu `_pk_id.*` og `_pk_ses.*` i cookiepolitikken, som de rigtige navne (fx `_pk_id.1.ab12`).
- Rettet: en ødelagt samtykke-cookie får ikke længere banneret til at holde op med at virke. Den tæller som intet valg, så banneret vises igen.
