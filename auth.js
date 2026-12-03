import { CONFIG } from './config.js?v=21';
const KEY = 'daktent-supabase-session';
const base = CONFIG.supabaseUrl.replace(/\/$/, '');
function save(session) {
  if (session) {
    localStorage.setItem(KEY, JSON.stringify(session));
    localStorage.setItem('sb-token', session.access_token);
  } else {
    localStorage.removeItem(KEY);
    localStorage.removeItem('sb-token');
  }
}
async function call(path, body) {
  const response = await fetch(base + '/auth/v1/' + path, {
    method: 'POST',
    headers: { apikey: CONFIG.supabasePublishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error_description || data.msg || data.message || 'Aanmelden mislukt');
    error.status = response.status;
    throw error;
  }
  return data;
}
let refreshing;
export const auth = {
  configured: () => Boolean(CONFIG.supabaseUrl && CONFIG.supabasePublishableKey),
  session() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); }
    catch { return null; }
  },
  async signIn(email, password) {
    const session = await call('token?grant_type=password', { email, password });
    save(session);
    return session;
  },
  async refresh() {
    const session = this.session();
    if (!session?.refresh_token) return null;
    if (session.expires_at * 1000 > Date.now() + 60000) return session;
    if (refreshing?.token === session.refresh_token) return refreshing.promise;
    const entry = { token: session.refresh_token };
    entry.promise = (async () => {
      try {
        const next = await call('token?grant_type=refresh_token', { refresh_token: entry.token });
        if (this.session()?.refresh_token !== entry.token) return null;
        if (!next?.refresh_token) throw new Error('Sessie vernieuwen mislukt');
        save(next);
        return next;
      } catch (error) {
        if (this.session()?.refresh_token !== entry.token) return null;
        if ([400, 401, 403, 422].includes(error.status)) { save(null); return null; }
        throw error;
      } finally {
        if (refreshing === entry) refreshing = null;
      }
    })();
    refreshing = entry;
    return entry.promise;
  },
  signOut() {
    const session = this.session();
    save(null);
    if (session?.access_token && navigator.onLine !== false) {
      fetch(base + '/auth/v1/logout', { method: 'POST', keepalive: true,
        headers: { apikey: CONFIG.supabasePublishableKey, Authorization: 'Bearer ' + session.access_token }
      }).catch(() => {});
    }
  },
  save
};
