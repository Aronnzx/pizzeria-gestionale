'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Icon from '@/components/Icon';
import { useAuth, useToast } from '@/components/providers';
import { Empty, ErrorBox, Loading, Modal, PageTitle } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { canComandare, canIncassare, hhmm, money } from '@/lib/format';
import { Celebrations, TemplateThumb } from '@/components/Personality';
import { TEMPLATES } from '@/lib/personality';

/** Dopo la chiusura: feste del cliente (traguardi, abitudini) e scontrino di cortesia. */
function ClosedModal({ order, settings, onClose }) {
  const [t, setT] = useState(settings?.scontrinoTemplate || 'il-solito');
  const [dedica, setDedica] = useState('');
  const url = `/stampa/${order.id}?tipo=cortesia&t=${t}${dedica.trim() ? `&d=${encodeURIComponent(dedica.trim())}` : ''}`;
  return (
    <Modal title={`Conto chiuso · Tavolo ${order.table.numero}`} onClose={onClose}>
      <div className="row between num" style={{ fontSize: 20, fontWeight: 700 }}>
        <span>{order.pagamento === 'CARTA' ? 'Pagato con carta' : 'Pagato in contanti'}</span>
        <span>{money(order.totale)}</span>
      </div>
      <Celebrations customer={order.customer} events={order.eventi} />
      <div className="stack" style={{ gap: 8 }}>
        <span className="tag">Scontrino di cortesia (non fiscale)</span>
        <div className="pp-tpick" role="radiogroup" aria-label="Template dello scontrino di cortesia">
          {TEMPLATES.map((x) => (
            <button key={x.key} role="radio" aria-checked={t === x.key} className={t === x.key ? 'on' : ''} onClick={() => setT(x.key)}>
              <TemplateThumb t={x} size={56} />
              <span>{x.nome}</span>
            </button>
          ))}
        </div>
        <div className="field">
          <label htmlFor="dedica">Dedica a mano (facoltativa)</label>
          <input id="dedica" maxLength={60} placeholder="es. Buon compleanno!" value={dedica} onChange={(e) => setDedica(e.target.value)} />
        </div>
      </div>
      <div className="row wrap">
        <a className="btn primary" style={{ flex: 1 }} href={url} target="_blank" rel="noopener">
          <Icon name="printer" size={18} /> Stampa scontrino di cortesia
        </a>
        <button className="btn soft" style={{ flex: 1 }} onClick={onClose}>Fatto</button>
      </div>
    </Modal>
  );
}

function Conto() {
  const { user } = useAuth();
  const cassa = canIncassare(user); // la sala vede il preconto, incassa solo la cassa
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { data, error, loading, reload } = useApi('/tables', { interval: 5000 });
  const open = (data?.tables || [])
    .filter((t) => t.ordine)
    .sort((a, b) => (b.stato === 'CONTO') - (a.stato === 'CONTO') || a.numero - b.numero);
  const wanted = Number(params.get('tavolo'));
  const sel = open.find((t) => t.id === wanted) || open[0];
  const { data: od, reload: reloadOrder } = useApi(sel ? `/orders/${sel.ordine.id}` : null, { interval: 5000 });
  const [closing, setClosing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const { data: st } = useApi('/settings');

  if (loading && !data) return <Loading />;

  const order = od?.order && od.order.id === sel?.ordine.id ? od.order : null;
  const agg = {};
  (order?.items || [])
    .filter((i) => i.stato !== 'ANNULLATO')
    .forEach((i) => {
      const k = `${i.productId}@${i.prezzoUnitario}`;
      agg[k] = agg[k] || { nome: i.product.nome, q: 0, p: i.prezzoUnitario };
      agg[k].q += i.quantita;
    });
  const pending = (order?.items || []).filter((i) => !['SERVITO', 'ANNULLATO'].includes(i.stato)).reduce((s, i) => s + i.quantita, 0);

  async function close() {
    setBusy(true);
    try {
      const { order: o } = await api(`/orders/${order.id}/close`, { method: 'POST', body: { pagamento: closing } });
      toast(`Conto chiuso: Tavolo ${o.table.numero} · ${money(o.totale)}. Tavolo di nuovo libero.`);
      setClosing(null);
      setDone(o);
      router.replace('/conto');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle icon={cassa ? 'coins' : 'receipt'}>{cassa ? 'Cassa' : 'Preconto'}</PageTitle>
      <ErrorBox error={error} onRetry={reload} />
      {!open.length ? (
        <Empty icon="receipt" title="Nessun tavolo aperto">I conti da chiudere compaiono qui.</Empty>
      ) : (
        <>
          <div className="chips">
            {open.map((t) => (
              <button key={t.id} className={`chip ${t.id === sel.id ? 'on' : ''}`} onClick={() => router.replace(`/conto?tavolo=${t.id}`)}>
                <i className="dot" style={{ background: t.stato === 'CONTO' ? 'var(--amber)' : 'var(--red)' }} /> Tavolo {t.numero}
              </button>
            ))}
          </div>
          {!order ? (
            <Loading />
          ) : (
            <div className="split">
              <div>
                <section className="card bill">
                  <div className="bill-h">
                    <b className="h2"><Icon name="table" size={20} /> Tavolo {order.table.numero}</b>
                    <span className="sm muted">{order.coperti} coperti · aperto alle {hhmm(order.apertoIl)}</span>
                    {order.customer && canComandare(user) && (
                      <Link className="sm link" href={`/clienti/${order.customer.id}`}>
                        <Icon name="people" size={15} /> {order.customer.nome}
                      </Link>
                    )}
                  </div>
                  {Object.values(agg).map((a) => (
                    <div className="line" key={`${a.nome}${a.p}`}>
                      <span>{a.q} ×</span>
                      <span>{a.nome}</span>
                      <span>{money(a.q * a.p)}</span>
                    </div>
                  ))}
                  {!Object.keys(agg).length && <p className="muted sm">Nessun piatto ordinato.</p>}
                  {order.conto.coperto > 0 && (
                    <div className="line muted">
                      <span>{order.coperti} ×</span>
                      <span>Coperto</span>
                      <span>{money(order.conto.coperto)}</span>
                    </div>
                  )}
                  <div className="tot">
                    <span>Totale</span>
                    <span>{money(order.conto.totale)}</span>
                  </div>
                </section>
              </div>
              <div>
                {pending > 0 && cassa && (
                  <div className="warnbox">
                    {pending === 1 ? '1 piatto non è ancora stato servito.' : `${pending} piatti non sono ancora stati serviti.`} Puoi chiudere lo stesso, ma controlla con la cucina.
                  </div>
                )}
                {cassa ? (
                  <button className="btn primary big" onClick={() => setClosing('CARTA')}>
                    <Icon name="receipt" size={22} /> Chiudi conto
                  </button>
                ) : (
                  <p className="hint"><Icon name="coins" size={16} /> Il pagamento lo registra la <b>cassa</b>: il tavolo è già nella sua lista{order.table.stato === 'CONTO' ? ' come “conto richiesto”' : ''}.</p>
                )}
                <div className="row wrap">
                  <Link className="btn soft" href={`/comanda/${order.table.id}`}><Icon name="cloche" size={18} /> {canComandare(user) ? 'Apri la comanda' : 'Vedi la comanda'}</Link>
                  <a className="btn soft" href={`/stampa/${order.id}?tipo=conto`} target="_blank" rel="noopener"><Icon name="printer" size={18} /> Stampa preconto</a>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {done && <ClosedModal order={done} settings={st?.settings} onClose={() => setDone(null)} />}

      {closing && order && (
        <Modal title={`Chiudi conto · Tavolo ${order.table.numero}`} onClose={() => setClosing(null)}>
          <div className="row between num" style={{ fontSize: 22, fontWeight: 700 }}>
            <span>Totale</span>
            <span>{money(order.conto.totale)}</span>
          </div>
          <span className="sm muted">Metodo di pagamento</span>
          <div className="pay">
            {['CONTANTI', 'CARTA'].map((p) => (
              <button key={p} className={closing === p ? 'on' : ''} onClick={() => setClosing(p)} aria-pressed={closing === p}>
                {p === 'CARTA' ? 'Carta' : 'Contanti'}
              </button>
            ))}
          </div>
          <button className="btn primary big" onClick={close} disabled={busy}>
            Conferma e libera il tavolo
          </button>
        </Modal>
      )}
    </>
  );
}

export default function ContoPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Conto />
    </Suspense>
  );
}
