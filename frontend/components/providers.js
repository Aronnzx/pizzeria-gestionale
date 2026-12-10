'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import Icon from './Icon';

/* ---------------- utente collegato ---------------- */
const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { user: u } = await api('/me');
      setUser(u);
      return u;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email, password) => {
    const { user: u } = await api('/auth/login', { method: 'POST', body: { email, password } });
    setUser(u);
    // i clienti hanno qualche dato in più in /me (consenso Pizza Personality)
    if (u.ruolo === 'CLIENTE') return (await refresh()) || u;
    return u;
  }, [refresh]);

  // registrazione di un nuovo cliente: entra subito con il nuovo account
  const register = useCallback(async (body) => {
    const { user: u } = await api('/auth/register', { method: 'POST', body });
    await refresh();
    return u;
  }, [refresh]);

  const logout = useCallback(async () => {
    const cliente = user?.ruolo === 'CLIENTE';
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      window.location.href = cliente ? '/' : '/login';
    }
  }, [user]);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refresh, isOwner: user?.ruolo === 'OWNER' }),
    [user, loading, login, register, logout, refresh],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

/* ---------------- avvisi a comparsa ---------------- */
const ToastCtx = createContext(() => {});

export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const seq = useRef(0);
  const show = useCallback((message, type = 'ok') => {
    const id = ++seq.current;
    setList((l) => [...l.slice(-2), { id, message, type }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), type === 'error' ? 5000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toasts" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`toast ${t.type === 'error' ? 'error' : ''}`} role={t.type === 'error' ? 'alert' : 'status'}>
            <Icon name={t.type === 'error' ? 'alert' : 'check'} size={20} stroke={2.4} />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
