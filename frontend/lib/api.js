'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Chiamata all'API. Le richieste passano da /api (proxy di Next.js verso Express),
 * così il cookie httpOnly del login viaggia in automatico.
 */
const inFlight = new Map();

export function api(path, opts = {}) {
  if ((opts.method || 'GET') !== 'GET') return request(path, opts);
  // GET uguali partiti nello stesso momento (menu laterale + pagina): una sola richiesta al server
  if (!inFlight.has(path)) inFlight.set(path, request(path, opts).finally(() => inFlight.delete(path)));
  return inFlight.get(path);
}

// Il backend gratuito di Render si spegne dopo 15 minuti senza richieste e ci mette fino a un minuto
// a ripartire: nel frattempo il proxy risponde 502/503/504. Le richieste che si possono ripetere
// senza rischi (GET, login, /me) riprovano da sole invece di mostrare subito un errore.
const WAKE_STATUS = new Set([502, 503, 504]);
const WAKE_DELAYS = [2000, 3000, 5000, 8000, 10000, 12000, 15000, 15000]; // ~70 s in tutto
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let waking = 0;
function setWaking(on) {
  waking = Math.max(0, waking + (on ? 1 : -1));
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('api-waking', { detail: waking > 0 }));
}

/** Sveglia il server appena si apre una pagina, così è pronto quando serve davvero. */
export function wakeServer() {
  fetch('/api/health', { cache: 'no-store' }).catch(() => {});
}

async function request(path, { method = 'GET', body, retry } = {}) {
  const canRetry = retry ?? method === 'GET';
  let notified = false;
  try {
    for (let attempt = 0; ; attempt++) {
      let res = null;
      try {
        res = await fetch(`/api${path}`, {
          method,
          headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
          body: body !== undefined ? JSON.stringify(body) : undefined,
          credentials: 'same-origin',
          cache: 'no-store',
        });
      } catch {
        res = null; // rete assente o server irraggiungibile
      }
      const sleeping = !res || WAKE_STATUS.has(res.status);
      if (sleeping && canRetry && attempt < WAKE_DELAYS.length) {
        if (!notified) {
          notified = true;
          setWaking(true);
        }
        await sleep(WAKE_DELAYS[attempt]);
        continue;
      }
      if (!res) throw new ApiError(0, 'Connessione assente: controlla la rete e riprova');
      let data = null;
      try {
        data = await res.json();
      } catch {
        /* risposta senza JSON */
      }
      if (!res.ok) {
        if (res.status === 401 && path !== '/me' && !path.startsWith('/auth/') && typeof window !== 'undefined') {
          // sessione scaduta: i clienti tornano al loro accesso, il personale a quello del gestionale
          const here = window.location.pathname;
          window.location.href = path.startsWith('/cliente') ? `/accedi?next=${encodeURIComponent(here)}` : '/login';
        }
        throw new ApiError(
          res.status,
          data?.error || (res.status >= 500 ? 'Il server non risponde, riprova tra poco' : 'Richiesta non riuscita'),
        );
      }
      return data;
    }
  } finally {
    if (notified) setWaking(false);
  }
}

/**
 * Carica dati dall'API e, se indicato, li ricarica ogni `interval` ms (polling).
 * Il polling si ferma quando la scheda non è visibile.
 */
export function useApi(path, { interval = 0 } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(Boolean(path));
  const pathRef = useRef(path);
  pathRef.current = path;

  const reload = useCallback(async () => {
    const p = pathRef.current;
    if (!p) return null;
    try {
      const d = await api(p);
      if (pathRef.current === p) {
        setData(d);
        setError(null);
      }
      return d;
    } catch (e) {
      if (pathRef.current === p) setError(e);
      return null;
    } finally {
      if (pathRef.current === p) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!path) return undefined;
    setLoading(true);
    reload();
    if (!interval) return undefined;
    const id = setInterval(() => {
      if (!document.hidden) reload();
    }, interval);
    const onVis = () => !document.hidden && reload();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [path, interval, reload]);

  return { data, error, loading, reload, setData };
}
