import api, { TOKEN_KEY, USER_KEY } from './api';

export const STAFF_ROLES = ['admin', 'treasurer', 'viewer'];

export const authService = {
  async login(email: string, password: string) {
    const res = await api.post('/api/auth/login', { email, password });
    return res.data.data;
  },
  async me() {
    const res = await api.get('/api/auth/me');
    return res.data.data.user;
  },
  async demoCredentials() {
    const res = await api.get('/api/auth/demo-credentials');
    return res.data.data as any[];
  },
  save(token: string, user: any) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  stored() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },
  token() {
    return localStorage.getItem(TOKEN_KEY);
  },
};
