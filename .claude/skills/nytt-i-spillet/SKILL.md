---
name: nytt-i-spillet
description: "Skriv «Nytt i spillet» på norsk for elevene i The Game of Tribes, ut fra git-historikken siden sist. Kort, vennlig, uten teknisk språk."
argument-hint: "[fra-dato eller commit, valgfritt]"
user-invocable: true
allowed-tools: Read, Glob, Grep, Write, Bash(git log:*), Bash(git status:*), AskUserQuestion
---

# Nytt i spillet

Du skriver en kort oppdatering til **elevene på 7. trinn** om det som er nytt i spillet. Svar og skriv på **norsk**. Teksten skal være lett å lese, vennlig og uten teknisk språk (ingen ord som «migrasjon», «endepunkt» eller «commit»).

## Slik gjør du det

1. **Finn tidsrommet.** Hvis `$ARGUMENTS` er en dato eller en commit, bruk den. Ellers: se etter den nyeste filen i `docs/nytt-i-spillet/` og bruk datoen i navnet. Finnes det ingen, bruk de siste 7 dagene.
2. **Les historikken** med `git log --since="<dato>" --pretty=format:"%h %ad %s" --date=short`. Les også det du trenger av koden for å forstå hva en endring betyr for en elev.
3. **Velg bare det elevene merker.** Hopp over rydding, sikkerhet, tester, oversettelsesinnstillinger, admin-funksjoner og alt annet bare læreren ser.
4. **Skriv** høyst 8 punkter, de viktigste først. Hvert punkt: ett ord eller en overskrift (som **Land** eller **Samtaler**), så en til to korte setninger om hva eleven kan gjøre nå og hvordan. Fortell hvilken tast eller knapp de bruker, for eksempel «trykk T».
5. **Regler for teksten:**
   - Bruk innbyggernes og landsbyenes navn, ikke elevenes. **Aldri ekte navn.**
   - Ikke lov noe som ikke virker ennå.
   - Husk at elevene ikke kan skrive fritekst til hverandre i spillet; si det ikke som en begrensning, men som noe de kan velge («velg en ferdig setning»).
   - Avslutt med ett spørsmål eller én oppfordring, for eksempel «Prøv det og fortell læreren hva du synes».
6. **Utkast først.** Vis teksten og spør (AskUserQuestion): «Skal jeg lagre den som `docs/nytt-i-spillet/<dato>.md`?» Lagre bare etter ja.

## Format

```
# Nytt i spillet · <dato på norsk, for eksempel 14. oktober>

**<Overskrift>** — <en til to setninger>.

...

<En avsluttende setning>
```

Hvis læreren vil, kan du også lage en kortere versjon på 2–3 linjer til å lese høyt i timen.
