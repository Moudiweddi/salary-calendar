// cloud.js: connection to Supabase (accounts + cloud copy of the salary data). v3.9
// Loaded after the Supabase library. The key below is the PUBLIC (publishable) key; row-level security protects the data.
const SUPABASE_URL = 'https://pwwcptdwdnxbspnfznqk.supabase.co';
const SUPABASE_KEY = 'sb_publishable_mu_xlTvrzZ3yL5xSBuAORg_8ZPwd03o';

// v3.9 "Keep me signed in on this phone".
//   ON : login and a copy of your data live in localStorage, so they survive closing the app (works offline).
//   OFF: they live in sessionStorage and disappear when the app is closed (the stricter behaviour of v3.8).
const KEEP_KEY = 'salaryKeep', LOCAL_KEY = 'salaryLocalV2', AUTH_KEY = 'salary-auth';
const _keepOn = () => { try { return localStorage.getItem(KEEP_KEY) === '1'; } catch (e) { return false; } };
const _store = () => _keepOn() ? localStorage : sessionStorage;
const authStorage = {
  getItem: k => { try { return _store().getItem(k); } catch (e) { return null; } },
  setItem: (k, v) => { try { _store().setItem(k, v); } catch (e) {} },
  removeItem: k => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }
};
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: AUTH_KEY, storage: authStorage }
});

// older versions kept data and PIN on the phone; remove those leftovers
const OLD_KEYS = ['salaryCalV1', 'salaryCloudMeta', 'salaryPinV1', 'salaryAuthFail', 'salaryAuthV1', 'salaryOwner'];
const AUTH_OLD_KEYS = ['salaryPinV1', 'salaryAuthFail', 'salaryAuthV1'];   // safe on login pages (salaryCalV1 is migrated by the app first)
const cloud = {
  purgeLocal(keys = OLD_KEYS) { keys.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} }); },
  async session() {
    const { data } = await sb.auth.getSession();
    return data.session || null;
  },
  // Like session(), but when this phone keeps you signed in and there is no connection, the saved login is trusted
  // so the app can open offline. Returns { user, offline } or null.
  async sessionOrCached() {
    const saved = () => {
      if (!_keepOn()) return null;
      try { const s = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); return s && s.user && s.user.id ? { user: s.user, offline: true } : null; } catch (e) { return null; }
    };
    // no connection: do not wait for a token refresh (the library would keep retrying for about 30 seconds)
    if (!navigator.onLine) { const s = saved(); if (s) return s; }
    const slow = new Promise(res => setTimeout(() => res({ data: { session: null }, error: { message: 'network timeout' } }), 6000));
    const { data, error } = await Promise.race([sb.auth.getSession(), slow]);
    if (data && data.session) return { user: data.session.user, offline: false };
    const netProblem = !navigator.onLine || (error && (error.name === 'AuthRetryableFetchError' || /fetch|network/i.test(error.message || '')));
    return netProblem ? saved() : null;
  },
  keep() { return _keepOn(); },
  setKeep(on) { try { on ? localStorage.setItem(KEEP_KEY, '1') : localStorage.removeItem(KEEP_KEY); } catch (e) {} },
  // forget the saved login and the saved data copy in localStorage (used when you log in WITHOUT keep-signed-in)
  wipeSaved() {
    try { Object.keys(localStorage).filter(k => k.startsWith(AUTH_KEY) || k === LOCAL_KEY).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  },
  // log out: remove login, data copy and the keep-signed-in choice from this phone
  wipeDevice() {
    [localStorage, sessionStorage].forEach(st => {
      try { Object.keys(st).filter(k => k.startsWith(AUTH_KEY) || k === LOCAL_KEY || k === KEEP_KEY).forEach(k => st.removeItem(k)); } catch (e) {}
    });
  },
  // copy of the salary data on this phone: { uid, data, base (cloud version it was based on), dirty (not uploaded yet) }
  local: {
    load(uid) {
      try { const o = JSON.parse(_store().getItem(LOCAL_KEY) || 'null'); return o && o.uid === uid && o.data ? o : null; } catch (e) { return null; }
    },
    save(uid, data, base, dirty) {
      try { _store().setItem(LOCAL_KEY, JSON.stringify({ uid, data, base: base || 0, dirty: !!dirty, at: Date.now() })); } catch (e) {}
    }
  },
  signUp(email, password, name) {
    return sb.auth.signUp({ email, password, options: { data: { name } } });
  },
  signIn(email, password) {
    return sb.auth.signInWithPassword({ email, password });
  },
  async signOut() {
    try { await sb.auth.signOut(); } catch (e) {}
    cloud.wipeDevice();      // works even when there is no internet
  },
  sendReset(email) {
    return sb.auth.resetPasswordForEmail(email, { redirectTo: new URL('recover.html', location.href).href });
  },
  setPassword(password) {
    return sb.auth.updateUser({ password });
  },
  onRecovery(fn) {
    sb.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') fn(); });
  },
  // returns { row: {payload, version} | null } or { error }
  async load(uid) {
    const r = await sb.from('salary_data').select('payload,version').eq('user_id', uid).maybeSingle();
    return r.error ? { error: r.error } : { row: r.data };
  },
  // base = version this phone last synced (0 = no cloud row yet).
  // Returns { version } on success, { conflict: true } if another phone saved first, or { error }.
  async save(uid, payload, base) {
    if (base === 0) {
      const r = await sb.from('salary_data').insert({ user_id: uid, payload, version: 1 });
      if (r.error) return r.error.code === '23505' ? { conflict: true } : { error: r.error };
      return { version: 1 };
    }
    const r = await sb.from('salary_data')
      .update({ payload, version: base + 1, updated_at: new Date().toISOString() })
      .eq('user_id', uid).eq('version', base).select('version');
    if (r.error) return { error: r.error };
    if (!r.data || !r.data.length) return { conflict: true };
    return { version: base + 1 };
  }
};
