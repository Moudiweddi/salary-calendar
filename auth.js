// auth.js: login, sign-up, password reset and security pages. v3.9
// Accounts and data live in Supabase (cloud.js). Nothing about the account is kept on the phone.
let BOX = 'msg', BTN = 'go', recovering = false;
const $ = id => document.getElementById(id);
const val = id => ($(id) ? $(id).value : '');
const emailOk = e => /^\S+@\S+\.\S+$/.test(e.trim());
cloud.purgeLocal(AUTH_OLD_KEYS);

function eye(id, b) { const i = $(id), show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? t('Hide') : t('Show'); }
function strength(p) {
  let n = 0; if (p.length >= 6) n++; if (p.length >= 10) n++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) n++; if (/\d/.test(p)) n++; if (/[^A-Za-z0-9]/.test(p)) n++;
  const b = $('sb'); if (b) { b.style.width = (p ? Math.max(15, n * 20) : 0) + '%'; b.style.background = n <= 2 ? 'var(--bad)' : n <= 3 ? 'var(--warn)' : 'var(--ok)'; }
}
function err(msg, ok) {
  const m = $(BOX); m.textContent = msg; m.classList.toggle('okk', !!ok);
  if (!ok) { const c = $('acard'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
}
const busy = b => { const g = $(BTN); g.disabled = b; g.dataset.t = g.dataset.t || g.textContent; g.textContent = b ? t('Please wait…') : g.dataset.t; };
const pwCheck = () => val('p').length < 6 ? t('Password needs at least 6 characters.') : val('p') !== val('p2') ? t('Passwords do not match.') : '';
function enter() {
  try { sessionStorage.setItem('salarySess', '1'); } catch (e) {}
  err(t('Welcome! Opening your calendar…'), true);
  setTimeout(() => location.replace('index.html?v=3.9'), 350);
}

/* ----- page actions ----- */
async function doSignup() {
  const name = val('u').trim(), email = val('e').trim();
  const bad = !name ? t('Enter your name.') : !emailOk(email) ? t('Enter a valid email address.') : pwCheck();
  if (bad) return err(bad);
  cloud.setKeep(false); cloud.wipeSaved();   // a brand-new account starts with the stricter default
  const { data, error } = await cloud.signUp(email, val('p'), name);
  if (error) return err(error.message);
  if (!data.session) return err(t('Account created. Check your email to confirm it, then log in.'), true);
  enter();
}
async function doLogin() {
  const email = val('u').trim();
  if (!emailOk(email)) return err(t('Enter a valid email address.'));
  const want = !!($('keep') && $('keep').checked), was = cloud.keep();
  cloud.setKeep(want);                       // decides where the login is saved (this phone or this session only)
  const { error } = await cloud.signIn(email, val('p'));
  if (error) { cloud.setKeep(was); return err(t('Wrong email or password.')); }
  if (!want) cloud.wipeSaved();              // not keeping: remove any older saved login or data copy
  enter();
}
async function doRecover() {
  const email = val('u').trim();
  if (!emailOk(email)) return err(t('Enter a valid email address.'));
  const { error } = await cloud.sendReset(email);
  if (error) return err(error.message);
  err(t('If this email has an account, a reset link has been sent. Open it on this phone.'), true);
}
function showNewPw() {
  recovering = true;
  $('step1').style.display = 'none'; $('step2').style.display = 'block';
  $('at').textContent = t('Choose a new password'); $('as').textContent = t('Pick a new password for your account.');
  $('go').textContent = t('Save password');
}
async function doReset() {
  const bad = pwCheck(); if (bad) return err(bad);
  const { error } = await cloud.setPassword(val('p'));
  if (error) return err(error.message);
  enter();
}
async function doChange() {
  const bad = pwCheck(); if (bad) return err(bad);
  const s = await cloud.session();
  if (!s) return location.replace('login.html');
  const { error: e1 } = await cloud.signIn(s.user.email, val('cur'));
  if (e1) return err(t('Current password is wrong.'));
  const { error } = await cloud.setPassword(val('p'));
  if (error) return err(error.message);
  ['cur', 'p', 'p2'].forEach(i => $(i).value = ''); strength('');
  err(t('Password changed.'), true);
}

/* ----- wiring: each page says what it is with <body data-page="..."> ----- */
const PAGE = document.body.dataset.page;
function wire(form, box, btn, fn) {
  form.addEventListener('submit', async ev => {
    ev.preventDefault(); BOX = box; BTN = btn;
    if (!(window.crypto && crypto.subtle)) return err(t('This browser cannot secure passwords here. Open the app over https.'));
    busy(true);
    try { await fn(); } catch (e) { err(t('Something went wrong. Try again.')); }
    busy(false);
  });
}
if (PAGE === 'login') { wire($('aform'), 'msg', 'go', doLogin); if ($('keep')) $('keep').checked = cloud.keep(); }
else if (PAGE === 'signup') wire($('aform'), 'msg', 'go', doSignup);
else if (PAGE === 'recover') {
  wire($('aform'), 'msg', 'go', () => recovering ? doReset() : doRecover());
  if (location.hash.includes('type=recovery')) showNewPw();   // opened from the reset email link
  cloud.onRecovery(showNewPw);
}
else if (PAGE === 'security') {
  (async () => { if (!sessionStorage.getItem('salarySess') || !(await cloud.session())) location.replace('login.html'); })();
  wire($('aform'), 'msg', 'go', doChange);
}

window.onLang = () => { document.querySelectorAll('.eye').forEach(b => { b.textContent = t('Show'); b.parentNode.querySelector('input').type = 'password'; }); };
applyLang();
