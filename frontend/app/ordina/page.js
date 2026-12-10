/* eslint-disable @next/next/no-img-element */
'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Icon from '@/components/Icon';
import { useAuth, useToast } from '@/components/providers';
import { CartBar, CartSheet, MenuBrowser, PublicFooter, PublicHeader, useCart } from '@/components/Shop';
import { Loading, Stepper } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { homeFor, hhmm, money } from '@/lib/format';

const DEMO = process.env.NEXT_PUBLIC_DEMO_HINT === '1';

// stato dei piatti visto dal cliente
const STATO_CLIENTE = {
  INVIATO: ['Ricevuto', 'warn'],
  IN_PREPARAZIONE: ['In preparazione', 'warn'],
  PRONTO: ['Pronto, sta arrivando', 'ok'],
  SERVITO: ['Servito', 'off'],
};

/** Collega il telefono al tavolo: codice scritto sotto il QR. */
function CodeForm({ error, onCode }) {
  const [c, setC] = useState('');
  return (
    <section className="pub-card pub-link-table">
      <span className="pub-ico"><Icon name="qr" size={34} /></span>
      <h2>Collega il tuo tavolo</h2>
      <p className="muted">Inquadra il QR sul tavolo con la fotocamera, oppure scrivi il codice stampato sotto.</p>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          const v = c.toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (v) onCode(v);
        }}
      >
        <input className="pub-code" value={c} onChange={(e) => setC(e.target.value.toUpperCase())} placeholder="CODICE" maxLength={12} aria-label="Codice del tavolo" autoCapitalize="characters" autoComplete="off" />
        <button className="btn primary" type="submit" disabled={!c.trim()}>Collega</button>
      </form>
      {error && <div className="err" role="alert">{error}</div>}
      {DEMO && <p className="hint">Prova demo: il <b>tavolo 4</b> ha il codice <b>PIZZA</b>.</p>}
    </section>
  );
}

/** Preconto: cosa è stato ordinato, a che punto è, quanto costa. */
function Preconto({ conto, onBill, busy }) {
  const counts = conto.righe.reduce((m, r) => ({ ...m, [r.stato]: (m[r.stato] || 0) + r.quantita }), {});
  const daServire = (counts.INVIATO || 0) + (counts.IN_PREPARAZIONE || 0) + (counts.PRONTO || 0);
  return (
    <section className="pub-card pub-bill">
      <div className="pub-bill-h">
        <h2><Icon name="receipt" size={22} /> Preconto</h2>
        <span className="sm muted">Aperto alle {hhmm(conto.apertoIl)} · {conto.coperti} {conto.coperti === 1 ? 'persona' : 'persone'}</span>
      </div>
      {daServire > 0 && (
        <div className="pub-progress" aria-label="Avanzamento">
          {['INVIATO', 'IN_PREPARAZIONE', 'PRONTO', 'SERVITO'].map((st) => (
            <span key={st} className={counts[st] ? 'on' : ''}>
              <b>{counts[st] || 0}</b> {STATO_CLIENTE[st][0].split(',')[0].toLowerCase()}
            </span>
          ))}
        </div>
      )}
      <ul className="clean pub-bill-lines">
        {conto.righe.map((r) => {
          const [label, cls] = STATO_CLIENTE[r.stato] || [r.stato, 'off'];
          return (
            <li key={r.id}>
              <span className="num q">{r.quantita}×</span>
              <div style={{ minWidth: 0 }}>
                <b>{r.nome}</b>
                {r.note && <span className="notetxt">{r.note}</span>}
                <span className={`pill xs ${cls}`}>{label}</span>
              </div>
              <span className="num">{money(r.quantita * r.prezzoUnitario)}</span>
            </li>
          );
        })}
      </ul>
      {conto.conto.coperto > 0 && (
        <div className="row between num muted">
          <span>Coperto ({conto.coperti} × {money(conto.conto.copertoUnitario)})</span>
          <span>{money(conto.conto.coperto)}</span>
        </div>
      )}
      <div className="pub-total">
        <span>Totale</span>
        <span>{money(conto.conto.totale)}</span>
      </div>
      {conto.contoRichiesto ? (
        <div className="pub-ok"><Icon name="check" size={20} stroke={2.6} /> Conto richiesto: la cassa ti raggiunge al tavolo. Puoi pagare con carta o in contanti.</div>
      ) : (
        <button className="btn ghost big" onClick={onBill} disabled={busy || !conto.righe.length}>
          <Icon name="coins" size={20} /> Chiedi il conto
        </button>
      )}
      <p className="sm muted" style={{ textAlign: 'center' }}>Documento non fiscale: lo scontrino lo ricevi alla cassa.</p>
    </section>
  );
}

function Ordina() {
  const { user, loading: authLoading, refresh } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const cart = useCart();
  const cliente = user?.ruolo === 'CLIENTE';
  const codice = cart.codice;
  const { data: menu } = useApi('/public/menu');
  const tav = useApi(cliente && codice ? `/cliente/tavolo/${codice}` : null, { interval: 8000 });
  const [tab, setTab] = useState('menu');
  const [sheet, setSheet] = useState(params.get('carrello') === '1');
  const [coperti, setCoperti] = useState(2);
  const [busy, setBusy] = useState(false);
  const [chiuso, setChiuso] = useState(false);
  const lastOrder = useRef(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/accedi?next=/ordina');
  }, [authLoading, user, router]);

  // i dati valgono solo se sono del codice attuale (dopo "Cambia tavolo" restano quelli vecchi finché non arrivano i nuovi)
  const codeError = tav.error && tav.error.status === 404 ? tav.error.message : '';
  const mine = !codeError && tav.data?.tavolo?.codice === codice ? tav.data : null;
  const conto = mine?.conto || null;
  // il conto è stato chiuso dalla cassa: ringraziamo e svuotiamo il preconto
  useEffect(() => {
    if (conto) lastOrder.current = conto.id;
    else if (mine && lastOrder.current) {
      lastOrder.current = null;
      setChiuso(true);
      setTab('menu');
    }
  }, [conto, mine]);

  if (authLoading || !user || !cart.ready) return <Loading />;
  const nome = menu?.locale.nomeLocale || 'Pizzeria';

  if (!cliente) {
    return (
      <div className="pub">
        <PublicHeader nome={nome} />
        <main className="pub-main narrow">
          <section className="pub-card stack">
            <h2>Area riservata ai clienti</h2>
            <p className="muted">Sei collegato con un account del personale. Le comande si prendono dal gestionale.</p>
            <Link className="btn primary" href={homeFor(user)}>Vai al gestionale</Link>
          </section>
        </main>
      </div>
    );
  }

  const tavolo = mine?.tavolo;
  const bloccato = tavolo && !conto && tavolo.prenotato; // prenotato: lo apre il personale

  async function send() {
    setBusy(true);
    try {
      const body = { items: cart.list.map((l) => ({ productId: l.id, quantita: l.q, note: l.note?.trim() || undefined })) };
      if (!conto) body.coperti = coperti;
      const r = await api(`/cliente/tavolo/${codice}/ordine`, { method: 'POST', body });
      const n = cart.count;
      cart.clear();
      setSheet(false);
      setChiuso(false);
      tav.setData(r);
      setTab('conto');
      toast(`Ordine inviato: ${n} ${n === 1 ? 'piatto' : 'piatti'} in preparazione`);
    } catch (e) {
      toast(e.message, 'error');
      tav.reload();
    } finally {
      setBusy(false);
    }
  }

  async function askBill() {
    setBusy(true);
    try {
      const r = await api(`/cliente/tavolo/${codice}/conto`, { method: 'POST' });
      tav.setData(r);
      toast('Conto richiesto: la cassa è stata avvisata');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggleRicordami() {
    try {
      await api('/me/ricordami', { method: 'PUT', body: { attivo: !user.ricordami } });
      await refresh();
      toast(user.ricordami ? 'Fatto: il locale non ricorda più le tue abitudini' : 'Fatto: il locale ricorderà i tuoi piatti preferiti');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  const categories = menu?.categories || [];

  return (
    <div className="pub">
      <PublicHeader nome={nome} />
      <main className="pub-main">
        <div className="pub-hello">
          <div>
            <span className="pub-kicker dark"><Icon name="sparkle" size={15} /> Ciao {user.nome.split(' ')[0]}</span>
            {tavolo ? (
              <h1>Tavolo {tavolo.numero} <small>{tavolo.zona}</small></h1>
            ) : (
              <h1>Ordina dal tavolo</h1>
            )}
          </div>
          {tavolo && (
            <button className="btn soft sm" onClick={() => { cart.setCodice(null); lastOrder.current = null; }}>
              <Icon name="qr" size={16} /> Cambia tavolo
            </button>
          )}
        </div>

        {chiuso && (
          <div className="pub-ok big">
            <Icon name="smile" size={26} />
            <span><b>Grazie e a presto!</b> Il conto è stato chiuso dalla cassa.</span>
            <button className="xbtn" onClick={() => setChiuso(false)} aria-label="Chiudi"><Icon name="x" size={16} /></button>
          </div>
        )}

        {!codice || codeError ? (
          <CodeForm error={codice ? codeError : ''} onCode={(c) => (c === codice ? tav.reload() : cart.setCodice(c))} />
        ) : !tavolo ? (
          <Loading />
        ) : (
          <>
            {bloccato && <div className="warnbox">Questo tavolo è prenotato: chiedi al personale di farti accomodare, poi potrai ordinare da qui.</div>}
            <div className="pub-seg" role="tablist">
              <button role="tab" aria-selected={tab === 'menu'} className={tab === 'menu' ? 'on' : ''} onClick={() => setTab('menu')}>
                <Icon name="book" size={18} /> Menù
              </button>
              <button role="tab" aria-selected={tab === 'conto'} className={tab === 'conto' ? 'on' : ''} onClick={() => setTab('conto')}>
                <Icon name="receipt" size={18} /> Conto {conto ? <span className="pub-cnt sm">{money(conto.conto.totale)}</span> : null}
              </button>
            </div>
            {tab === 'menu' ? (
              categories.length ? <MenuBrowser categories={categories} canAdd={!bloccato} topOffset={60} /> : <Loading />
            ) : conto ? (
              <Preconto conto={conto} onBill={askBill} busy={busy} />
            ) : (
              <section className="pub-card stack" style={{ textAlign: 'center' }}>
                <Icon name="receipt" size={36} />
                <b>Il tavolo non ha ancora ordinato</b>
                <p className="muted">Scegli dal menù e invia: qui vedrai i piatti, quando sono pronti e il totale.</p>
                <button className="btn primary" onClick={() => setTab('menu')}>Vai al menù</button>
              </section>
            )}
          </>
        )}

        <section className="pub-card pub-pp">
          <div>
            <b><Icon name="trophy" size={18} /> Pizza Personality</b>
            <p className="sm muted">
              {user.ricordami
                ? 'Il locale ricorda i tuoi piatti preferiti e festeggia i traguardi delle tue visite.'
                : 'Se vuoi, il locale può ricordare i tuoi piatti preferiti e i traguardi delle visite.'}
            </p>
          </div>
          <button className={`btn sm ${user.ricordami ? 'soft' : 'green'}`} onClick={toggleRicordami}>
            {user.ricordami ? 'Non ricordarmi più' : 'Ricordami'}
          </button>
        </section>
      </main>
      <PublicFooter nome={nome} locale={menu?.locale} />

      {tavolo && !bloccato && <CartBar onOpen={() => setSheet(true)} label={`Invia al tavolo ${tavolo.numero}`} />}
      {sheet && (
        <CartSheet onClose={() => setSheet(false)} title={tavolo ? `Ordine · Tavolo ${tavolo.numero}` : 'Il tuo carrello'}>
          {cart.count > 0 &&
            (!tavolo ? (
              <p className="hint">Prima collega il tavolo: inquadra il QR o scrivi il codice qui sotto, poi riapri il carrello.</p>
            ) : bloccato ? (
              <p className="warnbox">Tavolo prenotato: chiedi al personale di farti accomodare.</p>
            ) : (
              <>
                {!conto && (
                  <div className="row between">
                    <span>Quante persone siete al tavolo?</span>
                    <Stepper value={coperti} min={1} max={Math.max(12, tavolo.posti * 2)} label="persone" onChange={setCoperti} />
                  </div>
                )}
                <button className="btn primary big" onClick={send} disabled={busy}>
                  <Icon name="chef" size={22} /> {busy ? 'Invio…' : `Invia in cucina · ${money(cart.total)}`}
                </button>
                <p className="sm muted" style={{ textAlign: 'center' }}>Paghi alla fine, alla cassa. {!conto && 'Il coperto si aggiunge al conto.'}</p>
              </>
            ))}
        </CartSheet>
      )}
    </div>
  );
}

export default function OrdinaPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Ordina />
    </Suspense>
  );
}
