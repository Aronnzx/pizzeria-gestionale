/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { useToast } from '@/components/providers';
import { ErrorBox, Loading, Modal, OwnerOnly, PageTitle, Stepper } from '@/components/ui';
import { Qr, tableUrl } from '@/components/Qr';
import { api, useApi } from '@/lib/api';
import { DAYS_FULL } from '@/lib/format';
import { SALA_IMG } from '@/lib/images';

const STATO = { LIBERO: 'libero', OCCUPATO: 'occupato', CONTO: 'al conto' };
const DEMO = process.env.NEXT_PUBLIC_DEMO_HINT === '1';

/** Riporta i dati demo a "stasera": ordini degli ultimi minuti, incassi di oggi, tavoli e code coerenti. */
function DemoReset() {
  const toast = useToast();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  async function reset() {
    setBusy(true);
    try {
      await api('/settings/demo-reset', { method: 'POST' });
      toast('Dati demo ripristinati: rientra con il tuo account');
      setTimeout(() => (window.location.href = '/login'), 1200);
    } catch (e) {
      toast(e.message, 'error');
      setBusy(false);
    }
  }
  return (
    <section className="card stack">
      <h2 className="h2"><Icon name="clock" size={20} /> Dati demo</h2>
      <p className="sm muted">Ricarica i dati di prova con gli orari di adesso: tavoli aperti con ordini degli ultimi minuti, conti chiusi oggi, code di pizzeria, cucina e bar. Utile prima di una presentazione.</p>
      <button className="btn danger" onClick={() => setAsk(true)}>Reset dati demo</button>
      {ask && (
        <Modal title="Ripristinare i dati demo?" onClose={() => !busy && setAsk(false)}>
          <p>Cancella <b>tutti</b> i dati (ordini, clienti, account creati, modifiche al menù) e ricarica quelli demo. Gli account demo tornano con la password <i>di sempre</i>; tutti dovranno rientrare.</p>
          <div className="frow">
            <button className="btn soft" onClick={() => setAsk(false)} disabled={busy}>Annulla</button>
            <button className="btn primary" onClick={reset} disabled={busy}>{busy ? 'Ripristino…' : 'Sì, ripristina'}</button>
          </div>
        </Modal>
      )}
    </section>
  );
}

function Impostazioni() {
  const toast = useToast();
  const { data, error, loading } = useApi('/settings');
  const { data: td, reload: reloadTables } = useApi('/tables');
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (data && !f) setF({ ...data.settings, coperto: String(data.settings.coperto).replace('.', ',') });
  }, [data, f]);

  if ((loading && !data) || !f) return <Loading />;
  const tables = td?.tables || [];
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setErr('');
    const coperto = Number(String(f.coperto).replace(',', '.'));
    if (!(coperto >= 0)) return setErr('Il coperto deve essere un numero (0 se non lo fai pagare).');
    try {
      await api('/settings', {
        method: 'PUT',
        body: { nomeLocale: f.nomeLocale.trim(), orarioApertura: f.orarioApertura, orarioChiusura: f.orarioChiusura, giornoChiusura: Number(f.giornoChiusura), coperto },
      });
      toast('Impostazioni salvate');
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function tableAction(fn) {
    try {
      await fn();
      reloadTables();
    } catch (e) {
      toast(e.message, 'error');
    }
  }
  const last = tables[tables.length - 1];
  const nextNum = tables.reduce((m, t) => Math.max(m, t.numero), 0) + 1;

  return (
    <>
      <PageTitle icon="gear">Impostazioni</PageTitle>
      <ErrorBox error={error} />
      <div className="hero-img">
        <img src={SALA_IMG} alt="La sala della pizzeria" />
        <div><b>{f.nomeLocale}</b><span className="sm">{tables.length} tavoli · {tables.reduce((s, t) => s + t.posti, 0)} posti a sedere</span></div>
      </div>
      <div className="split">
        <form className="card stack" onSubmit={save}>
          <h2 className="h2">Locale</h2>
          <div className="field"><label htmlFor="i-nome">Nome del locale</label><input id="i-nome" value={f.nomeLocale} onChange={set('nomeLocale')} maxLength={60} /></div>
          <div className="frow">
            <div className="field"><label htmlFor="i-ap">Apertura</label><input id="i-ap" type="time" value={f.orarioApertura} onChange={set('orarioApertura')} /></div>
            <div className="field"><label htmlFor="i-ch">Chiusura</label><input id="i-ch" type="time" value={f.orarioChiusura} onChange={set('orarioChiusura')} /></div>
          </div>
          <div className="frow">
            <div className="field"><label htmlFor="i-cop">Coperto (€ a persona)</label><input id="i-cop" inputMode="decimal" value={f.coperto} onChange={set('coperto')} /></div>
            <div className="field">
              <label htmlFor="i-rip">Giorno di chiusura</label>
              <select id="i-rip" value={f.giornoChiusura} onChange={set('giornoChiusura')}>
                <option value={-1}>Sempre aperto</option>
                {DAYS_FULL.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            </div>
          </div>
          {err && <div className="err" role="alert">{err}</div>}
          <button className="btn primary" type="submit">Salva impostazioni</button>
        </form>
        <section className="card stack" style={{ gap: 6 }}>
          <div className="hrow">
            <h2 className="h2">Tavoli ({tables.length})</h2>
            <div className="row wrap">
              <button className="btn soft sm" disabled={!last || last.stato !== 'LIBERO'} onClick={() => tableAction(() => api(`/tables/${last.id}`, { method: 'DELETE' }))}>
                <Icon name="minus" size={16} /> Ultimo
              </button>
              <button className="btn soft sm" onClick={() => tableAction(() => api('/tables', { method: 'POST', body: { numero: nextNum, posti: 4, zona: 'Sala principale' } }))}>
                <Icon name="plus" size={16} /> Sala
              </button>
              <button className="btn soft sm" onClick={() => tableAction(() => api('/tables', { method: 'POST', body: { numero: nextNum, posti: 4, zona: 'Dehor' } }))}>
                <Icon name="plus" size={16} /> Dehor
              </button>
            </div>
          </div>
          {tables.map((t) => (
            <div key={t.id} className="esa">
              <span>Tavolo {t.numero} <span className="sm muted">· {t.zona} · {STATO[t.stato]}</span></span>
              <Stepper value={t.posti} min={1} max={20} label={`posti tavolo ${t.numero}`} onChange={(v) => tableAction(() => api(`/tables/${t.id}`, { method: 'PUT', body: { posti: v } }))} />
            </div>
          ))}
          <p className="sm muted">Un tavolo con ordini nello storico non si può eliminare.</p>
        </section>
      </div>
      <section className="card stack">
        <div className="hrow">
          <h2 className="h2"><Icon name="qr" size={20} /> QR dei tavoli</h2>
          <a className="btn primary sm" href="/stampa/qr" target="_blank" rel="noopener"><Icon name="printer" size={16} /> Stampa tutti i QR</a>
        </div>
        <p className="sm muted">
          Il cliente inquadra il QR (o scrive il codice) e ordina da quel tavolo con il suo account. Se un QR finisce in mani sbagliate, crea un nuovo codice: il vecchio smette di funzionare.
        </p>
        <div className="qr-grid">
          {tables.map((t) => (
            <div key={t.id} className="qr-card">
              <b>Tavolo {t.numero}</b>
              {t.codice ? <Qr text={tableUrl(t.codice)} size={112} label={`QR del tavolo ${t.numero}`} /> : <span className="qr" style={{ width: 112, height: 112 }} />}
              <code>{t.codice || '…'}</code>
              <button className="btn soft sm" onClick={() => tableAction(() => api(`/tables/${t.id}/codice`, { method: 'POST' }))}>Nuovo codice</button>
            </div>
          ))}
        </div>
      </section>
      {DEMO && <DemoReset />}
    </>
  );
}

export default function ImpostazioniPage() {
  return (
    <OwnerOnly>
      <Impostazioni />
    </OwnerOnly>
  );
}
