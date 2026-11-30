# Nye versjoner av spillet

Spillet utvikles videre. Skolene som har fått pakken, får en ny versjon som en ny mappe eller en ny zip-fil fra Øyvind. Versjonen står i filen `VERSION`.

## Slik oppdaterer du uten å miste det dere har laget

Dataene (landsbyer, elever, tekster) ligger i Supabase og røres ikke av en kodeoppdatering. Det dere selv har endret i koden, ligger i filene i mappen deres. Derfor:

1. **Hold mappen i git.** Det gjør `START.md` for dere (`git init` og en første commit). Da ser dere alltid hva som er endret.
2. Pakk ut den nye versjonen i en **egen, ny mappe** ved siden av. Ikke over den gamle.
3. Åpne den gamle mappen i Claude Code og lim inn:

```
Det er kommet en ny versjon av The Game of Tribes i mappen <sti til den nye mappen>. Les VERSION og OPPDATERING.md i den nye mappen. Sammenlign med denne mappen, og vis meg hva som er nytt og hva jeg selv har endret. Oppdater koden uten å overskrive mine egne endringer (spesielt public/js/site.js, public/js/config.js og netlify.toml), og kjør de nye filene i supabase/upgrades/ mot databasen min i rekkefølge, men bare de som er nyere enn min VERSION. Be meg aldri lime inn nøkler. Spør før du legger ut i produksjon.
```

4. Prøv på testsiden (`npx netlify deploy --alias test`) før produksjon. Kjør `/klar-for-timen`.

## Filene i `supabase/upgrades/`

Hver gang databasen får nye tabeller eller kolonner, følger en SQL-fil med i `supabase/upgrades/`, navngitt med dato. Den er skrevet så den kan kjøres flere ganger uten skade. `supabase/schema.sql` er alltid hele databasen slik den er i den nyeste versjonen: bruk den bare til **nye** prosjekter.

## Hvis du har endret noe selv

Gjør endringer små og skriv hva du har endret i en commit-melding, så er de lette å ta med seg. Bruk `/ny-funksjon-sjekk` før du bygger noe nytt, så reglene (ingen fritekst, personvern, godkjenning) holder.
