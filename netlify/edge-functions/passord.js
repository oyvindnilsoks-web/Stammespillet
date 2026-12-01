// Passord for hele nettstedet. Kjører på Netlify sin kant (Edge Function) før alle
// sider og API-kall, så passordet kan ikke omgås i nettleseren.
// Bare SHA-256 av passordet ligger her. Nytt passord: bytt PASSORD_SHA256
// (`node -e "console.log(require('crypto').createHash('sha256').update('NYTT').digest('hex'))"`).
// Alle som har logget inn med det gamle passordet, må da skrive det nye.

const PASSORD_SHA256 = '5cacc27b6dff50f0191f37f86f90139c36cbae42b893ee1430cb267272f2d406'
const KAKE = 'stamme_tilgang'
const SKJEMA_STI = '/_passord'
const VARIGHET_SEK = 60 * 60 * 24 * 180 // et halvt år

async function sha256(tekst) {
  const data = new TextEncoder().encode(tekst)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Kakeverdien er utledet av passord-hashen, så den slutter å virke når passordet byttes. */
function tilgangsnokkel() {
  return sha256('stammespillet-tilgang:' + PASSORD_SHA256)
}

function lesKake(request, navn) {
  const rad = request.headers.get('cookie') || ''
  for (const del of rad.split(';')) {
    const [k, ...v] = del.trim().split('=')
    if (k === navn) return v.join('=')
  }
  return null
}

/** Bare stier på samme nettsted (ikke //annet.no eller https://...). */
function tryggNeste(neste) {
  return typeof neste === 'string' && neste.startsWith('/') && !neste.startsWith('//') && !neste.startsWith('/\\') ? neste : '/'
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

function side(neste, feil) {
  const html = `<!doctype html>
<html lang="no">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Game of Tribes</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 16px;
    font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: #f3efe2;
    background: radial-gradient(circle at 30% 20%, #3d5a2a, #1b2614 60%, #10170c); }
  form { width: 100%; max-width: 360px; padding: 28px; border-radius: 18px; display: grid; gap: 14px;
    background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.14); box-shadow: 0 24px 60px -20px rgba(0,0,0,.7); }
  h1 { margin: 0; font-size: 1.6rem; letter-spacing: .02em; }
  p { margin: 0; color: #cfd8c2; }
  label { font-weight: 600; }
  input { width: 100%; padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(255,255,255,.25);
    background: rgba(0,0,0,.35); color: inherit; font: inherit; }
  button { padding: 12px; border: 0; border-radius: 10px; font: 700 1rem/1 inherit; cursor: pointer;
    background: #8fbf4a; color: #10170c; min-height: 44px; }
  .feil { color: #ffb4a8; font-weight: 600; }
</style>
</head>
<body>
<form method="post" action="${SKJEMA_STI}">
  <h1>Game of Tribes</h1>
  <p>Skriv passordet fra læreren din. <span lang="en">(Enter the password from your teacher.)</span></p>
  ${feil ? '<p class="feil" role="alert">Feil passord. Prøv igjen.</p>' : ''}
  <label for="passord">Passord</label>
  <input id="passord" name="passord" type="password" autocomplete="current-password" required autofocus>
  <input type="hidden" name="neste" value="${escapeHtml(neste)}">
  <button type="submit">Gå inn</button>
</form>
</body>
</html>`
  return new Response(html, {
    status: 401,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export default async function passord(request, context) {
  const url = new URL(request.url)
  const nokkel = await tilgangsnokkel()

  if (url.pathname === SKJEMA_STI) {
    if (request.method !== 'POST') return side('/', false)
    const skjema = await request.formData().catch(() => null)
    const neste = tryggNeste(skjema?.get('neste'))
    const forsok = String(skjema?.get('passord') ?? '')
    if ((await sha256(forsok)) !== PASSORD_SHA256) return side(neste, true)
    return new Response(null, {
      status: 303,
      headers: {
        location: neste,
        'set-cookie': `${KAKE}=${nokkel}; Path=/; Max-Age=${VARIGHET_SEK}; HttpOnly; Secure; SameSite=Lax`,
        'cache-control': 'no-store',
      },
    })
  }

  if (lesKake(request, KAKE) === nokkel) return context.next()
  return side(url.pathname + url.search, false)
}

export const config = { path: '/*' }
