/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { Render, TemplateThumb } from '@/components/Personality';
import { useAuth, useToast } from '@/components/providers';
import { ErrorBox, Loading, PageTitle } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { EVENTI, TEMPLATES, templateOf, templateText } from '@/lib/personality';
import { money } from '@/lib/format';

// righe di esempio per l'anteprima
const ESEMPIO = [
  ['2 × Margherita', 15],
  ['1 × Diavola', 9.5],
  ['2 × Birra alla spina 0,4 l', 10],
  ['3 × Coperto', 6],
];

export default function ScontriniPage() {
  const { isOwner } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi('/settings');
  const s = data?.settings;
  const [sel, setSel] = useState(null);
  const [testi, setTesti] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (s && sel === null) {
      setSel(s.scontrinoTemplate);
      setTesti(s.scontrinoTesti || {});
    }
  }, [s, sel]);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!sel) return <Loading />;

  const t = templateOf(sel);
  const shown = templateText({ scontrinoTesti: testi }, sel);
  const edit = testi[sel] || {};
  const changed = JSON.stringify(testi) !== JSON.stringify(s.scontrinoTesti || {});

  function setText(k, v) {
    const cur = { ...(testi[sel] || {}), [k]: v };
    if (!cur[k]) delete cur[k];
    const next = { ...testi, [sel]: cur };
    if (!Object.keys(cur).length) delete next[sel];
    setTesti(next);
  }

  async function save(patch, msg) {
    setBusy(true);
    try {
      const r = await api('/settings', { method: 'PUT', body: patch });
      setData(r);
      setTesti(r.settings.scontrinoTesti || {});
      toast(msg);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const total = ESEMPIO.reduce((x, [, p]) => x + p, 0);

  return (
    <>
      <PageTitle icon="receipt">Studio Scontrini</PageTitle>
      <section className="pp-intro">
        <Render id={EVENTI.scontrino.id} size={88} alt="" className="pp-print" />
        <div>
          <b>Lo scontrino di cortesia</b>
          <span className="sm">
            Un foglietto simpatico da dare al cliente insieme al conto: titolo, messaggio e prezzi veri. Non è uno scontrino fiscale.
            {isOwner ? ' Scegli il template predefinito e personalizza i testi.' : ' Al momento della stampa puoi scegliere un altro template.'}
          </span>
        </div>
      </section>

      <div className="pp-tgrid" role="radiogroup" aria-label="Template">
        {TEMPLATES.map((x) => (
          <button key={x.key} role="radio" aria-checked={sel === x.key} className={sel === x.key ? 'on' : ''} onClick={() => setSel(x.key)}>
            <TemplateThumb t={x} size={110} />
            <b>{x.nome}</b>
            {s.scontrinoTemplate === x.key ? <span className="pill ok xs">Predefinito</span> : !x.img ? <span className="pill off xs">Immagine in arrivo</span> : null}
          </button>
        ))}
      </div>

      <div className="panels2">
        <section className="panel">
          <div className="panel-h"><h2><Icon name="edit" size={20} /> {t.nome}</h2></div>
          {isOwner ? (
            <>
              <div className="field">
                <label htmlFor="tt">Titolo</label>
                <input id="tt" maxLength={40} placeholder={t.titolo} value={edit.titolo || ''} onChange={(e) => setText('titolo', e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="tm">Messaggio</label>
                <textarea id="tm" className="pp-ta" rows={3} maxLength={240} placeholder={t.messaggio} value={edit.messaggio || ''} onChange={(e) => setText('messaggio', e.target.value)} />
              </div>
              <p className="sm muted">Lascia vuoto per usare il testo proposto. Niente nomi o dati dei clienti: la dedica si scrive a mano al momento della stampa.</p>
              <div className="row wrap">
                <button className="btn primary" disabled={busy || !changed} onClick={() => save({ scontrinoTesti: testi }, 'Testi salvati')}>
                  <Icon name="check" size={18} /> Salva i testi
                </button>
                {edit.titolo || edit.messaggio ? (
                  <button className="btn soft" onClick={() => setTesti(Object.fromEntries(Object.entries(testi).filter(([k]) => k !== sel)))}>Ripristina</button>
                ) : null}
                {s.scontrinoTemplate !== sel && (
                  <button className="btn ghost" disabled={busy} onClick={() => save({ scontrinoTemplate: sel }, `“${t.nome}” è il template predefinito`)}>
                    <Icon name="star" size={18} /> Usa come predefinito
                  </button>
                )}
              </div>
              <hr className="pp-hr" />
              <label className="check">
                <input type="checkbox" checked={s.scontrinoImmagine} disabled={busy} onChange={(e) => save({ scontrinoImmagine: e.target.checked }, e.target.checked ? 'Illustrazione stampata' : 'Stampa solo testo')} />
                Stampa l&apos;illustrazione in bianco e nero (se il template ce l&apos;ha)
              </label>
              <label className="check">
                <input type="checkbox" checked={s.animazioni} disabled={busy} onChange={(e) => save({ animazioni: e.target.checked }, e.target.checked ? 'Animazioni attive' : 'Animazioni spente')} />
                Animazioni di Pizza Personality (mascotte, feste dei traguardi)
              </label>
            </>
          ) : (
            <p className="sm muted">Solo il titolare può modificare testi e template predefinito.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-h"><h2><Icon name="printer" size={20} /> Anteprima</h2></div>
          <div className="print pp-receipt pp-preview">
            {t.mono && s.scontrinoImmagine && <img className="pp-mono" src={`/img/personality/print/receipt-${t.key}-mono.png`} alt="" width={140} height={140} />}
            <h1>{s.nomeLocale}</h1>
            <p className="pp-rt">{shown.titolo}</p>
            <p style={{ textAlign: 'center' }}>{shown.messaggio}</p>
            <hr />
            {ESEMPIO.map(([l, p]) => (
              <div className="pl" key={l}><span>{l}</span><span>{money(p)}</span></div>
            ))}
            <hr />
            <div className="pl" style={{ fontWeight: 700 }}><span>TOTALE</span><span>{money(total)}</span></div>
            <hr />
            <p style={{ textAlign: 'center', fontWeight: 700 }}>DOCUMENTO DI CORTESIA</p>
            <p style={{ textAlign: 'center' }}>Non è un documento fiscale</p>
          </div>
          <p className="sm muted">Esempio con prezzi finti. Si stampa dal Conto, dopo “Chiudi conto”.</p>
        </section>
      </div>
    </>
  );
}
