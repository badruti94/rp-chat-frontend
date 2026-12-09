import axios from 'axios';

const envApiUrl = import.meta.env.VITE_API_URL;
export const baseURL =
  envApiUrl && envApiUrl.trim() !== '' ? envApiUrl : 'http://localhost:3000';

export const TOKEN_KEY = 'token';
export const REFRESH_KEY = 'refreshToken';
export const USER_KEY = 'user';

const api = axios.create({
  baseURL,
});

let refreshInProgress = null;

export function forceLogout() {
  [TOKEN_KEY, REFRESH_KEY, USER_KEY].forEach((key) => localStorage.removeItem(key));
  window.dispatchEvent(new Event('rp:logout'));
}

export function refreshAccessToken() {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return Promise.resolve(null);

  if (!refreshInProgress) {
    refreshInProgress = api
      .post('auth/refresh', { refreshToken })
      .then((res) => {
        const newToken = res.data?.data?.token;
        if (newToken) localStorage.setItem(TOKEN_KEY, newToken);

        const newRefreshToken = res.data?.data?.refreshToken;
        if (newRefreshToken) localStorage.setItem(REFRESH_KEY, newRefreshToken);

        return newToken || null;
      })
      .finally(() => {
        refreshInProgress = null;
      });
  }

  return refreshInProgress;
}

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    const errorData = error.response?.data;
    if (errorData && errorData.message == null && errorData.error?.message) {
      errorData.message = errorData.error.message;
    }

    const requestUrl = originalRequest?.url ?? '';
    const endpointAuth = /(^|\/)auth\/(login|refresh)$/.test(requestUrl);

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !endpointAuth
    ) {
      originalRequest._retry = true;

      try {
        const newToken = await refreshAccessToken();
        if (!newToken) throw error;

        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        forceLogout();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export default api;
