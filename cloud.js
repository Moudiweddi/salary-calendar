// cloud.js: connection to Supabase (accounts, cloud copy and local copy of the salary data). v3.10
// Loaded after the Supabase library. The key below is the PUBLIC (publishable) key; row-level security protects the data.
const SUPABASE_URL = 'https://pwwcptdwdnxbspnfznqk.supabase.co';
const SUPABASE_KEY = 'sb_publishable_mu_xlTvrzZ3yL5xSBuAORg_8ZPwd03o';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'salary-auth', storage: window.sessionStorage }
});

// older versions kept data and PIN on the phone; remove those leftovers
const OLD_KEYS = ['salaryCalV1', 'salaryCloudMeta', 'salaryPinV1', 'salaryAuthFail', 'salaryAuthV1', 'salaryOwner'];
const AUTH_OLD_KEYS = ['salaryPinV1', 'salaryAuthFail', 'salaryAuthV1'];   // safe on login pages (salaryCalV1 is migrated by the app first)
const cloud = {
  purgeLocal(keys = OLD_KEYS) { keys.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} }); },

  // local copy of the data on this phone, one per account (used when there is no internet)
  cacheLoad(uid) {
    try { return JSON.parse(localStorage.getItem('salaryCache:' + uid) || 'null'); } catch (e) { return null; }
  },
  cacheSave(uid, obj) {
    try { localStorage.setItem('salaryCache:' + uid, JSON.stringify(obj)); } catch (e) {}
  },
  cacheClearAll() {
    try { Object.keys(localStorage).filter(k => k.startsWith('salaryCache:')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  },

  async session() {
    const { data } = await sb.auth.getSession();
    return data.session || null;
  },
  signUp(email, password, name) {
    return sb.auth.signUp({ email, password, options: { data: { name } } });
  },
  signIn(email, password) {
    return sb.auth.signInWithPassword({ email, password });
  },
  async signOut() {
    await sb.auth.signOut();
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
