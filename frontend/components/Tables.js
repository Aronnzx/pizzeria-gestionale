'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from './Icon';
import { useToast } from './providers';
import { Modal, Stepper } from './ui';
import { api } from '@/lib/api';
import { minutesSince } from '@/lib/format';

export const zoneOf = (tables) => [...new Set(tables.map((t) => t.zona || 'Sala principale'))];

export function TableCell({ t, onClick }) {
  const o = t.ordine;
  if (o) {
    const cls = t.stato === 'CONTO' ? 'bill' : 'busy';
    return (
      <button className={`tcell ${cls}`} onClick={() => onClick(t)} aria-label={`Tavolo ${t.numero}, ${t.stato === 'CONTO' ? 'conto richiesto' : 'occupato'}`}>
        <b>T{t.numero}</b>
        <span><Icon name="person" size={14} /> {o.coperti}</span>
        <span><Icon name="clock" size={14} /> {t.stato === 'CONTO' ? 'Conto' : `${minutesSince(o.apertoIl)} min`}</span>
        {o.pronti.length > 0 && <i className="ok" title="Piatti pronti da servire"><Icon name="check" size={12} stroke={3} /></i>}
      </button>
    );
  }
  if (t.riservatoAlle) {
    return (
      <button className="tcell res" onClick={() => onClick(t)} aria-label={`Tavolo ${t.numero}, riservato alle ${t.riservatoAlle}`}>
        <b>T{t.numero}</b>
        <span>Riservato</span>
        <span className="t"><Icon name="clock" size={14} /> {t.riservatoAlle}</span>
      </button>
    );
  }
  return (
    <button className="tcell free" onClick={() => onClick(t)} aria-label={`Tavolo ${t.numero}, libero, ${t.posti} posti`}>
      <b>T{t.numero}</b>
      <span className="mid">Libero</span>
    </button>
  );
}

/** Tavoli e posti di tutto il locale: la stessa cifra in dashboard, Tavoli, Impostazioni e Report. */
export const capienza = (tables) => ({ tavoli: tables.length, posti: tables.reduce((s, t) => s + t.posti, 0) });

export function TableLegend({ tables, all, zona }) {
  const free = tables.filter((t) => !t.ordine && !t.riservatoAlle).length;
  const busy = tables.filter((t) => t.ordine).length;
  const res = tables.filter((t) => !t.ordine && t.riservatoAlle).length;
  const z = capienza(tables);
  const tot = capienza(all || tables);
  return (
    <div className="tlegend">
      <span><i className="dot" style={{ background: 'var(--green)' }} /> Libero ({free})</span>
      <span><i className="dot" style={{ background: 'var(--red)' }} /> Occupato ({busy})</span>
      <span><i className="dot" style={{ background: '#e6ddd2' }} /> Riservato ({res})</span>
      <span className="cap">
        {all && zona ? `${zona}: ${z.tavoli} tavoli, ${z.posti} posti · ` : ''}
        <b>Locale: {tot.tavoli} tavoli, {tot.posti} posti</b>
      </span>
    </div>
  );
}

/**
 * Comportamento del tocco su un tavolo, uguale in dashboard e nella pagina Tavoli:
 * libero → apri o prenota · occupato → comanda · conto richiesto → conto.
 */
export function useTableActions(reload) {
  const router = useRouter();
  const toast = useToast();
  const [sheet, setSheet] = useState(null);

  function onTable(t) {
    if (t.stato === 'CONTO') return router.push(`/conto?tavolo=${t.id}`);
    if (t.ordine) return router.push(`/comanda/${t.id}`);
    setSheet({ table: t, coperti: Math.min(2, t.posti), mode: 'open' });
  }

  async function openTable() {
    try {
      await api(`/tables/${sheet.table.id}/orders`, { method: 'POST', body: { coperti: sheet.coperti } });
      toast(`Tavolo ${sheet.table.numero} aperto · ${sheet.coperti} coperti`);
      router.push(`/comanda/${sheet.table.id}`);
    } catch (e) {
      toast(e.message, 'error');
      setSheet(null);
      reload?.();
    }
  }

  async function reserve(ora, nome) {
    try {
      await api(`/tables/${sheet.table.id}/reservation`, { method: 'PATCH', body: { ora, nome } });
      toast(ora ? `Tavolo ${sheet.table.numero} riservato alle ${ora}` : `Prenotazione del tavolo ${sheet.table.numero} annullata`);
      setSheet(null);
      reload?.();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  const modal = sheet && (
    <Modal title={`Tavolo ${sheet.table.numero} · ${sheet.table.zona}`} onClose={() => setSheet(null)}>
      {sheet.mode === 'open' ? (
        <>
          {sheet.table.riservatoAlle && (
            <div className="warnbox">
              Riservato alle {sheet.table.riservatoAlle}{sheet.table.riservatoNome ? ` per ${sheet.table.riservatoNome}` : ''}. Se il cliente è arrivato, apri il tavolo.
            </div>
          )}
          <p className="muted">Quante persone si sono sedute? Il tavolo ha {sheet.table.posti} posti.</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Stepper value={sheet.coperti} min={1} max={40} label="coperti" onChange={(v) => setSheet({ ...sheet, coperti: v })} />
          </div>
          {sheet.coperti > sheet.table.posti && <p className="warnbox">Più persone dei posti: aggiungi una sedia o unisci un tavolo.</p>}
          <button className="btn primary big" onClick={openTable}>Apri tavolo e prendi la comanda</button>
          {sheet.table.riservatoAlle ? (
            <button className="btn soft" onClick={() => reserve(null, '')}>Annulla la prenotazione</button>
          ) : (
            <button className="btn soft" onClick={() => setSheet({ ...sheet, mode: 'reserve', ora: '20:30', nome: '' })}>
              <Icon name="clock" size={18} /> Prenota per stasera
            </button>
          )}
        </>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); reserve(sheet.ora, sheet.nome.trim()); }}>
          <div className="frow">
            <div className="field"><label htmlFor="r-ora">Orario</label><input id="r-ora" type="time" value={sheet.ora} onChange={(e) => setSheet({ ...sheet, ora: e.target.value })} required /></div>
            <div className="field"><label htmlFor="r-nome">Nome</label><input id="r-nome" value={sheet.nome} onChange={(e) => setSheet({ ...sheet, nome: e.target.value })} placeholder="Es. Rossi" maxLength={60} /></div>
          </div>
          <button className="btn primary big" type="submit">Riserva il tavolo</button>
          <button type="button" className="btn soft" onClick={() => setSheet({ ...sheet, mode: 'open' })}>Indietro</button>
        </form>
      )}
    </Modal>
  );

  return { onTable, modal };
}
