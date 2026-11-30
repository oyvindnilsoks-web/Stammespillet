# Start her: sett opp The Game of Tribes for skolen din

Dette er oppskriften for å få spillet i gang. Claude Code gjør det meste. Du trenger **en datamaskin med Node.js og Git**, og to gratis kontoer (Supabase og Netlify). Regn med en til to timer første gang.

## Slik starter du

1. Åpne denne mappen i Claude Code (`claude` i terminalen i mappen, eller åpne mappen i Claude Code-appen).
2. Lim inn dette og trykk Enter:

```
Du skal sette opp The Game of Tribes for skolen min. Les CLAUDE.md og START.md i denne mappen og følg START.md steg for steg. Spør meg om det du trenger (skolens navn, kommune og så videre) og vent på ok mellom de store stegene. Be meg aldri lime inn passord eller nøkler i chatten. Alt hemmelig legger jeg selv inn i Netlify.
```

Claude Code leder deg gjennom stegene under. Her er hele planen, så du vet hva som skjer.

## Før du begynner: tre ting å avklare med skolen

- **Personvern.** Spillet lagrer elevenes tekster og framgang, og navnet du skriver i klasselista (bare læreren ser det). Les `PERSONVERN.md` og avklar med skolen eller kommunen om dere trenger en databehandleravtale og en vurdering av personvern (DPIA). Dere er selv ansvarlige for dataene i deres egen kopi.
- **Betalt Supabase.** Den gratis planen setter databasen på pause når den ikke brukes, og tar ikke sikkerhetskopi. Bruk den betalte planen («Pro», omtrent 25 dollar i måneden) når elever bruker spillet. Velg region i EU (Frankfurt eller Stockholm).
- **Hvem er læreren?** Én person (eller en liten gruppe som deler passordet) styrer `/admin.html`.

## Stegene

### 1. Lag Supabase-prosjektet

1. Lag en konto på supabase.com og en **organisasjon**, og velg planen.
2. Lag et nytt prosjekt, region i EU. Velg et sterkt databasepassord og lagre det i passordbehandleren din. **Du trenger det ikke i chatten.**
3. Koble Supabase til Claude Code så den kan sette opp databasen: kjør `claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=PROSJEKT-ID"` (prosjekt-id-en står under Project Settings → General) og logg inn i nettleseren når den ber om det. Med `project_ref` får Claude bare tilgang til dette prosjektet. (Claude Code hjelper deg med denne.)

### 2. Sett opp databasen

Claude Code kjører `supabase/schema.sql` i prosjektet ditt (alle tabeller, stengt for nettleseren, og lagringsplass for bilder). Så sjekker den at det ble 24 tabeller og at lagringsplassen `media` finnes.

### 3. Fyll ut skolens opplysninger

Claude Code spør om skolens navn, kommune og klassetrinn, og setter dem i `public/js/site.js`. Den setter Supabase-adressen og den offentlige nøkkelen i `public/js/config.js` (de er ikke hemmelige) og fyller ut «Prosjektfakta» nederst i `CLAUDE.md`.

### 4. Lag Netlify-siden

1. Lag en konto på netlify.com.
2. Claude Code kjører `npx netlify login` og lager nettsiden (`npx netlify sites:create`).
3. **Du** legger inn de hemmelige verdiene i Netlify (Site configuration → Environment variables → «Add a variable» → huk av «Contains secret values»):

| Navn | Hva det er |
|---|---|
| `SUPABASE_URL` | Adressen til Supabase-prosjektet (står i `config.js`, ikke hemmelig) |
| `SUPABASE_SERVICE_ROLE_KEY` | Fra Supabase: Project Settings → API → `service_role`. **Hemmelig.** Aldri i chatten eller i filer. |
| `SESSION_SECRET` | En lang tilfeldig streng. Lag den selv i terminalen: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` og kopier den rett inn i Netlify. |
| `ADMIN_PASSWORD` | Passordet ditt til `/admin.html`, minst 12 tegn. Du velger det selv. |
| `DEEPL_API_KEY` | **Valgfri.** Lar elevene skrive på norsk og få det oversatt. Gratisnøkkel fra deepl.com/pro-api. |

`ALLOW_CODE_LOGIN` står allerede på `true` i `netlify.toml`.

### 5. Legg ut og prøv

1. Claude Code legger ut en testside (`npx netlify deploy --alias test`) og gir deg adressen.
2. Gå til `/admin.html`, logg inn med `ADMIN_PASSWORD`, og velg **Class list**: skriv navnene i klassen, og skriv ut kodene.
3. Logg inn på forsiden med en kode og prøv spillet: lag en landsby og en innbygger, godkjenn dem i admin, og spill.
4. Når alt virker, legger Claude Code ut produksjonssiden (`npx netlify deploy --prod`).
5. Kjør `/klar-for-timen`. Den sjekker at alt er klart for en time med klassen.

### 6. Etter oppsettet

- **Spilltest med klassen:** `/spilltest-med-klassen`.
- **Før hver time:** `/klar-for-timen`.
- **Nytt for elevene:** `/nytt-i-spillet`.
- **Feide i stedet for koder:** se `FEIDE.md`.
- **Klanleksikon med biografier og verdenshistorie** (valgfritt): se `KLANLEKSIKON.md`.
- **Nye versjoner av spillet:** se `OPPDATERING.md`.
- **Lås Supabase-koblingen når oppsettet er ferdig.** Databasen inneholder elevenes tekster. Koble om til skrivebeskyttet: `claude mcp remove supabase` og så `claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=PROSJEKT-ID&read_only=true"`. Skillene som bare leser (`/klar-for-timen`) virker fortsatt. Slå bare på skriving igjen når du skal oppgradere databasen.

## Hvis noe går galt

- Sjekk Netlify → Deploys → funksjonslogger for feilmeldinger.
- «Not logged in» eller 500-feil rett etter oppsettet: en miljøvariabel mangler eller er skrevet feil. Husk å legge ut på nytt etter at du har lagt inn eller endret en variabel.
- Be Claude Code lese feilmeldingen og foreslå en løsning. Lim aldri inn nøkler.
