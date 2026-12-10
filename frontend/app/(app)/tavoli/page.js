'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { useAuth, useToast } from '@/components/providers';
import { canComandare } from '@/lib/format';
import { TableCell, TableLegend, useTableActions, zoneOf } from '@/components/Tables';
import { ErrorBox, Loading, PageTitle } from '@/components/ui';
import { api, useApi } from '@/lib/api';

export default function TavoliPage() {
  const { data, error, loading, reload } = useApi('/tables', { interval: 5000 });
  const toast = useToast();
  const { user } = useAuth();
  const [zona, setZona] = useState(null);
  const { onTable, modal } = useTableActions(reload);

  if (loading && !data) return <Loading />;
  const tables = data?.tables || [];
  const zones = zoneOf(tables);
  const z = zona && zones.includes(zona) ? zona : zones[0];
  const inZone = tables.filter((t) => (t.zona || 'Sala principale') === z);
  const ready = tables.filter((t) => t.ordine?.pronti.length);
  const reserved = tables.filter((t) => !t.ordine && t.riservatoAlle).sort((a, b) => a.riservatoAlle.localeCompare(b.riservatoAlle));

  async function served(t) {
    try {
      await api('/order-items/status', { method: 'PATCH', body: { ids: t.ordine.pronti.map((p) => p.id), stato: 'SERVITO' } });
      toast(`Tavolo ${t.numero} servito`);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <PageTitle icon="table" right={<span className="pill off">{tables.length} tavoli · {tables.reduce((s, t) => s + t.posti, 0)} posti</span>}>Tavoli</PageTitle>
      <ErrorBox error={error} onRetry={reload} />
      <div className="split">
        <section className="panel">
          <div className="panel-h">
            <div className="seg" role="group" aria-label="Zona">
              {zones.map((name) => (
                <button key={name} className={name === z ? 'on' : ''} onClick={() => setZona(name)} aria-pressed={name === z}>
                  {name} ({tables.filter((t) => (t.zona || 'Sala principale') === name).length})
                </button>
              ))}
            </div>
          </div>
          <div className="tgrid">{inZone.map((t) => <TableCell key={t.id} t={t} onClick={onTable} />)}</div>
          <TableLegend tables={inZone} all={tables} zona={z} />
        </section>
        <div>
          {ready.length > 0 && (
            <section className="card serve">
              <h2 className="h2"><Icon name="bell" size={18} /> Da servire</h2>
              <ul className="clean">
                {ready.map((t) => (
                  <li key={t.id}>
                    <div>
                      <b>Tavolo {t.numero}</b>
                      <div className="sm muted">{t.ordine.pronti.map((p) => `${p.quantita} × ${p.nome}`).join(', ')}</div>
                    </div>
                    {canComandare(user) && <button className="btn green sm" onClick={() => served(t)}><Icon name="check" size={16} /> Servito</button>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card stack" style={{ gap: 8 }}>
            <h2 className="h2"><Icon name="clock" size={18} /> Prenotazioni di stasera</h2>
            {reserved.length ? (
              <ul className="clean">
                {reserved.map((t) => (
                  <li key={t.id} className="esa">
                    <span><b>{t.riservatoAlle}</b> · Tavolo {t.numero}{t.riservatoNome ? ` · ${t.riservatoNome}` : ''}</span>
                    <button className="btn soft sm" onClick={() => onTable(t)}>Gestisci</button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="sm muted">Nessuna prenotazione. Tocca un tavolo libero e scegli “Prenota per stasera”.</p>
            )}
          </section>
          <p className="hint">Tavolo <b>libero</b>: aprilo o prenotalo. <b>Occupato</b>: apre la comanda. <b>Giallo</b>: conto richiesto. Si aggiorna da solo ogni 5 secondi.</p>
        </div>
      </div>
      {modal}
    </>
  );
}
