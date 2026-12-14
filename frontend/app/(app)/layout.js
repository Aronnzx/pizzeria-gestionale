'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Icon, { Logo } from '@/components/Icon';
import Oven from '@/components/Oven';
import { useAuth } from '@/components/providers';
import { Loading } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { RUOLI, homeFor, hhmm, isCoda } from '@/lib/format';

// [percorso, icona, etichetta, badge, dove compare: 'all' | 'side' (solo menu laterale) | 'mobile' (solo barra in basso)]
const NAV = {
  OWNER: [
    ['/dashboard', 'home', 'Dashboard', null, 'all'],
    ['/tavoli', 'table', 'Tavoli', 'pronti', 'all'],
    ['/comande', 'clipboard', 'Comande', 'comande', 'all'],
    ['/cucina', 'chef', 'Cucina', 'coda', 'all'],
    ['/conto', 'receipt', 'Conto', 'conto', 'side'],
    ['/clienti', 'people', 'Clienti', null, 'side'],
    ['/menu', 'book', 'Menù', null, 'side'],
    ['/magazzino', 'box', 'Magazzino', null, 'side'],
    ['/scontrini', 'receipt', 'Studio Scontrini', null, 'side'],
    ['/report', 'report', 'Report', null, 'side'],
    ['/dipendenti', 'users', 'Personale', null, 'side'],
    ['/impostazioni', 'gear', 'Impostazioni', null, 'side'],
    ['/altro', 'dots', 'Altro', null, 'mobile'],
  ],
  // la cassa: tavoli, prenotazioni e pagamenti; comande e coda solo in lettura
  CASSA: [
    ['/dashboard', 'home', 'Dashboard', null, 'all'],
    ['/tavoli', 'table', 'Tavoli', 'pronti', 'all'],
    ['/conto', 'coins', 'Cassa', 'conto', 'all'],
    ['/comande', 'clipboard', 'Comande', 'comande', 'all'],
    ['/cucina', 'chef', 'Cucina', 'coda', 'side'],
    ['/turni', 'cal', 'Turni', null, 'side'],
    ['/altro', 'dots', 'Altro', null, 'mobile'],
  ],
  SALA: [
    ['/dashboard', 'home', 'Dashboard', null, 'all'],
    ['/tavoli', 'table', 'Tavoli', 'pronti', 'all'],
    ['/comande', 'clipboard', 'Comande', 'comande', 'all'],
    ['/cucina', 'chef', 'Cucina', 'coda', 'all'],
    ['/conto', 'receipt', 'Preconto', 'conto', 'side'],
    ['/clienti', 'people', 'Clienti', null, 'side'],
    ['/menu', 'book', 'Menù', null, 'side'],
    ['/magazzino', 'box', 'Magazzino', null, 'side'],
    ['/scontrini', 'receipt', 'Studio Scontrini', null, 'side'],
    ['/turni', 'cal', 'Turni', null, 'side'],
    ['/altro', 'dots', 'Altro', null, 'mobile'],
  ],
  // pizzeria, cucina e bar: solo la propria coda in lettura (il backend blocca comunque il resto con 403)
  CODA: [
    ['/cucina', 'chef', 'La mia coda', 'coda', 'all'],
    ['/turni', 'cal', 'Turni', null, 'all'],
    ['/profilo', 'user', 'Profilo', null, 'all'],
  ],
};
// pagine raggiungibili dalla voce "Altro" sul telefono
const ALTRO = ['/altro', '/clienti', '/scontrini', '/menu', '/magazzino', '/report', '/dipendenti', '/turni', '/impostazioni', '/profilo', '/conto'];
// pagine che ogni ruolo limitato può aprire (le altre rimandano alla pagina iniziale)
const PAGINE = {
  PIZZERIA: ['/cucina', '/turni', '/profilo'],
  CUCINA: ['/cucina', '/turni', '/profilo'],
  BAR: ['/cucina', '/turni', '/profilo'],
  CASSA: ['/dashboard', '/tavoli', '/conto', '/comande', '/comanda', '/cucina', '/turni', '/profilo', '/altro'],
};

function Bell() {
  const { data, reload } = useApi('/notifications', { interval: 10000 });
  const [open, setOpen] = useState(false);
  const list = data?.notifications || [];
  async function readAll() {
    await api('/notifications/read', { method: 'POST', body: {} }).catch(() => {});
    setOpen(false);
    reload();
  }
  return (
    <div style={{ position: 'relative' }}>
      <button className="bell" onClick={() => setOpen((o) => !o)} aria-label={`Avvisi: ${list.length} non letti`} aria-expanded={open}>
        <Icon name="bell" size={21} />
        {list.length > 0 && <span className="badge">{list.length}</span>}
      </button>
      {open && (
        <div className="npanel">
          <b>Avvisi</b>
          {list.length ? (
            <>
              <ul className="clean">
                {list.map((n) => (
                  <li key={n.id}>
                    <span className="sm muted">{hhmm(n.creataIl)}</span> · {n.messaggio}
                  </li>
                ))}
              </ul>
              <button className="btn soft sm" onClick={readAll}>Segna tutti come letti</button>
            </>
          ) : (
            <span className="sm muted">Nessun avviso nuovo.</span>
          )}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const [label, icon] = RUOLI[user.ruolo] || ['Personale', 'person'];
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className={`role ${user.ruolo === 'OWNER' ? 'owner' : 'staff'}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Utente ${user.nome}, ${label}`}>
        <Icon name={icon} size={16} /> {label.toUpperCase()} <Icon name="chevron" size={14} />
      </button>
      {open && (
        <div className="usermenu" onClick={() => setOpen(false)}>
          <div className="who">
            <b>{user.nome}</b>
            <div className="sm muted">{user.mansione || user.email}</div>
          </div>
          <Link href="/profilo"><Icon name="user" size={18} /> Profilo e password</Link>
          <Link href="/"><Icon name="book" size={18} /> Menù pubblico</Link>
          <button onClick={logout}><Icon name="logout" size={18} /> Esci</button>
        </div>
      )}
    </div>
  );
}

/** Contatori dei badge: tavoli per chi è in sala, coda del reparto per pizzeria e cucina. */
function useBadges(user) {
  const coda = isCoda(user);
  const { data: tables } = useApi(coda ? null : '/tables', { interval: 10000 });
  const { data: queue } = useApi(coda ? '/kitchen/queue' : null, { interval: 10000 });
  if (coda) return { coda: queue?.conteggi.coda || 0 };
  const t = tables?.tables || [];
  return {
    pronti: t.reduce((s, x) => s + (x.ordine?.pronti.length || 0), 0),
    coda: t.reduce((s, x) => s + (x.ordine?.inCucina || 0), 0),
    comande: t.filter((x) => x.ordine).length,
    conto: t.filter((x) => x.stato === 'CONTO').length,
  };
}

function Nav({ user }) {
  const path = usePathname();
  const counts = useBadges(user);
  const isOwner = user.ruolo === 'OWNER';
  const items = isCoda(user) ? NAV.CODA : NAV[user.ruolo] || NAV.SALA;
  const active = (href) => {
    if (href === '/altro') return ALTRO.some((p) => path.startsWith(p)) && !items.some(([h, , , , w]) => w !== 'side' && h !== '/altro' && path.startsWith(h));
    if (href === '/comande') return path.startsWith('/comand');
    if (href === '/dipendenti') return path.startsWith('/dipendenti') || (isOwner && path.startsWith('/turni'));
    return path.startsWith(href);
  };
  return (
    <nav className={`nav ${isCoda(user) ? 'nav-coda' : ''}`} aria-label="Navigazione principale">
      {items.map(([href, icon, label, badge, where]) => {
        const on = active(href);
        const cls = [on ? 'on' : '', where === 'side' ? 'side-only' : '', where === 'mobile' ? 'mobile-only' : ''].join(' ');
        return (
          <Link key={href} href={href} className={cls} aria-current={on ? 'page' : undefined}>
            <Icon name={icon} size={22} />
            <span>{label}</span>
            {badge && counts[badge] > 0 && <span className="badge">{counts[badge]}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export default function AppLayout({ children }) {
  const { user, loading, offline, refresh } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [retrying, setRetrying] = useState(false);
  const ammesse = PAGINE[user?.ruolo];
  const vietata = !user || user.ruolo === 'CLIENTE' || (ammesse && !ammesse.some((p) => path.startsWith(p)));
  const { data: s } = useApi(user && user.ruolo !== 'CLIENTE' ? '/settings' : null);

  useEffect(() => {
    if (loading || (!user && offline)) return; // server spento: niente rimando al login
    if (!user) router.replace('/login');
    else if (vietata) router.replace(homeFor(user)); // clienti all'area cliente, pizzeria/cucina/bar alla coda, cassa alla dashboard
  }, [user, loading, offline, vietata, router]);

  if (!loading && !user && offline) {
    return (
      <div className="loading">
        <div className="stack" style={{ maxWidth: 360, textAlign: 'center', gap: 12, display: 'grid' }}>
          <b>Il server non risponde</b>
          <span className="sm muted">Potrebbe essere in avvio oppure fermo. Riprova tra qualche secondo.</span>
          <button
            className="btn"
            disabled={retrying}
            onClick={async () => {
              setRetrying(true);
              await refresh();
              setRetrying(false);
            }}
          >
            {retrying ? 'Riprovo…' : 'Riprova'}
          </button>
        </div>
      </div>
    );
  }
  if (loading || vietata) return <Loading />;
  const nome = s?.settings.nomeLocale || 'Pizzeria';
  const [first, ...rest] = nome.split(' ');

  return (
    <div className={`shell ${s?.settings.animazioni === false ? 'still' : ''}`}>
      <header className="top">
        <Link href={homeFor(user)} className="brand" aria-label="Pagina iniziale">
          <Logo width={50} />
          <div>
            <b>{first}</b>
            {rest.length > 0 && <b>{rest.join(' ')}</b>}
          </div>
          <span className="brand-sub">Gestione ristorante</span>
        </Link>
        <Oven />
        <div className="top-actions">
          <Bell />
          <UserMenu />
        </div>
      </header>
      <div className="body">
        <Nav user={user} />
        <main className="main">{children}</main>
      </div>
    </div>
  );
}
