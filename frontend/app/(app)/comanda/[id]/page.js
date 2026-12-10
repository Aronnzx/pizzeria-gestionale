'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { Thumb } from '@/components/Photo';
import { CustomerPicker, CustomerStrip, WelcomeBack } from '@/components/Personality';
import { useAuth, useToast } from '@/components/providers';
import { ErrorBox, Loading, PageTitle, StatePill, Stepper } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { REPARTI, REPARTO_TO, canComandare, categoryIcon, money } from '@/lib/format';

// La bozza resta salvata se si cambia pagina per sbaglio
const key = (orderId) => `bozza-comanda-${orderId}`;
function loadDraft(orderId) {
  try {
    return JSON.parse(sessionStorage.getItem(key(orderId))) || {};
  } catch {
    return {};
  }
}
function saveDraft(orderId, lines) {
  try {
    sessionStorage.setItem(key(orderId), JSON.stringify(lines));
  } catch {
    /* archiviazione non disponibile */
  }
}

export default function ComandaPage() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  // la cassa vede la comanda e gestisce coperti e conto, ma i piatti li inserisce la sala
  const agisce = canComandare(user);
  const { data, error, loading, reload } = useApi(`/tables/${id}/order`, { interval: 5000 });
  const { data: menu } = useApi(agisce ? '/products' : null);
  const { data: cats } = useApi(agisce ? '/categories' : null);
  const [cat, setCat] = useState(null);
  const [lines, setLines] = useState({});
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const [welcome, setWelcome] = useState(null);
  const order = data?.order;
  // Pizza Personality: profilo del cliente abituale seduto al tavolo
  const cid = order?.customer?.id;
  const { data: cp, reload: reloadCp } = useApi(cid && agisce ? `/customers/${cid}` : null);
  const customer = cid && cp?.customer?.id === cid ? cp.customer : null;

  useEffect(() => {
    if (order?.id) setLines(loadDraft(order.id));
  }, [order?.id]);
  useEffect(() => {
    if (!cat && cats?.categories?.length) setCat(cats.categories[0].id);
  }, [cats, cat]);

  const products = useMemo(() => menu?.products || [], [menu]);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;

  const table = data?.table;
  if (!order) {
    return (
      <>
        <PageTitle icon="cloche" back="/tavoli">Tavolo {table?.numero}</PageTitle>
        <div className="card stack">
          <p>Il tavolo non ha una comanda aperta.</p>
          <Link className="btn primary" href="/tavoli">Aprilo dalla mappa tavoli</Link>
        </div>
      </>
    );
  }

  function setLine(pid, patch) {
    setLines((prev) => {
      const cur = prev[pid] || { q: 0, note: '' };
      const nextLine = { ...cur, ...patch };
      const next = { ...prev };
      if (nextLine.q <= 0) delete next[pid];
      else next[pid] = nextLine;
      saveDraft(order.id, next);
      return next;
    });
  }

  // "il solito": aggiunge i piatti alla bozza (si possono sempre togliere prima di inviare)
  function addSolito(list) {
    const ok = list.filter((i) => byId.get(i.productId)?.disponibile);
    const add = {};
    ok.forEach((i) => (add[i.productId] = (add[i.productId] || 0) + i.quantita));
    Object.entries(add).forEach(([pid, q]) => setLine(Number(pid), { q: (lines[pid]?.q || 0) + q }));
    setWelcome(null);
    if (ok.length) toast(`Aggiunto: ${ok.map((i) => `${i.quantita} × ${byId.get(i.productId).nome}`).join(', ')}. Controlla e invia.`);
  }

  async function linkCustomer(c) {
    setPicker(false);
    try {
      await api(`/orders/${order.id}/customer`, { method: 'PATCH', body: { customerId: c.id } });
      const { customer: full } = await api(`/customers/${c.id}`);
      setWelcome(full);
      reload();
      reloadCp();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function unlinkCustomer() {
    if (await act(`/orders/${order.id}/customer`, 'PATCH', { customerId: null })) {
      toast(`${customer?.nome || 'Cliente'} scollegato dal tavolo`);
      reload();
    }
  }

  const draft = Object.entries(lines).filter(([pid, l]) => l.q > 0 && byId.has(Number(pid)));
  const nNew = draft.reduce((s, [, l]) => s + l.q, 0);
  const tNew = draft.reduce((s, [pid, l]) => s + l.q * byId.get(Number(pid)).prezzo, 0);

  async function send() {
    setBusy(true);
    try {
      await api(`/orders/${order.id}/items`, {
        method: 'POST',
        body: { items: draft.map(([pid, l]) => ({ productId: Number(pid), quantita: l.q, note: l.note?.trim() || undefined })) },
      });
      const rep = {};
      draft.forEach(([pid, l]) => {
        const r = byId.get(Number(pid)).reparto;
        rep[r] = (rep[r] || 0) + l.q;
      });
      saveDraft(order.id, {});
      setLines({});
      toast(`Tavolo ${order.table.numero} inviato: ${Object.entries(rep).map(([r, q]) => `${q} ${REPARTO_TO[r]}`).join(', ')}`);
      router.push('/tavoli');
    } catch (e) {
      toast(e.message, 'error');
      setBusy(false);
    }
  }

  async function act(path, method = 'POST', body) {
    try {
      await api(path, { method, body });
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  }

  const visible = products.filter((p) => p.categoryId === cat);

  return (
    <>
      <div className="hrow">
        <div className="row">
          <Link className="back" href="/comande" aria-label="Torna alle comande"><Icon name="back" size={20} /></Link>
          <h1 className="h1" style={{ fontSize: 22 }}>Comanda</h1>
          <span className="pill tnum">Tavolo {order.table.numero}</span>
          {!order.customer && agisce && (
            <button className="btn ghost sm" onClick={() => setPicker(true)}>
              <Icon name="people" size={17} /> Cliente abituale?
            </button>
          )}
        </div>
        <div className="row">
          <span className="sm muted">Coperti</span>
          <Stepper value={order.coperti} min={1} max={40} label="coperti" onChange={async (v) => (await act(`/orders/${order.id}`, 'PATCH', { coperti: v })) && reload()} />
        </div>
      </div>

      {customer && <CustomerStrip c={customer} onSolito={addSolito} onUnlink={unlinkCustomer} onOpen={() => setWelcome(customer)} />}
      {!agisce && (
        <p className="hint"><Icon name="search" size={15} /> Comanda in sola lettura: i piatti li inserisce la sala (o il cliente dal QR). Da qui gestisci coperti, conto e stampa.</p>
      )}

      <div className={agisce ? 'split' : 'stack'}>
        {agisce && (
        <div>
          <div className="tabs" role="tablist">
            {(cats?.categories || []).map((c) => (
              <button key={c.id} role="tab" aria-selected={cat === c.id} className={`tab ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>
                <Icon name={categoryIcon(c.nome)} size={18} /> {c.nome}
              </button>
            ))}
          </div>
          <div className="plist-c">
            {visible.length === 0 && <p className="muted sm">Nessun prodotto in questa categoria.</p>}
            {visible.map((p) => {
              const l = lines[p.id] || { q: 0, note: '' };
              return (
                <div key={p.id} className={`prow ${p.disponibile ? '' : 'na'}`}>
                  <div className="pinfo">
                    <Thumb product={p} />
                    <div style={{ minWidth: 0 }}>
                      <b>{p.nome}</b>
                      <span className="pr">{money(p.prezzo)}</span>
                    </div>
                  </div>
                  {!p.disponibile ? (
                    <span className="pill off">Esaurito</span>
                  ) : l.q > 0 ? (
                    <Stepper value={l.q} min={0} max={50} label={p.nome} onChange={(v) => setLine(p.id, { q: v })} />
                  ) : (
                    <button className="addb" onClick={() => setLine(p.id, { q: 1 })} aria-label={`Aggiungi ${p.nome}`}>
                      <Icon name="plus" size={20} />
                    </button>
                  )}
                  {p.disponibile && l.q > 0 && (
                    <input
                      className="note"
                      maxLength={120}
                      placeholder={`Nota per ${REPARTI[p.reparto].toLowerCase()} (es. senza basilico)`}
                      aria-label={`Nota per ${p.nome}`}
                      value={l.note}
                      onChange={(e) => setLine(p.id, { note: e.target.value })}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
        )}

        <div>
          <section className="card sent">
            <h2 className="h2" style={{ marginBottom: 4 }}>Già inseriti nella comanda</h2>
            {order.items.length ? (
              <ul className="clean">
                {order.items.map((i) => (
                  <li key={i.id} className={i.stato === 'ANNULLATO' ? 'strike' : ''}>
                    <div>
                      {i.quantita} × {i.product.nome}
                      {i.daCliente && <span className="tag qr-tag"><Icon name="phone" size={12} /> dal tavolo</span>}
                      {i.note && <span className="notetxt">{i.note}</span>}
                    </div>
                    <span className="row" style={{ gap: 8 }}>
                      <StatePill stato={i.stato} small />
                      <span className="num" style={{ minWidth: 64, textAlign: 'right' }}>{money(i.quantita * i.prezzoUnitario)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted sm">Ancora niente: aggiungi i piatti e invia.</p>
            )}
            {order.conto.coperto > 0 && (
              <div className="row between num muted" style={{ marginTop: 6 }}>
                <span>Coperto ({order.coperti} × {money(order.conto.copertoUnitario)})</span>
                <span>{money(order.conto.coperto)}</span>
              </div>
            )}
            <div className="row between num" style={{ marginTop: 8, fontWeight: 700, fontSize: 20, borderTop: '2px solid var(--line)', paddingTop: 10 }}>
              <span>Totale</span>
              <span>{money(order.conto.totale)}</span>
            </div>
          </section>
          <div className="row wrap">
            {order.items.length > 0 && order.table.stato !== 'CONTO' && (
              <button className="btn ghost" onClick={async () => (await act(`/orders/${order.id}/request-bill`)) && router.push(`/conto?tavolo=${order.table.id}`)}>
                <Icon name="receipt" size={18} /> Il tavolo chiede il conto
              </button>
            )}
            {!agisce && (
              <Link className="btn primary" href={`/conto?tavolo=${order.table.id}`}><Icon name="coins" size={18} /> Vai alla cassa</Link>
            )}
            {order.items.length > 0 && (
              <a className="btn soft" href={`/stampa/${order.id}`} target="_blank" rel="noopener">
                <Icon name="printer" size={18} /> Stampa comanda
              </a>
            )}
            {order.items.length === 0 && (
              <button className="btn soft" onClick={async () => (await act(`/orders/${order.id}`, 'DELETE')) && (toast(`Tavolo ${order.table.numero} di nuovo libero`), router.push('/tavoli'))}>
                Libera il tavolo (aperto per errore)
              </button>
            )}
          </div>
        </div>
      </div>

      {agisce && (
      <div className="foot">
        {nNew > 0 && (
          <div className="sm muted num" style={{ textAlign: 'center' }}>
            {nNew} {nNew === 1 ? 'piatto nuovo' : 'piatti nuovi'} · {money(tNew)}
          </div>
        )}
        <button className="btn primary big" onClick={send} disabled={!nNew || busy}>
          <Icon name="chef" size={22} /> {busy ? 'Invio…' : 'Invia in cucina'}
        </button>
      </div>
      )}

      {picker && <CustomerPicker onPick={linkCustomer} onClose={() => setPicker(false)} />}
      {welcome && <WelcomeBack c={welcome} onClose={() => setWelcome(null)} onSolito={addSolito} products={products} />}
    </>
  );
}
