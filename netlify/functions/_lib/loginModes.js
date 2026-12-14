// Which ways of logging in are switched on. Feide is the main way in; the
// site has no shared password in front of it.
function feideEnabled() {
  return Boolean(process.env.FEIDE_ISSUER && process.env.FEIDE_CLIENT_ID);
}

// Typing a name gives no protection at all, so it is off once Feide is set up.
// ALLOW_NAME_LOGIN=true turns it on anyway, =false always turns it off.
function nameLoginEnabled() {
  const flag = process.env.ALLOW_NAME_LOGIN;
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return !feideEnabled();
}

module.exports = { feideEnabled, nameLoginEnabled };
