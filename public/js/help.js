import { SITE } from './site.js';

// Hjelp-knappen (?) nederst til venstre på alle sider: elevguide, lærerveiledning og
// om prosjektet. Teksten er vanlig HTML og ligger her i filen. Ingenting hentes fra
// serveren, så knappen virker også før innlogging.

const STUDENT = `
<p class="help-lede">Du skriver på siden som heter <strong>Bidra</strong> (Contribute på engelsk). Gjør ett steg om gangen.</p>
<ol class="help-steps">
  <li><h4>Åpne spillet og logg inn</h4>
    <p>Trykk <span class="k">Log in with Feide</span> og logg inn med skolebrukeren din. Første gang kommer du til en side som heter <em>About the world</em>: trykk <span class="k">Continue to the game</span>. Sier læreren at du skal skrive navnet ditt i stedet, skriver du fornavnet og første bokstav i etternavnet, likt hver gang.</p></li>
  <li><h4>Sjekk navnet og velg språk</h4>
    <p>Øverst står det <strong>Logged in</strong> og ditt eget navn. Står det et annet navn, trykk <span class="k">Log out</span> og logg inn på nytt. Øverst til høyre på Bidra-siden velger du <span class="k">Norsk</span> (du skriver på norsk, og svarene oversettes til engelsk) eller <span class="k">English</span>.</p></li>
  <li><h4>Start landsbyen <span class="tag">Én i gruppa</span></h4>
    <p>Én i gruppa starter landsbyen og får gruppekoden. Trykk fanen <span class="k">Landsbyen vår</span>, velg <strong>Vanlig landsby</strong> (eller <strong>Skyggelandsby</strong> hvis dere er den onde landsbyen), skriv landsbyens navn og svar på delene. I del II klikker du på kartet der landsbyen ligger. Trykk <span class="k">Send til læreren</span>. Send med en gang navnet er skrevet, så kan de andre i gruppa bli med. Du kan bare være i <strong>én</strong> landsby.</p></li>
  <li><h4>Bli med i gruppa <span class="tag">De andre</span></h4>
    <p>Skriv gruppekoden (seks bokstaver og tall) under <strong>Bli med i gruppa</strong> og trykk <span class="k">Bli med</span>. Da er du med i landsbyen.</p></li>
  <li><h4>Skriv inn innbyggeren din <span class="tag">Alle</span></h4>
    <p>Trykk fanen <span class="k">Min innbygger</span>. Skjemaet går <strong>steg for steg</strong>: trykk på landsbyen din, skriv navnet og velg han, hun eller den. Trykk på figuren du vil være, tre ord som passer, det innbyggeren elsker og er redd for, og et kjæledyr. Til slutt ser du kortet til innbyggeren din. Ser det riktig ut, trykker du <span class="k">Send til læreren</span>. Vil du skrive mer (samtaler og tegning), trykker du <span class="k">Skriv mer</span> eller <span class="k">Vis hele skjemaet</span>. Du kan bare lage <strong>én</strong> innbygger, men du kan <strong>endre den når som helst</strong>: ordene, kjæledyret og figuren gjelder med en gang, og ny tekst venter på læreren.</p></li>
  <li><h4>Se om læreren har godkjent</h4>
    <p>Under <strong>Mine innsendinger</strong> ser du <em>Venter på læreren</em>, <em>Godkjent</em> eller <em>Ikke godkjent</em>. Du kan trykke <span class="k">Rediger</span> så lenge den venter. Når den er godkjent, er den med i spillet. Bilder kan du legge til på landsbyen og innbyggeren når som helst.</p></li>
  <li><h4>Teksten din blir lagret</h4>
    <p>Mens du skriver, står det <strong>Lagret</strong> nederst. Lukket du siden ved en feil, kommer teksten tilbake når du logger inn igjen. Når du er ferdig: trykk <span class="k">Log out</span>, så du også logges ut av Feide.</p></li>
</ol>

<h3>Når spillet er i gang</h3>
<p>Når du trykker <span class="k">Play</span>, starter du inne i landsbyen din og kan møte de andre fra landsbyen. Gå ut nederst for å komme ut i verden. Bruk piltastene eller WASD, eller trykk der du vil gå. På iPad og telefon får du en styrespak nede til venstre: dra i den for å gå. Den runde <span class="k">E</span>-knappen nede til høyre gjør det samme som E-tasten (snakke, lese, bruke), og den lyser når det er noe å gjøre der du står. Trykk ⛶ for å fylle skjermen. Tips: i Safari kan du velge Del og så Legg til på Hjem-skjerm. Da åpner spillet seg som en app, uten nettleserlinjene. På veiene går du fortere. Du kan svømme over havet og klatre over fjell, men sakte. Trykk <span class="k">F</span> eller knappen nede i hjørnet for fullskjerm.</p>
<ul class="help-list">
  <li><strong>Målet ditt:</strong> Øverst står det hva du kan gjøre nå, og en pil i kanten av skjermen viser veien. Følg pila hvis du ikke vet hva du skal gjøre.</li>
  <li><strong>Bygg landsbyen:</strong> Gå bort til trær, steiner, bærbusker, fisk og krystaller for å plukke dem. De havner i kurven din (plass til 40). Slik gir du kurven til landsbyen: gå til landsbyen din ute i verden. Da kommer et vindu, og der trykker du den store knappen <span class="k">🧺 Give everything in my basket</span>. Inne i landsbyen kan du også gå til lagerkista (🧺 «Give your basket here») ved veien inn og trykke E. Når landsbyen har fått nok, vokser den: fra leir til grend, landsby, by og storby (fem stjerner). Alle i landsbyen bygger sammen, og alle kan se hvor stor landsbyen er blitt.</li>
  <li><strong>Verkstedene:</strong> Rundt landsbyen står et sagbruk, et bakeri, en steinhugger og en smie. De åpner når landsbyen blir større. Gå bort til et verksted og trykk <span class="k">E</span> for å gjøre om tingene i kurven: ved blir til planker, mat blir til brød, stein blir til murstein, og planker og krystall blir til verktøy. Store landsbyer trenger slike ting for å vokse.</li>
  <li><strong>Ditt eget hus:</strong> Inne i landsbyen din står det <strong>🏠 You</strong> over huset ditt. Gå til døra og trykk <span class="k">E</span>. Med malingen 🎨 velger du farge på veggene og gulvet, og det er gratis. Gå til en <strong>+</strong> eller et møbel og trykk <span class="k">E</span> for å sette inn møbler. Nye møbler koster ting fra kurven, for eksempel planker. Gå ned på matta for å gå ut igjen.</li>
  <li><strong>Mynter, marked og bank:</strong> Ved hver landsby står et marked 🛒. Der kan du selge det du har i kurven for mynter 🪙, og ting fra verkstedene gir mest. For myntene kan du kjøpe en større kurv, løpestøvler og sjeldne møbler til huset ditt. Midt i verden ligger <strong>Verdensbanken</strong> 🏦. Der kan du spare og få rente, eller låne og betale tilbake. Bruker alle mye penger, blir ting dyrere (inflasjon), og da går renta opp.</li>
  <li><strong>Kartet og veisteinene:</strong> Det lille kartet øverst viser hvor du er. Trykk på det eller på <span class="k">M</span> for å se hele verden. Ved hver landsby står en veistein: trykk <span class="k">E</span> der for å reise rett til en landsby du har besøkt før.</li>
  <li><strong>Minispill:</strong> Rundt på kartet finner du 🎣 fiskeplasser, 🗿 runesteiner, 🃏 minnetempler, 🟢 slimsumper og ⭐ stjernesirkler. Gå bort til en og trykk <span class="k">E</span>. Du får XP og kan komme på lista over de beste i klassen. Fiskene du fanger, havner i fiskeboka.</li>
  <li><strong>Me:</strong> Trykk <span class="k">Me</span> øverst for å se kortet ditt: innbyggeren, kjæledyret, rangen, rekordene i minispillene og fiskeboka. Kjæledyret ditt følger deg rundt på kartet.</li>
  <li><strong>Problemer:</strong> Hver innbygger har et problem. Du må finne en ting ute på kartet, eller snakke med en innbygger i en annen landsby. Trykk <span class="k">Problems</span> for å se hva du skal gjøre. Du får 75 XP for hvert løste problem.</li>
  <li><strong>Landsråd:</strong> Når alle i landsbyen er samlet inne i landsbyen, dukker det opp en knapp for å starte landsråd. Dere velger én rådsleder. Lederen foreslår hvordan landsbyen styres, venner, fiender og å ta land. Alle i landsbyen stemmer i 40 minutter, og forslaget vedtas når tre fjerdedeler sier ja.</li>
  <li><strong>Land:</strong> Alle landsbyer har et eget område ingen kan ta. Én gang i døgnet kan rådet foreslå å ta fritt land som grenser til deres. Har en annen landsby tatt land dere vil ha, kan dere be om det. Den landsbyen kan gi landet bort eller si nei, og da møtes landsbyene i en <strong>kulturkamp</strong>: alle svarer på gloser og regnestykker i 24 timer, og landsbyen med best snitt vinner. Giften i landet følger med. Flytter en landsby, får den bare standardområdet tilbake.</li>
  <li><strong>Giften:</strong> Den onde giften sprer seg fra de onde landsbyene. Løs gloseoppgaver og regnestykker for å rense den bort.</li>
  <li><strong>Snakke sammen:</strong> Står du nær en annen elev, trykker du <span class="k">T</span>. Du velger mellom ferdige setninger på engelsk. Du kan ikke skrive selv i spillet: alt du skriver, skriver du på Bidra-siden, og læreren godkjenner det først.</li>
  <li><strong>Duell:</strong> Møter du en annen elev, kan du utfordre hen til en gloseduell. Vinner du, får du XP.</li>
  <li><strong>XP og rang:</strong> XP tar deg opp en stige med 20 steg. De første stegene er vanskelige.</li>
  <li><strong>Artefakter:</strong> Tegn en ting på papir og skann den i fanen <span class="k">Artifact</span>. Du kan lage så mange du vil. Når læreren har godkjent den, ligger den i ryggsekken din (<span class="k">Backpack</span>) når du har høy nok rang.</li>
  <li><strong>Klanleksikon:</strong> Historien om verden, landsbyene og innbyggerne. Trykk <span class="k">Norsk</span> øverst for å lese det på norsk.</li>
</ul>

<h3>Hvis noe går galt</h3>
<table class="help-table">
  <thead><tr><th>Du ser dette</th><th>Gjør dette</th></tr></thead>
  <tbody>
    <tr><td>Du er logget ut / You are logged out.</td><td>Logg inn igjen med Feide. Teksten din er ikke borte.</td></tr>
    <tr><td>Teksten kan ikke lagres akkurat nå.</td><td>Trykk <span class="k">Send til læreren</span> før du lukker siden. Får du ikke sendt, spør læreren.</td></tr>
    <tr><td>Skriv et navn først.</td><td>Du har glemt navnet. Skriv det øverst i første del.</td></tr>
    <tr><td>Velg landsbyen din.</td><td>Velg landsbyen din i lista <strong>Landsbyen din</strong>.</td></tr>
    <tr><td>Ingen landsby har den koden.</td><td>Sjekk gruppekoden. Den har seks bokstaver og tall. Be den som startet landsbyen lese koden på nytt.</td></tr>
    <tr><td>Oversettelsen virker ikke akkurat nå.</td><td>Vent litt og prøv igjen. Teksten din er ikke borte. Går det ikke, velg <span class="k">English</span> eller spør læreren.</td></tr>
    <tr><td>Innsending er stengt akkurat nå.</td><td>Læreren har stengt for innsending. Teksten din er lagret. Vent til læreren sier fra.</td></tr>
    <tr><td>Du har allerede en landsby / en innbygger.</td><td>Alle har bare én av hver. Endre den du har under <strong>Mine innsendinger</strong>.</td></tr>
    <tr><td>Teksten min er borte!</td><td>Sjekk navnet øverst. Er det ditt eget? Har du sendt teksten, ligger den under <strong>Mine innsendinger</strong>. Har du ikke sendt den, kommer den tilbake når du åpner fanen igjen.</td></tr>
  </tbody>
</table>
<p class="muted">Står du fortsatt fast? Spør læreren.</p>`;

const TEACHER = `
<p class="help-lede">Kort om hvordan <strong>${SITE.title}</strong> fungerer for deg som lærer. Alt styres fra <strong>/admin.html</strong>.</p>

<h3>Slik går det til</h3>
<ol class="help-steps">
  <li><h4>Elevene skriver på Bidra</h4>
    <p>Vil du at en hel klasse skal flytte inn i en ferdig landsby (for eksempel <strong>Rom 11</strong> og <strong>Rom 12</strong>), lager du den i admin: <span class="k">Villages</span> → <span class="k">+ New village</span>, skriv navnet og klikk på kartet. Den er godkjent med en gang, og elevene velger den når de lager innbyggeren sin. De trenger ikke gruppekode.</p>
    <p>De logger inn med Feide. Én i gruppa starter landsbyen (vanlig eller skyggelandsby) og får en gruppekode. De andre blir med med koden. Hver elev lager <strong>én</strong> innbygger og er med i <strong>én</strong> landsby. De kan skrive på norsk, og teksten oversettes til engelsk med DeepL. Den norske originalteksten beholdes.</p></li>
  <li><h4>Du godkjenner</h4>
    <p>I admin ser du alle innsendinger. Godkjenner du en landsby eller innbygger, kommer den med i spillet. Elevene kan endre så lenge den venter. Bilder kan de legge til når som helst, også etter godkjenning, og de vises med en gang. Du kan slette bilder i admin. Du kan stenge og åpne for innsending.</p></li>
  <li><h4>Elevene spiller</h4>
    <p>Hver elev spiller som sin egen godkjente innbygger og starter inne i egen landsby. Kartet har sjø og fjell man kan svømme og klatre over. Innbyggerne har problemer elevene må løse, og elevene kan snakke med hverandre med ferdige setninger. Det er aldri mulig å skrive fritekst til andre i spillet.</p></li>
</ol>

<h3>Det du styrer i admin</h3>
<ul class="help-list">
  <li><strong>Endringer som venter:</strong> elevene kan endre innbyggeren sin når som helst. Ordene de trykker på, kjæledyret og figuren gjelder med en gang (det er ikke fritekst). Ny tekst i en godkjent innbygger venter på deg: Villagers viser hvor mange som venter, og i innbyggeren ser du «Changes waiting for you» med gammel og ny tekst side om side. Den gamle teksten står i spillet til du godkjenner.</li>
  <li><strong>Villages og Villagers:</strong> godkjenn, avvis, rediger, slett, tildel eier og se pictures. Med <span class="k">+ New village</span> lager du selv en landsby, for eksempel én for hvert klasserom.</li>
  <li><strong>Councils:</strong> se hva landsrådene har bestemt, og tøm et råd så elevene kan skrive det på nytt.</li>
  <li><strong>The poison:</strong> start, pause, steg nå, fart, skoletid (08:00 til 15:30 på skoledager) og hvor mange prosent av kartet som gir seier til de onde. <em>Reset</em> fjerner all gift. <em>Reset the land</em> setter alle landsbyer tilbake til bare hjemmeområdet og lukker åpne landkrav. Giften starter pauset.</li>
  <li><strong>Oppgavene</strong> som renser giften (gloser og regning): velg typer og endre ordlisten. Det følger med en ordliste på 100 ord for 1. til 7. trinn.</li>
  <li><strong>Artifacts:</strong> godkjenn tegnede artefakter og velg hvilken rang som låser dem opp i ryggsekken. Elevene kan lage så mange de vil.</li>
  <li><strong>Students:</strong> se XP og rang, og slett en elev (innbyggere og utkast slettes, gruppelandsbyer blir stående).</li>
</ul>

<h3>Regler og spillmekanikk</h3>
<ul class="help-list">
  <li><strong>Landsråd:</strong> alle i landsbyen må stå inne i landsbyen samtidig, og én starter rådet. Rådet er åpent i 40 minutter. Rådslederen foreslår endringer (styreform, gud, lover, venner, fiender, ny leder, å ta land). Alle stemmer, og det vedtas med tre fjerdedeler. Venner og fiender får beskjed. Fiender kan ikke besøke hverandre.</li>
  <li><strong>Land:</strong> hver landsby har et hjemmeområde ingen kan ta. Én gang i døgnet kan rådet ta fritt land som grenser til deres (5 ruter, eller 7 med mye skjold). Land en annen landsby har tatt, kan det spørres om. Lederen i den landsbyen svarer innen 24 timer. Ja flytter landet. Nei, eller ikke noe svar, gir kulturkamp i 24 timer der minst halvparten fra hver landsby må delta, og best snitt per spiller vinner. Uavgjort går til forsvareren. Giften følger med landet. Flytter en landsby på kartet, mister den landet den har tatt. De onde landsbyene kan ikke ta land, bare spre gift.</li>
  <li><strong>Bygge landsbyen:</strong> verden er nå omtrent ti ganger større. Elevene plukker ved, stein, mat og krystaller og gir dem til sin egen landsby. Landsbyen vokser i fem nivåer (leir, grend, landsby, by, storby), og nivået vises på kartet og inne i landsbyen. Serveren sjekker alt: høyst 40 ting per levering, 400 per elev per døgn, og 20 sekunder mellom hver. Man kan bare gi til landsbyen man bor i. Et mål øverst på skjermen og en pil forteller elevene hva de kan gjøre nå.</li>
  <li><strong>Verksteder:</strong> ved hver landsby står fire verksteder som åpner etter nivå: sagbruk og bakeri på nivå 2, steinhugger på nivå 3 og smie på nivå 4. De gjør råvarer om til planker, brød, murstein og verktøy, og nivå 3 til 5 krever disse tingene. Slik må elevene samarbeide i flere ledd, som i et byggespill.</li>
  <li><strong>Økonomi:</strong> elevene selger varer på markedet ved hver landsby for mynter og kjøper større kurv, løpestøvler, sjeldne møbler og krystaller. Verdensbanken gir rente på sparing og lån på opptil 100 mynter. Prisene følger hvor mye klassen har brukt den siste uka (inflasjon), og renta følger prisene. Grensene gjør at det aldri løper løpsk: prisene holder seg mellom 85 % og 150 %, renta mellom 1 % og 6 % i uka (lån 3 % mer), og et lån vokser aldri over 150. Alt regnes ut på serveren, og høyst 60 ting kan selges per elev per døgn. Fint å snakke om i samfunnsfag!</li>
  <li><strong>Eget hus:</strong> hver elev har et hus i sin egen landsby og kan male vegger og gulv og sette inn møbler på faste plasser. Alt er ferdige valg uten tekst, og huset vises bare for eleven selv. Møbler kjøpes med ting fra kurven.</li>
  <li><strong>Minispill:</strong> fem minispill på kartet (fisking, runer, minnespill, slimsump og stjerneløp). De gir XP, høyst 100 XP om dagen per spill, og elevene må vente noen sekunder mellom hver omgang. Lista over de beste viser bare innbyggernes navn.</li>
  <li><strong>XP og rang:</strong> 20 steg, bratt fra start. XP fås fra gloseduellene (30 per seier) og fra løste problemer (75). Tallene ligger i koden og er enkle å endre.</li>
  <li><strong>Klanleksikon:</strong> ${SITE.original ? 'biografier om innbyggerne, korte tekster om landsbyene og verdenshistorien skrives av Claude og oppdateres hver mandag cirka 08:10 av en planlagt oppgave, så lenge Claude-appen er åpen. Elevene kan lese det på norsk.</li>' : 'biografier om innbyggerne, korte tekster om landsbyene og verdenshistorien skrives av Claude. Det er valgfritt og settes opp med Claude Code (se KLANLEKSIKON.md i mappen). Elevene kan lese det på norsk.</li>'}
</ul>

<h3>Personvern</h3>
<ul class="help-list">
  <li>Elevenes navn vises aldri til andre elever. De kjenner hverandre bare på innbyggerens navn.</li>
  <li>Innlogging skjer med Feide. Alle data ligger i Supabase, og nettleseren leser ingenting direkte.</li>
  <li>Elevene må trykke <span class="k">Log out</span> på felles PC-er. Da logges de også ut av Feide.</li>
</ul>

<h3>Tips til første time</h3>
<ol class="help-list">
  <li>Gjør gruppene ferdige først: én starter landsbyen, resten blir med med koden.</li>
  <li>Godkjenn landsbyene før dere skriver innbyggerne.</li>
  <li>Start gjerne giften først når elevene har spilt en stund.</li>
</ol>`;

const ABOUT = `
${SITE.original ? `<p class="help-lede"><strong>${SITE.title}</strong> er et rollespill som er laget av elevene på <strong>${SITE.grade} ved ${SITE.school}</strong> i ${SITE.municipality}.</p>` : `<p class="help-lede"><strong>${SITE.title}</strong> er et rollespill der elevene på <strong>${SITE.grade} ved ${SITE.school}</strong> i ${SITE.municipality} har funnet på landsbyene og innbyggerne sine. Spillet er opprinnelig laget av Øyvind Nilsen Oksvold og elevene på 7. trinn ved Egge barneskole i Steinkjer.</p>`}
<p>Elevene har funnet på alt som finnes i spillet: landsbyene, innbyggerne, skyggelandsbyene, lovene og historiene. De har tegnet artefaktene og skrevet problemene innbyggerne sliter med. Klassen har også bestemt hvem som er venner og fiender, og hvem som tar land fra hvem.</p>
<p>Spillet er laget for å øve engelsk: elevene skriver, leser og snakker engelsk sammen, og lærer gloser mens de renser den onde giften fra kartet. Sammen samler de inn det landsbyene trenger, så landsbyene vokser fra en liten leir til en storby.</p>
<h3>Læringsmål nådd</h3>
<p>Spillet gir elevene arbeid med disse kompetansemålene i engelsk etter 7. trinn (LK20, ENG01-06). Målene er gjengitt med egne ord. Hvor godt hvert mål er nådd for hver elev, vurderer læreren.</p>
<table class="help-table"><thead><tr><th>Kompetansemål i engelsk, etter 7. trinn</th><th>Slik øver elevene i spillet</th><th>Dekning</th></tr></thead><tbody><tr><td>Bruke enkle strategier i språklæring og kommunikasjon</td><td>Klikk på et ord for å få oversettelse og opplesing. Elevene kan skrive på norsk og få teksten oversatt til engelsk.</td><td>Godt</td></tr><tr><td>Bruke digitale ressurser og ordbøker</td><td>Innebygd ordliste med 100 gloser for 1. til 7. trinn, oversettelse og opplesing, og Norsk-knappen i Klanleksikon.</td><td>Godt</td></tr><tr><td>Prøve ut ord, uttrykk og uttale i lek og rollespill</td><td>Hele spillet er et rollespill der hver elev spiller innbyggeren sin. Tekstene kan leses opp.</td><td>Godt</td></tr><tr><td>Lytte til og forstå ord og uttrykk</td><td>Innbyggernes svar og problemer er skrevet for elevene og kan leses opp.</td><td>Godt</td></tr><tr><td>Uttrykke seg forståelig med variert ordforråd og høflighetsuttrykk</td><td>Ferdige setninger som «Hello!», «How are you?», «Thank you!» og «Goodbye», og gloseduellene.</td><td>Godt</td></tr><tr><td>Starte, holde i gang og avslutte samtaler</td><td>Samtalene mellom elever på kartet og i landsbyen: hilse, spørre, svare og si farvel.</td><td>Godt</td></tr><tr><td>Se likheter mellom engelsk og andre språk</td><td>Norske og engelske ord side om side i gloser og oversettelser.</td><td>Delvis</td></tr><tr><td>Følge regler for rettskriving</td><td>Glose- og regneoppgavene sjekker stavemåten, og elevene får svar med en gang.</td><td>Godt</td></tr><tr><td>Lese og videreformidle innhold fra ulike tekster</td><td>Elevene leser problemene og må bringe svar mellom innbyggere. De leser også historien og biografiene i Klanleksikon.</td><td>Godt</td></tr><tr><td>Skrive sammenhengende tekster, også sammensatte, tilpasset mottaker</td><td>De skriver om landsbyen og innbyggeren sin, og lager tegninger og artefakter som hører til teksten.</td><td>Godt</td></tr><tr><td>Bearbeide egne tekster etter tilbakemelding</td><td>Elevene kan rette teksten til læreren har godkjent den. Læreren gir bare godkjent eller ikke godkjent i spillet, så tilbakemeldingen må gis muntlig.</td><td>Delvis</td></tr><tr><td>Utforske levemåter og tradisjoner, identitet og tilhørighet</td><td>Elevene finner på tradisjoner, mat, klær, lover og styreform for landsbyen sin og møter de andres. Landsbyene er oppdiktede, ikke virkelige samfunn.</td><td>Delvis</td></tr></tbody></table>
<p><strong>Også tverrfaglig:</strong> <em>Matematikk</em> (regnestykkene som renser giften), <em>samfunnsfag og demokrati og medborgerskap</em> (landsråd, avstemning med tre fjerdedels flertall, allianser og avtaler mellom landsbyer) og <em>digitale ferdigheter</em> (skrive, tegne, skanne og samarbeide på nett).</p>
<p class="muted"><a href="https://www.udir.no/lk20/eng01-06/kompetansemaal-og-vurdering/kv3" target="_blank" rel="noopener">Kompetansemålene hos Utdanningsdirektoratet</a></p>
<h3>Hvordan det er laget</h3>
${SITE.original ? '<p>Læreren har laget spillet sammen med elevene, og har fått hjelp av Claude (en AI fra Anthropic) til å skrive programmet og tekstene i Klanleksikonet. Elevenes egne tekster er det som bestemmer innholdet.</p>' : '<p>Spillet er laget av Øyvind Nilsen Oksvold sammen med elevene på 7. trinn ved Egge barneskole, med hjelp fra Claude (en AI fra Anthropic) til å skrive programmet og tekstene i Klanleksikonet. Elevenes egne tekster er det som bestemmer innholdet.</p>'}
<h3>Bygget med</h3>
<ul class="help-list">
  <li>Phaser for 2D-spillet, Supabase og Netlify for data og nettside.</li>
  <li>DeepL for oversettelse mellom norsk og engelsk.</li>
  <li>Figurer og byggesteiner fra Kenney (CC0).</li>
  <li>Grafikken i verden (bakken, trær, ressurser og landsbyene) er laget for prosjektet med en bildemodell fra fal.ai.</li>
  <li>Innlogging med Feide.</li>
</ul>
<p class="muted">${SITE.municipality} kommune · ${SITE.school}</p>`;

// A school without Feide logs in with codes: the texts about Feide are replaced.
function forLogin(html) {
  if (SITE.login !== 'code') return html;
  // Plain text swaps (no patterns): every piece is cut out between two known markers.
  const between = (text, start, end, replacement) => {
    const a = text.indexOf(start);
    if (a < 0) return text;
    const b = text.indexOf(end, a);
    return b < 0 ? text : text.slice(0, a) + replacement + text.slice(b + end.length);
  };
  let out = html;
  out = between(
    out,
    '<p>Trykk <span class="k">Log in with Feide</span>',
    '</p>',
    '<p>Skriv koden du har fått av læreren, for eksempel <span class="k">ABCD-EFGH</span>, og trykk <span class="k">Log in</span>. Du bruker den samme koden hver gang. Har du mistet den, spør læreren om en ny.</p>'
  );
  out = out.split('Logg inn igjen med Feide.').join('Logg inn igjen med koden din.');
  out = out.split(', så du også logges ut av Feide.').join('.');
  out = out.split('De logger inn med Feide.').join('De logger inn med koden de har fått fra klasselista (i admin).');
  out = out.split('Innlogging skjer med Feide. Alle data ligger i Supabase').join('Innlogging skjer med koder fra klasselista (bare en kode som ingen kan lese, lagres). Alle data ligger i Supabase');
  out = out.split(' Da logges de også ut av Feide.').join('');
  out = out.split('<li>Innlogging med Feide.</li>').join('<li>Innlogging med koder fra klasselista.</li>');
  out = out
    .split('<li><strong>Students:</strong>')
    .join('<li><strong>Class list:</strong> skriv navnene i klassen (ett navn på hver linje), så får hver elev en kode som vises bare den ene gangen. Skriv ut arket. Mistet en elev koden, trykker du <em>New code</em>. <em>Switch off</em> stenger en kode.</li>\n  <li><strong>Students:</strong>');
  return out;
}


const FEATURES = `
<p class="help-lede">Alt som finnes i <strong>${SITE.title}</strong>, samlet på ett sted. Elevene skaper innholdet, og spillet er rammen rundt.</p>

<h3>✍️ Elevene skaper verden (Bidra)</h3>
<ul class="help-list">
  <li><strong>Landsbyen:</strong> én i gruppa starter landsbyen og får en gruppekode, og de andre blir med. Dere skriver navn, historie, mat, klær, tradisjoner og hvor på kartet landsbyen ligger. Velg vanlig landsby eller skyggelandsby (de onde).</li>
  <li><strong>Styring på iPad og telefon:</strong> en stor styrespak nede til venstre (trykk hvor som helst i hjørnet, dra i alle retninger) og en stor E-knapp nede til høyre, bare på berøringsskjerm. ⛶ fyller skjermen uten at et sveip avslutter den.</li>
  <li><strong>Lagerkiste i landsbyen:</strong> inne i egen landsby står en kiste ved veien inn der elevene gir kurven sin. Knappen for å gi kurven er stor og tydelig.</li>
  <li><strong>Se hverandre:</strong> elevene ser de andre som er på samme sted (i verden eller i samme landsby). Den som er inne i huset sitt, står ved husdøra for de andre. «Online» viser hvor alle er.</li>
  <li><strong>Som app:</strong> legg spillet til på Hjem-skjermen (Safari: Del, Legg til på Hjem-skjerm), så åpnes det i full skjerm uten nettleserlinjer.</li>
  <li><strong>Steg for steg:</strong> landsbyen og innbyggeren lages ett lite steg om gangen, med store knapper og et kort over innbyggeren til slutt. Hele skjemaet finnes fortsatt for dem som vil skrive mer.</li>
  <li><strong>Landsby fra læreren:</strong> læreren kan lage en ferdig landsby (for eksempel Rom 11) som en klasse flytter inn i.</li>
  <li><strong>Innbyggeren:</strong> hver elev lager én innbygger med navn, alder, jobb, egenskaper, hva den elsker og er redd for, kjæledyr og en av 60 figurer. Innbyggeren kan endres når som helst.</li>
  <li><strong>Problemer:</strong> hver innbygger har et problem som andre elever kan løse i spillet.</li>
  <li><strong>Landsrådet:</strong> styreform, gud, lover, venner og fiender, valgt av elevene i landsbyen.</li>
  <li><strong>Artefakter:</strong> tegn på papir, skann med kamera, og tegningen havner i ryggsekken i spillet.</li>
  <li><strong>Bilder:</strong> elevene kan legge bilder til landsbyen og innbyggeren.</li>
  <li><strong>Norsk eller engelsk:</strong> skriv på norsk, og teksten oversettes til engelsk. Klikk på ord for oversettelse og opplesing.</li>
  <li><strong>Arbeidsark:</strong> de samme spørsmålene som utskrift, hvis klassen vil skrive på papir først.</li>
  <li><strong>Lagring:</strong> teksten lagres mens eleven skriver.</li>
</ul>

<h3>🗺️ Verden</h3>
<ul class="help-list">
  <li><strong>Stor verden:</strong> omtrent ti ganger større enn før, med kyster, skog, ørken, snødekte fjell og hav.</li>
  <li><strong>Veier</strong> mellom alle landsbyene, og man går fortere på dem.</li>
  <li><strong>Svømme og klatre:</strong> man kan krysse hav og fjell, men sakte.</li>
  <li><strong>Lite kart og stort kart (M):</strong> viser deg selv, landsbyene og målet ditt.</li>
  <li><strong>Veisteiner:</strong> reis rett til en landsby du har besøkt før.</li>
  <li><strong>Mål og pil:</strong> spillet sier hele tiden hva eleven kan gjøre nå, og en pil viser veien.</li>
  <li><strong>Velkomst</strong> i tre steg første gang man spiller.</li>
  <li><strong>Fullskjerm (F)</strong>, og spillet virker på mobil og nettbrett.</li>
</ul>

<h3>🏘️ Bygge landsbyen (som et byggespill)</h3>
<ul class="help-list">
  <li><strong>Samle:</strong> ved, stein, bær, fisk og krystaller i en kurv. Ting vokser ut igjen etter fire minutter.</li>
  <li><strong>Verksteder:</strong> sagbruk (ved blir planker), bakeri (mat blir brød), steinhugger (stein blir murstein) og smie (planker og krystall blir verktøy). De åpner når landsbyen vokser.</li>
  <li><strong>Gi til landsbyen</strong> ved porten. Landsbyen vokser i fem nivåer (leir, grend, landsby, by, storby) med nye bilder og stjerner.</li>
  <li><strong>Samarbeid:</strong> alle i landsbyen bygger sammen, og alle ser hvor stor landsbyen er.</li>
</ul>

<h3>🏠 Eget hus</h3>
<ul class="help-list">
  <li>Hver elev har et hus i sin egen landsby.</li>
  <li>Mal vegger (8 farger) og gulv (6 farger), gratis.</li>
  <li>16 møbler: noen koster ting fra kurven, og fire sjeldne kjøpes for mynter på markedet.</li>
</ul>

<h3>🪙 Økonomi</h3>
<ul class="help-list">
  <li><strong>Mynter:</strong> alle starter med 10. Man får mynter ved å selge ting på markedet, og ting fra verkstedene gir mest.</li>
  <li><strong>Markedet</strong> ved hver landsby selger større kurv, løpestøvler (raskere gange), sjeldne møbler og krystaller.</li>
  <li><strong>Verdensbanken</strong> midt i verden: spar og få rente, lån inntil 100 mynter og betal tilbake.</li>
  <li><strong>Inflasjon og rente:</strong> når klassen bruker mye penger, stiger prisene. Da setter banken opp renta, så det lønner seg å spare, og prisene går ned igjen.</li>
  <li><strong>Trygge grenser:</strong> prisene holder seg mellom 85 % og 150 % av normalt, renta mellom 1 % og 6 % i uka, og et lån vokser aldri over 150 mynter. Det man får for å selge, følger prisene.</li>
</ul>

<h3>🎮 Spill og utfordringer</h3>
<ul class="help-list">
  <li><strong>Fem minispill:</strong> fisking (med fiskebok), runesteiner, minnespill, slimsump og stjerneløp. De gir XP og topplister.</li>
  <li><strong>Problemer:</strong> finn ting på kartet eller snakk med innbyggere i andre landsbyer. Et løst problem gir 75 XP.</li>
  <li><strong>Gloseduell:</strong> utfordre en annen elev. Vinneren får XP.</li>
  <li><strong>Giften:</strong> den onde giften sprer seg fra skyggelandsbyene, og elevene renser den med gloser og regnestykker.</li>
  <li><strong>Land og kulturkamp:</strong> ta fritt land, be om land fra andre, og kjemp om det i en kulturkamp på 24 timer.</li>
  <li><strong>XP og rang:</strong> en stige med 20 steg.</li>
  <li><strong>Ryggsekken:</strong> godkjente artefakter låses opp etter rang.</li>
</ul>

<h3>💬 Sammen med andre</h3>
<ul class="help-list">
  <li><strong>Se hverandre:</strong> man ser andre elever i verden og i landsbyene.</li>
  <li><strong>Snakke (T):</strong> bare ferdige engelske setninger, aldri fritekst.</li>
  <li><strong>Landsråd i spillet:</strong> når alle er samlet, stemmer de i 40 minutter, og et forslag krever tre fjerdedeler.</li>
  <li><strong>Venner og fiender:</strong> fiender kan ikke besøke hverandre.</li>
  <li><strong>Online:</strong> viser hvor mange som er inne akkurat nå.</li>
</ul>

<h3>📚 Lese og se</h3>
<ul class="help-list">
  <li><strong>Klanleksikon:</strong> historien om verden, landsbyene og innbyggerne, også på norsk.</li>
  <li><strong>Galleri:</strong> bilder og tegninger fra klassen.</li>
  <li><strong>Skiltet i landsbyen:</strong> det elevene skrev om landsbyen, og landsrådets vedtak.</li>
  <li><strong>Hjelp (?)</strong> på alle sider: elevguide, lærerveiledning, om prosjektet og denne lista.</li>
</ul>

<h3>🧑‍🏫 For læreren (admin)</h3>
<ul class="help-list">
  <li>Godkjenne, avvise, redigere og slette landsbyer, innbyggere, bilder og artefakter.</li>
  <li>Se endringer som venter, med gammel og ny tekst side om side.</li>
  <li>Åpne og stenge innsending, og lage klasseliste med innloggingskoder.</li>
  <li>Styre giften: start, pause, fart, skoletid og når de onde vinner.</li>
  <li>Velge oppgavetyper og ordliste (100 gloser for 1. til 7. trinn følger med).</li>
  <li>Se landsrådene og nullstille dem, nullstille land, og se elevenes XP og rang.</li>
</ul>

<h3>🔒 Trygghet og personvern</h3>
<ul class="help-list">
  <li>Ingen fritekst mellom elever, og ingen språkmodell i spillet.</li>
  <li>Bare innhold læreren har godkjent, vises for andre.</li>
  <li>Elevenes navn vises aldri til andre elever.</li>
  <li>Serveren sjekker alt: leveringer, salg, kjøp, lån og grenser per dag.</li>
  <li>Feide-innlogging og passord på hele nettstedet.</li>
</ul>`;

const PAGES = {
  student: { title: 'Elevguide', text: 'Slik skriver du landsbyen og innbyggeren din, og slik spiller du.', icon: '📖', html: forLogin(STUDENT) },
  teacher: { title: 'Lærerveiledning', text: 'Hva du styrer, reglene i spillet og personvern.', icon: '🧭', html: forLogin(TEACHER) },
  features: { title: 'Alle funksjoner', text: 'Hele lista over alt som finnes i spillet.', icon: '🥪', html: FEATURES },
  about: { title: 'Om prosjektet', text: SITE.original ? `Et spill laget av elevene på ${SITE.grade} ved ${SITE.school}.` : `Et spill med landsbyene til elevene ved ${SITE.school}.`, icon: '🏰', html: forLogin(ABOUT) },
};

export function mountHelp() {
  if (document.getElementById('help-fab')) return;
  const fab = document.createElement('button');
  fab.id = 'help-fab';
  fab.type = 'button';
  fab.className = 'help-fab';
  fab.setAttribute('aria-label', 'Hjelp');
  fab.setAttribute('aria-haspopup', 'dialog');
  fab.innerHTML = '<span class="help-fab-ring" aria-hidden="true"></span><span class="help-fab-mark" aria-hidden="true">?</span>';
  const modal = document.createElement('div');
  modal.className = 'help-modal';
  modal.hidden = true;
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Hjelp');
  document.body.append(fab, modal);

  const close = () => {
    if (modal.hidden) return;
    modal.classList.remove('open');
    setTimeout(() => {
      modal.hidden = true;
      modal.innerHTML = '';
    }, 180);
    fab.focus();
  };

  const showMenu = () => {
    modal.innerHTML = `<div class="help-panel">
        <div class="help-head"><h2>Hjelp</h2><button type="button" class="small-btn" data-close>Lukk</button></div>
        <p class="muted">Hva vil du lese?</p>
        <div class="help-cards">${Object.entries(PAGES)
          .map(
            ([key, p], i) => `<button type="button" class="help-card" data-page="${key}" style="--i:${i}">
              <span class="help-card-icon" aria-hidden="true">${p.icon}</span>
              <span><strong>${p.title}</strong><br><span class="muted">${p.text}</span></span>
            </button>`
          )
          .join('')}</div>
      </div>`;
  };

  const showPage = (key) => {
    const p = PAGES[key];
    modal.innerHTML = `<div class="help-panel wide">
        <div class="help-head"><button type="button" class="small-btn" data-back>← Tilbake</button><h2>${p.title}</h2><button type="button" class="small-btn" data-close>Lukk</button></div>
        <div class="help-body">${p.html}</div>
      </div>`;
    modal.querySelector('.help-body').scrollTop = 0;
  };

  const open = () => {
    showMenu();
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('open'));
    modal.querySelector('[data-close]')?.focus();
  };

  fab.addEventListener('click', () => (modal.hidden ? open() : close()));
  modal.addEventListener('click', (e) => {
    if (e.target === modal || e.target.closest('[data-close]')) return close();
    if (e.target.closest('[data-back]')) return showMenu();
    const card = e.target.closest('[data-page]');
    if (card) showPage(card.dataset.page);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) close();
  });
}
