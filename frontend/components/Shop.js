/* eslint-disable @next/next/no-img-element */
'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icon, { Logo } from './Icon';
import { useAuth } from './providers';
import { Modal, Stepper } from './ui';
import { DAYS_FULL, categoryIcon, homeFor, money } from '@/lib/format';

/* ---------------- carrello del cliente (resta nel telefono, anche senza login) ---------------- */
const CART_KEY = 'carrello-v1';
const TABLE_KEY = 'tavolo-codice';
const CartCtx = createContext(null);

const read = (k, fallback) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k, v) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* archiviazione non disponibile (navigazione privata): il carrello resta in memoria */
  }
};

export function CartProvider({ children }) {
  // righe: { [productId]: { id, nome, prezzo, immagine, q, note } }
  const [lines, setLines] = useState({});
  const [codice, setCodiceState] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLines(read(CART_KEY, {}));
    setCodiceState(read(TABLE_KEY, null));
    setReady(true);
  }, []);

  const update = useCallback((fn) => {
    setLines((prev) => {
      const next = fn(prev);
      write(CART_KEY, next);
      return next;
    });
  }, []);

  const add = useCallback(
    (p, q = 1) =>
      update((prev) => {
        const cur = prev[p.id];
        const qty = Math.min(20, (cur?.q || 0) + q);
        return { ...prev, [p.id]: { id: p.id, nome: p.nome, prezzo: Number(p.prezzo), immagine: p.immagine || '', note: cur?.note || '', q: qty } };
      }),
    [update],
  );
  const setQty = useCallback(
    (id, q) =>
      update((prev) => {
        const next = { ...prev };
        if (q <= 0) delete next[id];
        else if (next[id]) next[id] = { ...next[id], q: Math.min(20, q) };
        return next;
      }),
    [update],
  );
  const setNote = useCallback((id, note) => update((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], note } } : prev)), [update]);
  const clear = useCallback(() => update(() => ({})), [update]);
  const setCodice = useCallback((c) => {
    setCodiceState(c);
    write(TABLE_KEY, c);
  }, []);

  const value = useMemo(() => {
    const list = Object.values(lines).filter((l) => l.q > 0);
    return {
      ready,
      lines,
      list,
      count: list.reduce((s, l) => s + l.q, 0),
      total: Math.round(list.reduce((s, l) => s + l.q * l.prezzo, 0) * 100) / 100,
      add,
      setQty,
      setNote,
      clear,
      codice,
      setCodice,
    };
  }, [ready, lines, add, setQty, setNote, clear, codice, setCodice]);
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

export const useCart = () => useContext(CartCtx);

/* ---------------- intestazione delle pagine pubbliche ---------------- */
export function PublicHeader({ nome = 'Pizzeria', transparent = false }) {
  const { user, logout } = useAuth();
  const [first, ...rest] = nome.split(' ');
  return (
    <header className={`pub-top ${transparent ? 'clear' : ''}`}>
      <Link href="/" className="pub-brand" aria-label={`${nome}: pagina iniziale`}>
        <Logo width={42} />
        <span>
          <b>{first}</b>
          {rest.length > 0 && <b>{rest.join(' ')}</b>}
        </span>
      </Link>
      <nav className="pub-nav" aria-label="Area clienti">
        {user?.ruolo === 'CLIENTE' ? (
          <>
            <Link className="pub-link" href="/ordina"><Icon name="table" size={18} /> <span>Il mio tavolo</span></Link>
            <button className="pub-link" onClick={logout} aria-label={`Esci (${user.nome})`}><Icon name="logout" size={18} /> <span>Esci</span></button>
          </>
        ) : user ? (
          <Link className="pub-cta" href={homeFor(user)}><Icon name="grid" size={18} /> Gestionale</Link>
        ) : (
          <>
            <Link className="pub-link" href="/accedi"><Icon name="user" size={18} /> <span>Accedi</span></Link>
            <Link className="pub-cta" href="/registrati">Registrati</Link>
          </>
        )}
      </nav>
    </header>
  );
}

/* ---------------- piè di pagina delle pagine pubbliche ---------------- */
export function PublicFooter({ nome = 'Pizzeria Il Forno', locale }) {
  const { user } = useAuth();
  return (
    <footer className="pub-footer">
      <div>
        <b>{nome}</b>
        {locale && <span>Aperto {locale.orarioApertura}–{locale.orarioChiusura}{locale.giornoChiusura >= 0 ? ` · chiuso il ${DAYS_FULL[locale.giornoChiusura].toLowerCase()}` : ''}</span>}
      </div>
      <nav className="pub-footer-links" aria-label="Collegamenti">
        <Link href="/#menu">Menù</Link>
        <Link href="/come-funziona">Come funziona</Link>
        {user?.ruolo === 'CLIENTE' ? <Link href="/ordina">Il mio tavolo</Link> : !user && <Link href="/registrati">Crea un account</Link>}
        <Link href="/privacy">Privacy</Link>
        <Link href="/termini">Termini e condizioni</Link>
        <Link href="/login"><Icon name="lock" size={15} /> Area personale</Link>
      </nav>
    </footer>
  );
}

/* ---------------- foto del piatto (o segnaposto elegante se manca) ---------------- */
export function DishPhoto({ p, categoria }) {
  const [broken, setBroken] = useState(false);
  if (p.immagine && !broken) return <img src={p.immagine} alt="" loading="lazy" onError={() => setBroken(true)} />;
  return (
    <span className="pub-ph" aria-hidden="true">
      <Icon name={categoryIcon(categoria)} size={44} stroke={1.4} />
    </span>
  );
}

/* ---------------- menù a schede con categorie fisse in alto ---------------- */
export function MenuBrowser({ categories, canAdd = true, topOffset = 64 }) {
  const cart = useCart();
  const [active, setActive] = useState(categories[0]?.id);
  const [query, setQuery] = useState('');
  const tabsRef = useRef(null);

  // evidenzia la categoria che si sta guardando
  useEffect(() => {
    const secs = categories.map((c) => document.getElementById(`cat-${c.id}`)).filter(Boolean);
    if (!secs.length || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(Number(vis[0].target.dataset.id));
      },
      { rootMargin: `-${topOffset + 70}px 0px -55% 0px` },
    );
    secs.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, [categories, topOffset, query]);

  // porta in vista la scheda attiva scorrendo solo la riga delle categorie (mai la pagina)
  useEffect(() => {
    const row = tabsRef.current;
    const el = row?.querySelector(`[data-cat="${active}"]`);
    if (row && el) row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [active]);

  const q = query.trim().toLowerCase();
  const shown = q
    ? categories
        .map((c) => ({ ...c, products: c.products.filter((p) => `${p.nome} ${p.descrizione}`.toLowerCase().includes(q)) }))
        .filter((c) => c.products.length)
    : categories;

  function go(id) {
    setActive(id);
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="pub-menu">
      <div className="pub-tabs" style={{ top: topOffset }}>
        <label className="pub-search">
          <Icon name="search" size={18} />
          <input type="search" placeholder="Cerca nel menù" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cerca nel menù" />
        </label>
        <div className="pub-tabrow" ref={tabsRef} role="tablist" aria-label="Categorie">
          {shown.map((c) => (
            <button key={c.id} data-cat={c.id} role="tab" aria-selected={active === c.id} className={active === c.id ? 'on' : ''} onClick={() => go(c.id)}>
              <Icon name={categoryIcon(c.nome)} size={17} /> {c.nome}
            </button>
          ))}
        </div>
      </div>
      {!shown.length && <p className="pub-empty">Nessun piatto trovato per “{query}”.</p>}
      {shown.map((c) => (
        <section key={c.id} id={`cat-${c.id}`} data-id={c.id} className="pub-cat" style={{ scrollMarginTop: topOffset + 120 }}>
          <h2>
            {c.nome} <small>{c.products.length}</small>
          </h2>
          <div className="pub-grid">
            {c.products.map((p) => {
              const inCart = cart?.lines[p.id]?.q || 0;
              return (
                <article key={p.id} className={`pub-dish ${p.disponibile ? '' : 'na'} ${inCart ? 'in' : ''}`}>
                  <div className="pub-img">
                    <DishPhoto p={p} categoria={c.nome} />
                    {!p.disponibile && <span className="pub-badge">Esaurito stasera</span>}
                  </div>
                  <div className="pub-body">
                    <h3>{p.nome}{inCart > 0 && <span className="pub-incart">{inCart} nel carrello</span>}</h3>
                    {p.descrizione && <p>{p.descrizione}</p>}
                    <div className="pub-foot">
                      <span className="pub-price">{money(p.prezzo)}</span>
                      {canAdd && p.disponibile && (
                        inCart ? (
                          <Stepper value={inCart} min={0} max={20} label={p.nome} onChange={(v) => cart.setQty(p.id, v)} />
                        ) : (
                          <button className="pub-add" onClick={() => cart.add(p)} aria-label={`Aggiungi ${p.nome} al carrello`}>
                            <Icon name="plus" size={18} stroke={2.6} /> Aggiungi
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ---------------- barra del carrello in basso ---------------- */
export function CartBar({ onOpen, label = 'Vedi il carrello' }) {
  const cart = useCart();
  if (!cart?.count) return null;
  return (
    <button className="pub-cartbar" onClick={onOpen}>
      <span className="pub-cnt">{cart.count}</span>
      <span>{label}</span>
      <b>{money(cart.total)}</b>
    </button>
  );
}

/**
 * Carrello: quantità, note per la cucina e invio.
 * `action` è il pulsante finale (accedi / collega il tavolo / invia), deciso dalla pagina.
 */
export function CartSheet({ onClose, children, title = 'Il tuo carrello' }) {
  const cart = useCart();
  return (
    <Modal title={title} onClose={onClose}>
      {cart.list.length ? (
        <ul className="clean pub-lines">
          {cart.list.map((l) => (
            <li key={l.id}>
              <div className="row between" style={{ alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                  <b>{l.nome}</b>
                  <div className="sm muted num">{money(l.prezzo)} · {money(l.prezzo * l.q)}</div>
                </div>
                <Stepper value={l.q} min={0} max={20} label={l.nome} onChange={(v) => cart.setQty(l.id, v)} />
              </div>
              <input className="note" maxLength={120} placeholder="Nota per la cucina (es. senza cipolla)" aria-label={`Nota per ${l.nome}`} value={l.note} onChange={(e) => cart.setNote(l.id, e.target.value)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Il carrello è vuoto: aggiungi qualcosa dal menù.</p>
      )}
      {cart.list.length > 0 && (
        <div className="row between num" style={{ fontWeight: 700, fontSize: 19 }}>
          <span>Totale piatti</span>
          <span>{money(cart.total)}</span>
        </div>
      )}
      {children}
    </Modal>
  );
}
