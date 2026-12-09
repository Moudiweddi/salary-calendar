// auth.js: login, sign-up, password reset and security pages. v3.7
// Accounts live in Supabase Auth (cloud.js). The PIN is only a local shortcut that reopens an existing session.
const SK = 'salarySess', PK = 'salaryPinV1', FK = 'salaryAuthFail';
let BOX = 'msg', BTN = 'go', recovering = false;
const te = new TextEncoder(), $ = id => document.getElementById(id);
const b64 = u => btoa(String.fromCharCode(...u)), unb = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function hashOf(txt, salt) {
  const k = await crypto.subtle.importKey('raw', te.encode(txt), 'PBKDF2', false, ['deriveBits']);
  return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 150000 }, k, 256)));
}
const getPin = () => { try { return JSON.parse(localStorage.getItem(PK)); } catch (e) { return null; } };
const fails = () => { try { return JSON.parse(localStorage.getItem(FK)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } };
const lockLeft = () => Math.max(0, Math.ceil((fails().until - Date.now()) / 1000));
function addFail() { const f = fails(); f.n++; if (f.n >= 5) f.until = Date.now() + Math.min(300, 30 * (f.n - 4)) * 1000; try { localStorage.setItem(FK, JSON.stringify(f)); } catch (e) {} }
const clearFail = () => { try { localStorage.removeItem(FK); } catch (e) {} };
const val = id => ($(id) ? $(id).value : '');
const tooMany = () => t('Too many attempts. Try again in {s}s.', { s: lockLeft() });
const emailOk = e => /^\S+@\S+\.\S+$/.test(e.trim());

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
  try { sessionStorage.setItem(SK, '1'); } catch (e) {}
  err(t('Welcome! Opening your calendar…'), true);
  setTimeout(() => location.replace('index.html?v=3.7'), 350);
}

/* ----- page actions ----- */
async function doSignup() {
  const name = val('u').trim(), email = val('e').trim();
  const bad = !name ? t('Enter your name.') : !emailOk(email) ? t('Enter a valid email address.') : pwCheck();
  if (bad) return err(bad);
  const { data, error } = await cloud.signUp(email, val('p'), name);
  if (error) return err(error.message);
  if (!data.session) return err(t('Account created. Check your email to confirm it, then log in.'), true);
  enter();
}
async function doLogin() {
  if (lockLeft()) return err(tooMany());
  const email = val('u').trim();
  if (!emailOk(email)) return err(t('Enter a valid email address.'));
  const { error } = await cloud.signIn(email, val('p'));
  if (error) { addFail(); return err(lockLeft() ? tooMany() : t('Wrong email or password.')); }
  clearFail(); enter();
}
async function doPinLogin() {
  if (lockLeft()) return err(tooMany());
  const r = getPin();
  if (!r) return showPin(false);
  if (await hashOf('pin:' + val('pin'), unb(r.salt)) !== r.h) { addFail(); return err(lockLeft() ? tooMany() : t('Wrong PIN.')); }
  if (!(await cloud.session())) { showPin(false); return err(t('Your session has ended. Log in with your password.')); }
  clearFail(); enter();
}
function showPin(on) {
  $('pform').style.display = on ? '' : 'none'; $('aform').style.display = on ? 'none' : '';
  BOX = on ? 'msgp' : 'msg'; BTN = on ? 'gop' : 'go';
}
async function doRecover() {
  if (lockLeft()) return err(tooMany());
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
  if (lockLeft()) return err(tooMany());
  const bad = pwCheck(); if (bad) return err(bad);
  const s = await cloud.session();
  if (!s) return location.replace('login.html');
  const { error: e1 } = await cloud.signIn(s.user.email, val('cur'));
  if (e1) { addFail(); return err(lockLeft() ? tooMany() : t('Current password is wrong.')); }
  clearFail();
  const { error } = await cloud.setPassword(val('p'));
  if (error) return err(error.message);
  ['cur', 'p', 'p2'].forEach(i => $(i).value = ''); strength('');
  err(t('Password changed.'), true);
}
async function doPinSet() {
  const p = val('pin');
  if (!/^\d{4,6}$/.test(p)) return err(t('PIN must be 4 to 6 digits.'));
  if (p !== val('pin2')) return err(t('PINs do not match.'));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(PK, JSON.stringify({ salt: b64(salt), h: await hashOf('pin:' + p, salt) }));
  $('pin').value = $('pin2').value = ''; $('rmpin').style.display = '';
  BOX = 'msgp'; err(t('PIN saved.'), true);
}
function rmPin() { BOX = 'msgp'; try { localStorage.removeItem(PK); } catch (e) {} $('rmpin').style.display = 'none'; err(t('PIN removed.'), true); }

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
if (PAGE === 'login') {
  wire($('aform'), 'msg', 'go', doLogin);
  wire($('pform'), 'msgp', 'gop', doPinLogin);
  if (getPin()) { $('usepin').style.display = ''; showPin(true); }
}
else if (PAGE === 'signup') wire($('aform'), 'msg', 'go', doSignup);
else if (PAGE === 'recover') {
  wire($('aform'), 'msg', 'go', () => recovering ? doReset() : doRecover());
  if (location.hash.includes('type=recovery')) showNewPw();   // opened from the reset email link
  cloud.onRecovery(showNewPw);
}
else if (PAGE === 'security') {
  (async () => { if (!sessionStorage.getItem(SK) || !(await cloud.session())) location.replace('login.html'); })();
  wire($('aform'), 'msg', 'go', doChange);
  wire($('pform'), 'msgp', 'gop', doPinSet);
  if (getPin()) $('rmpin').style.display = '';
}

window.onLang = () => { document.querySelectorAll('.eye').forEach(b => { b.textContent = t('Show'); b.parentNode.querySelector('input').type = 'password'; }); };
applyLang();
