'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { Thumb } from '@/components/Photo';
import { useAuth, useToast } from '@/components/providers';
import { Empty, ErrorBox, Loading, Modal, PageTitle, StatePill } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { REPARTI, canComandare, minutesSince, repartoDi } from '@/lib/format';

const NEXT = {
  INVIATO: ['IN_PREPARAZIONE', 'Inizia', 'soft'],
  IN_PREPARAZIONE: ['PRONTO', 'Pronto', 'green'],
  PRONTO: ['SERVITO', 'Servito', 'green'],
};

export default function CucinaPage() {
  const { user, isOwner } = useAuth();
  const toast = useToast();
  // pizzeria, cucina e bar: reparto fisso, sola visualizzazione. Lo stato dei piatti lo cambiano solo sala e titolare
  // (anche il backend lo impone); la cassa vede tutte le code ma non le modifica.
  const mio = repartoDi(user);
  const agisce = canComandare(user);
  const [scelto, setReparto] = useState('TUTTI');
  const reparto = mio || scelto;
  const [vista, setVista] = useState('coda');
  const [cancel, setCancel] = useState(null);
  const [esauriti, setEsauriti] = useState(false);
  const [, tick] = useState(0);
  const { data, error, loading, reload } = useApi(`/kitchen/queue?reparto=${reparto}&vista=${vista}`, { interval: 5000 });

  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000); // aggiorna i minuti
    return () => clearInterval(t);
  }, []);

  async function setStato(ids, stato, msg) {
    try {
      await api('/order-items/status', { method: 'PATCH', body: { ids, stato } });
      if (msg) toast(msg);
      reload();
    } catch (e) {
      toast(e.message, 'error');
      reload();
    }
  }

  const batches = data?.batches || [];
  const c = data?.conteggi || { coda: 0, pronti: 0 };

  return (
    <>
      <PageTitle icon={mio === 'FORNO' ? 'pizza' : mio === 'BAR' ? 'cup' : 'chef'} right={agisce && <button className="btn soft sm" onClick={() => setEsauriti(true)}><Icon name="alert" size={16} /> Segna esaurito</button>}>
        {mio ? `Coda ${REPARTI[mio].toLowerCase()}` : 'Cucina'}
      </PageTitle>
      {mio && (
        <p className="hint"><Icon name="search" size={15} /> Sola visualizzazione: vedi i piatti {mio === 'FORNO' ? 'della pizzeria' : mio === 'BAR' ? 'del bar' : 'della cucina'} e il loro stato. Lo stato lo aggiorna la sala; la schermata si aggiorna da sola.</p>
      )}
      {!agisce && !mio && <p className="hint"><Icon name="search" size={15} /> Sola visualizzazione: lo stato dei piatti lo aggiorna la sala.</p>}
      {mio ? null : (
        <div className="chips" role="group" aria-label="Reparto">
          {['TUTTI', 'FORNO', 'CUCINA', 'BAR'].map((r) => (
            <button key={r} className={`chip ${reparto === r ? 'on' : ''}`} onClick={() => setReparto(r)} aria-pressed={reparto === r}>
              {r === 'TUTTI' ? 'Tutti' : REPARTI[r]}
            </button>
          ))}
        </div>
      )}
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={vista === 'coda'} className={`tab ${vista === 'coda' ? 'on' : ''}`} onClick={() => setVista('coda')}>In coda ({c.coda})</button>
        <button role="tab" aria-selected={vista === 'pronti'} className={`tab ${vista === 'pronti' ? 'on' : ''}`} onClick={() => setVista('pronti')}>Pronti ({c.pronti})</button>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? (
        <Loading />
      ) : batches.length ? (
        <div className="kgrid">
          {batches.map((b) => {
            const m = minutesSince(b.inviatoIl);
            const late = vista === 'coda' && m >= 15;
            return (
              <article key={b.key} className={`kcard ${vista === 'pronti' ? 'ready' : ''} ${late ? 'late' : ''}`}>
                <header>
                  <b><Icon name="table" size={20} /> Tavolo {b.tavolo}</b>
                  <span className="elapsed"><Icon name="clock" size={17} /> {m} min</span>
                </header>
                <div>
                  {b.items.map((i) => {
                    const [next, label, cls] = NEXT[i.stato];
                    const puo = agisce;
                    return (
                      <div key={i.id} className="kitem">
                        <div className="row" style={{ alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
                          <Thumb product={i.product} size={46} />
                          <div style={{ minWidth: 0 }}>
                          <div className="nm"><b>{i.quantita} ×</b> {i.product.nome}</div>
                          {i.note && <span className="notetxt">{i.note}</span>}
                          <div className="meta">
                            <StatePill stato={i.stato} small />
                            {!mio && <span className="tag">{REPARTI[i.reparto]}</span>}
                            {i.daCliente && <span className="tag qr-tag"><Icon name="phone" size={12} /> dal tavolo</span>}
                          </div>
                          </div>
                        </div>
                        <div className="acts">
                          {isOwner && (
                            <button className="xbtn" onClick={() => setCancel({ item: i, tavolo: b.tavolo })} aria-label={`Annulla ${i.product.nome}`} title="Annulla (solo titolare)">
                              <Icon name="x" size={18} />
                            </button>
                          )}
                          {puo && (
                            <button
                              className={`btn ${cls} sm`}
                              onClick={() => setStato([i.id], next, next === 'PRONTO' ? `${i.quantita} × ${i.product.nome} pronto per il Tavolo ${b.tavolo}. Avviso inviato alla sala.` : null)}
                            >
                              {label}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {b.items.length > 1 && agisce && (
                  <button
                    className="btn soft sm"
                    onClick={() =>
                      setStato(
                        b.items.map((i) => i.id),
                        vista === 'coda' ? 'PRONTO' : 'SERVITO',
                        vista === 'coda' ? `Tavolo ${b.tavolo}: tutto pronto. Avviso inviato alla sala.` : `Tavolo ${b.tavolo} servito`,
                      )
                    }
                  >
                    {vista === 'coda' ? 'Tutto pronto' : 'Tutto servito'}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <Empty title={vista === 'coda' ? 'Nessuna comanda in coda' : 'Nessun piatto in attesa di essere servito'}>
          {reparto !== 'TUTTI' && !mio ? `Filtro: ${REPARTI[reparto]}. ` : ''}La lista si aggiorna da sola.
        </Empty>
      )}
      <p className="sm muted" style={{ textAlign: 'center' }}>Ordine di arrivo: la comanda più vecchia è in alto. In rosso oltre 15 minuti.</p>

      {cancel && (
        <Modal title="Annullare il piatto?" onClose={() => setCancel(null)}>
          <p><b>{cancel.item.quantita} × {cancel.item.product.nome}</b> del Tavolo {cancel.tavolo}. Sparisce dalla cucina e dal conto.</p>
          <div className="frow">
            <button className="btn soft" onClick={() => setCancel(null)}>No, tienilo</button>
            <button className="btn primary" onClick={() => { setStato([cancel.item.id], 'ANNULLATO', `${cancel.item.product.nome} annullato`); setCancel(null); }}>Sì, annulla</button>
          </div>
        </Modal>
      )}
      {esauriti && <EsauritiModal reparto={reparto} onClose={() => setEsauriti(false)} />}
    </>
  );
}

function EsauritiModal({ reparto, onClose }) {
  const { data, reload } = useApi('/products');
  const toast = useToast();
  const list = (data?.products || []).filter((p) => reparto === 'TUTTI' || p.reparto === reparto);
  async function toggle(p) {
    try {
      await api(`/products/${p.id}/availability`, { method: 'PATCH', body: { disponibile: !p.disponibile } });
      toast(`${p.nome}: ${p.disponibile ? 'segnato esaurito' : 'di nuovo disponibile'}`);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }
  return (
    <Modal title={`Disponibilità${reparto !== 'TUTTI' ? ` · ${REPARTI[reparto]}` : ''}`} onClose={onClose}>
      <p className="sm muted">Un prodotto esaurito non si può più aggiungere alle comande.</p>
      <div>
        {list.map((p) => (
          <div key={p.id} className="esa">
            <span>{p.nome}</span>
            <button className={`pill ${p.disponibile ? 'ok' : 'off'}`} onClick={() => toggle(p)}>
              {p.disponibile ? 'Disponibile' : 'Esaurito'}
            </button>
          </div>
        ))}
      </div>
      <button className="btn soft" onClick={onClose}>Fatto</button>
    </Modal>
  );
}
