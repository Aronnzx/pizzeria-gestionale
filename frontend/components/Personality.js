/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from './Icon';
import { Modal } from './ui';
import { useToast } from './providers';
import { api, useApi } from '@/lib/api';
import { AVATARS, EVENTI, avatarSrc, eventText, findPreferito, isRitratto, renderSrc } from '@/lib/personality';

const dateShort = (d) => (d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '');

/** Avatar rotondo del cliente (il volto della mascotte). Decorativo: il titolo è sempre scritto accanto. */
export function Avatar({ k, size = 48, alt = '', className = '' }) {
  return (
    <span className={`pp-av ${isRitratto(k) ? 'ritratto' : ''} ${className}`} style={{ width: size, height: size }}>
      <img src={avatarSrc(k, size * 2)} alt={alt} width={size} height={size} loading="lazy" decoding="async" />
    </span>
  );
}

/** Avatar a figura intera (mascotte o ritratto personale). */
export function AvatarFigure({ k, size = 160, alt = '', className = '' }) {
  return <img className={`pp-r ${className}`} src={avatarSrc(k, size * 2)} alt={alt} width={size} height={size} decoding="async" />;
}

/** Il piatto preferito detto dal cliente, con una nota se non è nel menù. */
export function Preferito({ c, products }) {
  if (!c.preferito) return null;
  const inMenu = findPreferito(c.preferito, products);
  return (
    <p className="sm pp-pref">
      <b>Il suo preferito:</b> {c.preferito}
      {products && !inMenu && (
        <span className="muted">
          {' '}· non è (ancora) nel menù{c.abitudini?.[0] ? `: nel frattempo il solito è ${c.abitudini[0].nome}` : ''}.
        </span>
      )}
    </p>
  );
}

/** Render a figura intera (mascotte, eventi, template). */
export function Render({ id, size = 160, alt = '', className = '' }) {
  return <img className={`pp-r ${className}`} src={renderSrc(id, size * 2)} alt={alt} width={size} height={size} decoding="async" />;
}

/** Riga di riepilogo: avatar, nome, titolo e visite. */
export function CustomerLine({ c, size = 44, right }) {
  return (
    <div className="pp-line">
      <Avatar k={c.avatar} size={size} className="pp-in" />
      <div style={{ minWidth: 0 }}>
        <b>{c.nome}</b>
        <span className="sm muted">
          {c.titolo} · {c.visite === 1 ? '1 visita' : `${c.visite} visite`}
          {c.ultimaVisita ? ` · ultima ${dateShort(c.ultimaVisita)}` : ''}
        </span>
      </div>
      {right}
    </div>
  );
}

/** Modulo "nuovo cliente": senza il consenso del cliente il profilo non si crea. */
export function NewCustomerForm({ initialName = '', onCreated, onCancel }) {
  const toast = useToast();
  const [f, setF] = useState({ nome: initialName, telefono: '', note: '', preferito: '', consenso: false });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { nome: f.nome, consenso: f.consenso };
      for (const k of ['telefono', 'note', 'preferito']) if (f[k].trim()) body[k] = f[k];
      const { customer } = await api('/customers', { method: 'POST', body });
      toast(`Profilo di ${customer.nome} creato`);
      onCreated(customer);
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="field">
        <label htmlFor="pp-nome">Nome con cui lo chiamate</label>
        <input id="pp-nome" required minLength={2} maxLength={40} placeholder="es. Giorgio B." value={f.nome} onChange={set('nome')} autoComplete="off" />
      </div>
      <div className="frow">
        <div className="field">
          <label htmlFor="pp-tel">Telefono (facoltativo)</label>
          <input id="pp-tel" inputMode="tel" maxLength={20} pattern="[+0-9 ]*" placeholder="per riconoscerlo" value={f.telefono} onChange={set('telefono')} autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="pp-note">Nota (facoltativa)</label>
          <input id="pp-note" maxLength={200} placeholder="es. tavolo vicino alla finestra" value={f.note} onChange={set('note')} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="pp-pref">Piatto preferito, detto dal cliente (facoltativo)</label>
        <input id="pp-pref" maxLength={60} placeholder="anche se non è nel menù" value={f.preferito} onChange={set('preferito')} />
      </div>
      <label className="check pp-consent">
        <input type="checkbox" checked={f.consenso} onChange={set('consenso')} required />
        <span>Il cliente è d&apos;accordo che ricordiamo le sue visite e i piatti preferiti</span>
      </label>
      <p className="sm muted">Visibile solo al personale. Non scrivere dati sensibili (salute, allergie, informazioni private).</p>
      <div className="row">
        {onCancel && <button type="button" className="btn soft" onClick={onCancel}>Annulla</button>}
        <button className="btn primary" disabled={busy || !f.consenso || f.nome.trim().length < 2} style={{ flex: 1 }}>
          <Icon name="plus" size={18} /> Crea profilo
        </button>
      </div>
    </form>
  );
}

/** Cerca un cliente abituale (nome o telefono) oppure ne crea uno nuovo. */
export function CustomerPicker({ onPick, onClose }) {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const { data, loading } = useApi(`/customers${debounced ? `?q=${encodeURIComponent(debounced)}` : ''}`);
  const list = data?.customers || [];
  return (
    <Modal title={creating ? 'Nuovo cliente abituale' : 'Chi è seduto al tavolo?'} onClose={onClose}>
      {creating ? (
        <NewCustomerForm initialName={/\d/.test(q) ? '' : q} onCreated={onPick} onCancel={() => setCreating(false)} />
      ) : (
        <>
          <div className="inp">
            <Icon name="search" size={20} />
            <input autoFocus placeholder="Nome o telefono" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca cliente per nome o telefono" />
          </div>
          <ul className="clean pp-pick" aria-busy={loading}>
            {list.map((c) => (
              <li key={c.id}>
                <button onClick={() => onPick(c)} disabled={c.tavolo !== null} aria-label={`Collega ${c.nome}`}>
                  <CustomerLine c={c} size={40} right={c.tavolo !== null ? <span className="pill off xs">al tavolo {c.tavolo}</span> : <Icon name="next" size={18} />} />
                </button>
              </li>
            ))}
            {!loading && !list.length && <li className="sm muted" style={{ padding: 8 }}>Nessun cliente trovato.</li>}
          </ul>
          <button className="btn soft" onClick={() => setCreating(true)}>
            <Icon name="plus" size={18} /> Nuovo cliente {q && !/\d/.test(q) ? `“${q}”` : ''}
          </button>
        </>
      )}
    </Modal>
  );
}

/**
 * Bentornato! Il personale riconosce il cliente: abitudini e "il solito" a portata di mano.
 * onSolito(lines) riceve [{ productId, quantita }] da aggiungere alla bozza della comanda.
 */
export function WelcomeBack({ c, onClose, onSolito, products }) {
  const solito = c.abitudini.filter((a) => a.disponibile).map((a) => ({ productId: a.productId, quantita: a.quantitaTipica, nome: a.nome }));
  const ultima = c.ultimaVolta.filter((i) => i.disponibile);
  return (
    <Modal title={c.visite ? `Bentornato, ${c.nome}!` : `Benvenuto, ${c.nome}!`} onClose={onClose}>
      <div className="pp-hero">
        {isRitratto(c.avatar) ? (
          <AvatarFigure k={c.avatar} size={132} alt={`Ritratto di ${c.nome}`} className="pp-bounce" />
        ) : (
          <Render id={EVENTI.bentornato.id} size={132} alt="" className="pp-bounce" />
        )}
        <div className="stack" style={{ gap: 6 }}>
          <span className="row" style={{ gap: 8 }}>
            {!isRitratto(c.avatar) && <Avatar k={c.avatar} size={36} />} <b>{c.titolo}</b>
          </span>
          <span className="sm muted">
            {c.visite ? `${c.visite === 1 ? '1 visita' : `${c.visite} visite`}, l'ultima il ${dateShort(c.ultimaVisita)}` : 'Prima visita con il profilo'}
          </span>
          {c.note && <span className="sm"><b>Nota:</b> {c.note}</span>}
        </div>
      </div>
      <Preferito c={c} products={products} />
      {c.abitudini.length > 0 ? (
        <div className="stack" style={{ gap: 6 }}>
          <span className="tag">Abitudini osservate</span>
          <ul className="clean pp-habits">
            {c.abitudini.map((a) => (
              <li key={a.productId}>
                <b>{a.nome}</b> <span className="sm muted">{a.evidenza}</span>
              </li>
            ))}
            {c.olive && <li><b>Olive</b> <span className="sm muted">{c.olive.evidenza}</span></li>}
          </ul>
        </div>
      ) : ultima.length > 0 ? (
        <p className="sm">L&apos;ultima volta: {ultima.map((i) => `${i.quantita} × ${i.nome}`).join(', ')}</p>
      ) : null}
      <div className="row wrap">
        {solito.length > 0 && onSolito && (
          <button className="btn primary" style={{ flex: 1 }} onClick={() => onSolito(solito)}>
            <Icon name="star" size={18} /> Aggiungi il solito
          </button>
        )}
        {!solito.length && ultima.length > 0 && onSolito && (
          <button className="btn primary" style={{ flex: 1 }} onClick={() => onSolito(ultima)}>
            <Icon name="star" size={18} /> Come l&apos;ultima volta
          </button>
        )}
        <button className="btn soft" style={{ flex: 1 }} onClick={onClose}>Inizia la comanda</button>
      </div>
      <p className="sm muted">Proponilo a voce: il cliente può sempre cambiare idea.</p>
    </Modal>
  );
}

/** Festa per traguardi e abitudini nuove: si mostra una volta, poi gli eventi risultano visti. */
export function Celebrations({ customer, events }) {
  useEffect(() => {
    if (customer?.id && events?.length) {
      api(`/customers/${customer.id}/events/seen`, { method: 'POST', body: { ids: events.map((e) => e.id) } }).catch(() => {});
    }
  }, [customer?.id, events]);
  if (!events?.length) return null;
  return (
    <div className="pp-cele">
      {events.map((e, i) => {
        const t = eventText(e);
        return (
          <div key={e.id} className="pp-ev" style={{ animationDelay: `${i * 0.25}s` }}>
            <span className="pp-evimg">
              <Render id={t.img.id} size={84} alt="" className={e.tipo === 'TRAGUARDO' ? 'pp-trophy' : 'pp-pop'} />
              {e.tipo === 'TRAGUARDO' && <span className="pp-confetti" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>}
            </span>
            <div>
              <b>{t.titolo}</b>
              <span className="sm">{customer?.nome ? `${customer.nome} · ` : ''}{t.testo}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Striscia del cliente nella comanda. */
export function CustomerStrip({ c, onSolito, onUnlink, onOpen }) {
  const solito = c.abitudini.filter((a) => a.disponibile);
  return (
    <section className="pp-strip" aria-label={`Cliente ${c.nome}`}>
      <button className="pp-who" onClick={onOpen} aria-label={`Mostra il benvenuto di ${c.nome}`}>
        <Avatar k={c.avatar} size={44} className="pp-in" />
        <span style={{ minWidth: 0 }}>
          <b>{c.nome}</b>
          <span className="sm muted">{c.titolo} · {c.visite === 1 ? '1 visita' : `${c.visite} visite`}</span>
        </span>
      </button>
      {solito.length > 0 && (
        <div className="pp-solito">
          <span className="sm muted">Il solito:</span>
          {solito.slice(0, 4).map((a) => (
            <button key={a.productId} className="chip" onClick={() => onSolito([{ productId: a.productId, quantita: a.quantitaTipica }])} aria-label={`Aggiungi ${a.nome}`}>
              <Icon name="plus" size={14} /> {a.nome}
            </button>
          ))}
        </div>
      )}
      <div className="row pp-act" style={{ gap: 6 }}>
        <Link className="btn soft sm" href={`/clienti/${c.id}`}>Scheda</Link>
        <button className="btn soft sm" onClick={onUnlink} aria-label={`Scollega ${c.nome} dal tavolo`}><Icon name="x" size={16} /></button>
      </div>
    </section>
  );
}

export { AVATARS, isRitratto };

/** Anteprima di un template dello Studio Scontrini (render, oppure un disegno semplice se il render manca). */
export function TemplateThumb({ t, size = 96 }) {
  if (t.img) return <Render id={t.img} size={size} alt="" />;
  return (
    <span className="pp-tph" style={{ width: size, height: size }} aria-hidden="true">
      <Icon name={t.icon || 'receipt'} size={Math.round(size * 0.42)} stroke={1.6} />
    </span>
  );
}
