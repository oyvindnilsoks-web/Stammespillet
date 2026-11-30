# Feide i stedet for koder (valgfritt)

Spillet leveres med innlogging med **koder** fra klasselista. Det er enkelt og trygt nok for en klasse. Vil skolen heller ha Feide, er støtten allerede i koden (`auth-login.js`, `auth-callback.js`, `auth-logout.js`). Det som trengs, er at kommunen registrerer tjenesten.

## Hva Feide krever

- Skolen/kommunen er **kunde hos Feide** og har tilgang til **Feide Kundeportal** (kunde.feide.no). Det er som regel IT-ansvarlig eller Feide-administrator i kommunen som har det.
- Tjenesten registreres som en **OpenID Connect-tjeneste** (konfidensiell klient) som er **begrenset til egen kommune/organisasjon**. Bruk kodeflyt (authorization code) med PKCE.
- Scope: `openid profile`. Attributt: `userinfo-name`.
- En **Test**-konfigurasjon (med testbrukere) og en **Produksjon**-konfigurasjon.
- Kommunens vurdering av personvern må dekke at spillet får navn og en Feide-id for hver elev.

## Slik kobler du det på

1. Registrer tjenesten i portalen. Redirect-URI: `https://DIN-SIDE.netlify.app/api/auth/callback`. Utloggings-URI: `https://DIN-SIDE.netlify.app/`.
2. Legg inn i Netlify (hemmelige verdier med «Contains secret values»):

| Navn | Verdi |
|---|---|
| `FEIDE_ISSUER` | `https://auth.dataporten.no` |
| `FEIDE_CLIENT_ID` | klient-id fra portalen |
| `FEIDE_CLIENT_SECRET` | klienthemmeligheten fra portalen. **Hemmelig, aldri i chatten.** |
| `FEIDE_REDIRECT_URI` | det samme som redirect-URI i portalen |

3. Bytt innloggingsmåten i `public/js/site.js`: `login: 'feide'`. (Hjelpeteksten i spillet følger med.)
4. Legg ut på nytt. Knappen «Log in with Feide» dukker da opp på forsiden.
5. **Lærere:** For å komme inn i admin med Feide uten passord, merk læreren som admin i databasen etter første innlogging: `update students set is_admin = true where display_name = 'Navn';`. Passordet (`ADMIN_PASSWORD`) virker fortsatt.
6. Koder og Feide kan brukes samtidig. Sett `ALLOW_CODE_LOGIN` til `false` i `netlify.toml` når alle elever kommer inn med Feide.

## Hva som lagres med Feide

Feide-id-en (`feide:…`, aldri et navn) og navnet fra Feide, i tabellen `students`. Navnet vises bare for eleven selv og for læreren i admin. Oppdater `PERSONVERN.md` hvis dere tar Feide i bruk.
