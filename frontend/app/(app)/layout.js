'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Icon, { Logo } from '@/components/Icon';
import Oven from '@/components/Oven';
import { useAuth } from '@/components/providers';
import { Loading } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { hhmm } from '@/lib/format';

// [percorso, icona, etichetta, badge, dove compare: 'all' | 'side' (solo menu laterale) | 'mobile' (solo barra in basso)]
const OWNER_NAV = [
  ['/dashboard', 'home', 'Dashboard', null, 'all'],
  ['/tavoli', 'table', 'Tavoli', 'pronti', 'all'],
  ['/comande', 'clipboard', 'Comande', 'comande', 'all'],
  ['/cucina', 'chef', 'Cucina', 'coda', 'all'],
  ['/clienti', 'people', 'Clienti', null, 'side'],
  ['/menu', 'book', 'Menù', null, 'side'],
  ['/magazzino', 'box', 'Magazzino', null, 'side'],
  ['/scontrini', 'receipt', 'Studio Scontrini', null, 'side'],
  ['/report', 'report', 'Report', null, 'side'],
  ['/dipendenti', 'users', 'Personale', null, 'side'],
  ['/impostazioni', 'gear', 'Impostazioni', null, 'side'],
  ['/altro', 'dots', 'Altro', null, 'mobile'],
];
const STAFF_NAV = [
  ['/dashboard', 'home', 'Dashboard', null, 'all'],
  ['/tavoli', 'table', 'Tavoli', 'pronti', 'all'],
  ['/comande', 'clipboard', 'Comande', 'comande', 'all'],
  ['/cucina', 'chef', 'Cucina', 'coda', 'all'],
  ['/clienti', 'people', 'Clienti', null, 'side'],
  ['/menu', 'book', 'Menù', null, 'side'],
  ['/magazzino', 'box', 'Magazzino', null, 'side'],
  ['/scontrini', 'receipt', 'Studio Scontrini', null, 'side'],
  ['/turni', 'cal', 'Turni', null, 'side'],
  ['/altro', 'dots', 'Altro', null, 'mobile'],
];
// pagine raggiungibili dalla voce "Altro" sul telefono
const ALTRO = ['/altro', '/clienti', '/scontrini', '/menu', '/magazzino', '/report', '/dipendenti', '/turni', '/impostazioni', '/profilo', '/conto'];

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
  const { user, isOwner, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className={`role ${isOwner ? 'owner' : 'staff'}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Utente ${user.nome}`}>
        <Icon name={isOwner ? 'crown' : 'person'} size={16} /> {isOwner ? 'TITOLARE' : 'DIPENDENTE'} <Icon name="chevron" size={14} />
      </button>
      {open && (
        <div className="usermenu" onClick={() => setOpen(false)}>
          <div className="who">
            <b>{user.nome}</b>
            <div className="sm muted">{user.mansione || user.email}</div>
          </div>
          <Link href="/profilo"><Icon name="user" size={18} /> Profilo e password</Link>
          <button onClick={logout}><Icon name="logout" size={18} /> Esci</button>
        </div>
      )}
    </div>
  );
}

function Nav({ isOwner }) {
  const path = usePathname();
  const { data: tables } = useApi('/tables', { interval: 10000 });
  const t = tables?.tables || [];
  const counts = {
    pronti: t.reduce((s, x) => s + (x.ordine?.pronti.length || 0), 0),
    coda: t.reduce((s, x) => s + (x.ordine?.inCucina || 0), 0),
    comande: t.filter((x) => x.ordine).length,
  };
  const items = isOwner ? OWNER_NAV : STAFF_NAV;
  const active = (href) => {
    if (href === '/altro') return ALTRO.some((p) => path.startsWith(p));
    if (href === '/comande') return path.startsWith('/comand');
    if (href === '/dipendenti') return path.startsWith('/dipendenti') || (isOwner && path.startsWith('/turni'));
    return path.startsWith(href);
  };
  return (
    <nav className="nav" aria-label="Navigazione principale">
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
  const { user, loading, isOwner } = useAuth();
  const router = useRouter();
  const { data: s } = useApi(user ? '/settings' : null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [user, loading, router]);

  if (loading || !user) return <Loading />;
  const nome = s?.settings.nomeLocale || 'Pizzeria';
  const [first, ...rest] = nome.split(' ');

  return (
    <div className={`shell ${s?.settings.animazioni === false ? 'still' : ''}`}>
      <header className="top">
        <Link href="/dashboard" className="brand" aria-label="Dashboard">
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
        <Nav isOwner={isOwner} />
        <main className="main">{children}</main>
      </div>
    </div>
  );
}
