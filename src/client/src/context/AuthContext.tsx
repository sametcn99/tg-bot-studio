import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Alert,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch, getToken, setToken } from '../services/api';
import { getOperatorWebApp } from '../telegram/operator-webapp';

/**
 * Authentication context value.
 * @interface AuthContextValue
 * @property {boolean} authenticated - Whether a session is active.
 * @property {boolean} checking - Boot-time session validation in flight.
 * @property {(masterKey: string) => Promise<void>} login - Exchanges the master key for a session.
 * @property {() => void} logout - Revokes the session locally and remotely.
 */
interface AuthContextValue {
  authenticated: boolean;
  checking: boolean;
  login: (masterKey: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  authenticated: false,
  checking: true,
  login: async () => undefined,
  logout: () => undefined,
});

/**
 * Provides dashboard session state and actions to the app tree. The JWT is
 * kept in memory only (the server also sets an HttpOnly session cookie), so
 * after a reload the session is re-validated against `/api/auth/me` — the
 * cookie authenticates that check, and a 401 means signed out.
 * @param {object} props - Component props.
 * @param {React.ReactNode} props.children - Wrapped application tree.
 * @returns {React.ReactElement} The provider element.
 */
export function AuthProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [authenticated, setAuthenticated] = useState<boolean>(Boolean(getToken()));
  const { t } = useTranslation();
  const [expired, setExpired] = useState(false);
  const [key, setKey] = useState('');
  const [rejected, setRejected] = useState(false);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!authenticated) return;
    const expire = () => setExpired(true);
    window.addEventListener('studio-session-expired', expire);
    return () => window.removeEventListener('studio-session-expired', expire);
  }, [authenticated]);
  const [checking, setChecking] = useState<boolean>(!getToken());

  useEffect(() => {
    if (getToken()) {
      // Bearer token already restored in memory this session; no /me needed.
      setChecking(false);
      return;
    }
    let cancelled = false;
    const telegram = getOperatorWebApp();
    const launchedFromOperatorBot =
      new URLSearchParams(window.location.search).get('tg_admin') === '1';

    const restoreSession = async (): Promise<void> => {
      try {
        if (launchedFromOperatorBot) {
          // A Telegram launch MUST authenticate the currently signed user,
          // even if a cookie for another Studio session already exists.
          if (!telegram?.initData) throw new Error('Missing signed Telegram launch');
          await apiFetch<{ authenticated: boolean }>('/api/auth/telegram-login', {
            method: 'POST',
            headers: { 'X-Telegram-Init-Data': telegram.initData },
          });
          if (!cancelled) {
            setToken(null);
            setAuthenticated(true);
          }
          return;
        }
        await apiFetch('/api/auth/me');
        if (!cancelled) setAuthenticated(true);
      } catch {
        if (!cancelled) {
          setToken(null);
          setAuthenticated(false);
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    };
    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (masterKey: string) => {
    const result = await apiFetch<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ masterKey }),
    });
    setToken(result.token);
    setAuthenticated(true);
  }, []);

  const logout = useCallback(() => {
    void apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setToken(null);
    setAuthenticated(false);
    for (const key of Object.keys(sessionStorage))
      if (
        key.startsWith('studio-delivery/') ||
        key.startsWith('studio-support-drafts/') ||
        key.startsWith('studio-group-draft/')
      )
        sessionStorage.removeItem(key);
    window.location.href = '/login';
  }, []);

  const value = useMemo(
    () => ({ authenticated, checking, login, logout }),
    [authenticated, checking, login, logout],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <Dialog open={authenticated && expired} aria-labelledby="reauth-title">
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending) return;
            setPending(true);
            try {
              await login(key);
              setExpired(false);
              setKey('');
              setRejected(false);
            } catch {
              setRejected(true);
            } finally {
              setPending(false);
            }
          }}
        >
          <DialogTitle id="reauth-title">{t('errors.SESSION_EXPIRED')}</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              type="password"
              label={t('ux.adminKey')}
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            {rejected && <Alert severity="error">{t('ux.tryKey')}</Alert>}
          </DialogContent>
          <DialogActions>
            <Button type="submit" disabled={!key || pending}>
              {t('ux.reauth')}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </AuthContext.Provider>
  );
}

/**
 * Accesses the authentication context.
 * @returns {AuthContextValue} Session state and actions.
 */
export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
