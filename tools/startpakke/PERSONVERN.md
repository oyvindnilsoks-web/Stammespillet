# Personvern: dette lagrer spillet

Dette er et utgangspunkt for skolens eget arbeid med personvern (for eksempel en vurdering av personvernkonsekvenser, DPIA, og en databehandleravtale). **Det er ikke juridisk rådgivning.** Skolen eller kommunen er selv ansvarlig for dataene i sin egen kopi, og må tilpasse dette til egne rutiner. Spør personvernombudet i kommunen.

## Hvem gjør hva

- **Behandlingsansvarlig:** skolen/kommunen som setter opp spillet.
- **Databehandlere (tjenestene dere bruker):** Supabase (database og lagring), Netlify (nettside og serverfunksjoner), DeepL (oversettelse, bare hvis dere slår det på), Anthropic (Claude Code). Spillet selv sender ikke noe til Anthropic. Men **når en lærer bruker Claude Code mot databasen** (skillene `/klar-for-timen`, `/spilltest-med-klassen`, eller den ukentlige Klanleksikon-oppdateringen), leser Claude tekster elevene har skrevet og navn på landsbyer og innbyggere. Avklar det, og ikke bruk skillene mot databasen hvis dere ikke har avtale som dekker det. Sjekk at dere har databehandleravtale med hver av dem, og velg region i EU der dere kan.

## Hva som lagres om elevene

| Hva | Hvor | Merknad |
|---|---|---|
| Navnet læreren skriver i klasselista (gjerne fornavn og første bokstav i etternavnet) | tabellen `students` | Vises bare for læreren i admin og for eleven selv øverst på siden. Aldri for andre elever. |
| Elevens kode | tabellen `student_codes` | Bare en nøklet kontrollsum (HMAC) lagres, så ingen kan lese kodene i databasen. Eleven ser koden bare på utskriften. |
| Tekstene eleven skriver (landsby, innbygger, utkast) | `tribes`, `characters`, `drafts` | Godkjennes av læreren før andre ser dem. Er teksten skrevet på norsk, lagres også den norske originalen. |
| Framgang i spillet, XP, duellresultater, ryggsekk, løste problemer | `progress`, `xp`, `duels`, `quest_xp` | Knyttet til elevens interne id (`code:…`), ikke til navnet. |
| Hvor eleven er på kartet og om de er pålogget | `presence`, `online` | Kort levetid. Andre elever ser bare innbyggerens navn og figur. |
| Ferdige setninger eleven har sagt til en annen | `chat_messages` | Bare id-en til setningen lagres, aldri fritekst. Gamle meldinger slettes etter en time. |
| Tegninger og bilder | lagring `media` og tabellene `media`, `artifacts` | Nettleseren krymper bildet og fjerner skjulte data (som sted) før det sendes. Bilder har ikke-gjettbare navn. |

Spillet lagrer **ikke** fødselsnummer, e-post, adresse eller bilder av elever (bare tegninger). Elevene kan ikke skrive fritekst til hverandre i spillet.

## Hvordan dataene er beskyttet

- Alle tabeller har radnivåsikkerhet uten policyer, og nettleserroller har ingen rettigheter. Nettleseren leser og skriver ingenting direkte i databasen. All tilgang går gjennom serverfunksjoner med en tjenestenøkkel som ligger hemmelig i Netlify.
- Innloggingen bruker en signert, tidsbegrenset økt-cookie (4 timer uten aktivitet).
- Elevenes navn blir ikke sendt til andre elever. Andre elever får en uleselig kode i stedet for elevens id.
- Det er ingen reklame og ingen sporing i spillet.

## Rettigheter og sletting

- **Slette en elev:** admin → Students → Delete. Det fjerner eleven og det eleven har skrevet (innbyggere, utkast, medlemskap, framgang, kode). En landsby eleven startet blir slettet, med mindre andre elevers innbyggere eller gruppemedlemmer er knyttet til den.
- **Nullstille alt etter året:** slett landsbyer og elever i admin, eller lag et nytt Supabase-prosjekt og kjør `supabase/schema.sql` på nytt.
- **Innsyn:** læreren kan se alt en elev har skrevet i admin.
- **Sikkerhetskopi:** den betalte Supabase-planen har daglige sikkerhetskopier. Avklar hvor lenge dere vil beholde dem.

## Sjekkliste for skolen

- [ ] Databehandleravtale med Supabase og Netlify (og DeepL hvis dere bruker det).
- [ ] Vurdering av personvernkonsekvenser (DPIA) etter kommunens mal.
- [ ] Foreldre/foresatte er informert om hva spillet lagrer og hvem som ser det.
- [ ] Hvem har tilgang til admin (`ADMIN_PASSWORD`)? Bytt passordet når en lærer slutter.
- [ ] Hvem har tilgang til Supabase- og Netlify-kontoen? Bruk ei felles skolekonto, ikke privat konto.
- [ ] Slettefrist: når fjernes elevene og tekstene? (Foreslått: ved skoleårets slutt.)
- [ ] Rutine for avvik (hvis noe skulle lekke).
