import React, { createContext, useContext, useEffect, useState } from 'react';
import { AuthUser, login as apiLogin, logout as apiLogout, onAuthChange, register as apiRegister, restoreSession } from '../api';

interface AuthCtx {
  user: AuthUser | null;
  ready: boolean;
  login: typeof apiLogin;
  register: typeof apiRegister;
  logout: () => Promise<void>;
}
const Ctx = createContext<AuthCtx | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const off = onAuthChange(setUser);
    restoreSession().then(u => { if (u) setUser(u); }).finally(() => setReady(true));
    return off;
  }, []);
  return <Ctx.Provider value={{ user, ready, login: apiLogin, register: apiRegister, logout: apiLogout }}>{children}</Ctx.Provider>;
};

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
};
