const TOKEN_KEY = 'rp.token';
const REFRESH_KEY = 'rp.refresh';
const USER_KEY = 'rp.user';

let refreshPromise = null;

export const auth = {
  token: () => localStorage.getItem(TOKEN_KEY),
  refreshToken: () => localStorage.getItem(REFRESH_KEY),
  user: () => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY)) || null;
    } catch {
      return null;
    }
  },
  save(data) {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(REFRESH_KEY, data.refreshToken);
    localStorage.setItem(
      USER_KEY,
      JSON.stringify({
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role,
      }),
    );
  },
  clear() {
    [TOKEN_KEY, REFRESH_KEY, USER_KEY].forEach((k) => localStorage.removeItem(k));
  },
};

export function authHeader() {
  const token = auth.token();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function refreshAccessToken() {
  const refreshToken = auth.refreshToken();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch('/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        const token = data?.data?.token;
        if (token) localStorage.setItem(TOKEN_KEY, token);

        const newRefreshToken = data?.data?.refreshToken;
        if (newRefreshToken) localStorage.setItem(REFRESH_KEY, newRefreshToken);

        return token || null;
      } catch {
        return null;
      }
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

export async function renewToken() {
  return refreshAccessToken();
}

export async function api(method, path, body, { retry = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  Object.assign(headers, authHeader());

  const res = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (res.status === 401 && retry && auth.refreshToken()) {
    const newToken = await refreshAccessToken();
    if (newToken) return api(method, path, body, { retry: false });
    auth.clear();
    window.dispatchEvent(new Event('rp:logout'));
  }

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const msg =
      data?.error?.message || data?.message || text || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}