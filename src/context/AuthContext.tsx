import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { authService } from '../services/authService';

type AuthState = {
  user: any;
  loading: boolean;
  login: (email: string, password: string) => Promise<any>;
  accept: (token: string, user: any) => void;
  logout: () => void;
  can: (...roles: string[]) => boolean;
};

const AuthContext = createContext<AuthState>(null as any);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<any>(authService.stored());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const boot = async () => {
      if (!authService.token()) {
        if (alive) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      try {
        const u = await authService.me();
        if (alive) setUser(u);
      } catch {
        authService.clear();
        if (alive) setUser(null);
      } finally {
        if (alive) setLoading(false);
      }
    };
    boot();
    return () => {
      alive = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    const { token, user: u } = await authService.login(email, password);
    return { token, user: u };
  };

  // The login page calls this after it has checked the role belongs to staff
  const accept = (token: string, u: any) => {
    authService.save(token, u);
    setUser(u);
  };

  const logout = () => {
    authService.clear();
    setUser(null);
  };

  const can = (...roles: string[]) => !!user && roles.includes(user.role);

  return <AuthContext.Provider value={{ user, loading, login, accept, logout, can }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
