/* eslint-disable @next/next/no-img-element */
'use client';
import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Loading } from '@/components/ui';
import { useApi } from '@/lib/api';
import { REPARTI, money } from '@/lib/format';
import { Render } from '@/components/Personality';
import { EVENTI, templateOf, templateText } from '@/lib/personality';

// Stampa della comanda (per la cucina), del preconto o dello scontrino di cortesia (per il cliente)
function Stampa() {
  const { id } = useParams();
  const params = useSearchParams();
  const tipo = ['conto', 'cortesia'].includes(params.get('tipo')) ? params.get('tipo') : 'comanda';
  const { data, error } = useApi(`/orders/${id}`);
  const { data: s } = useApi('/settings');
  const [imgReady, setImgReady] = useState(false);
  const o = data?.order;
  const tpl = templateOf(params.get('t') || s?.settings.scontrinoTemplate);
  const withImg = tipo === 'cortesia' && tpl.mono && s?.settings.scontrinoImmagine;

  useEffect(() => {
    // lo scontrino di cortesia aspetta l'illustrazione, così esce anche sulla carta
    if (o && s && (!withImg || imgReady)) {
      const t = setTimeout(() => window.print(), 300);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [o, s, withImg, imgReady]);

  if (error) return <p className="print">{error.message}</p>;
  if (!o || !s) return <Loading />;
  const live = o.items.filter((i) => i.stato !== 'ANNULLATO');
  const now = new Date().toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });

  if (tipo === 'comanda') {
    const byRep = {};
    live.filter((i) => i.stato !== 'SERVITO').forEach((i) => (byRep[i.reparto] = byRep[i.reparto] || []).push(i));
    return (
      <div className="print">
        <h1>COMANDA · TAVOLO {o.table.numero}</h1>
        <p style={{ textAlign: 'center' }}>{now} · {o.coperti} coperti · {o.user.nome}</p>
        {Object.entries(byRep).map(([r, items]) => (
          <div key={r}>
            <hr />
            <b>{REPARTI[r].toUpperCase()}</b>
            {items.map((i) => (
              <div key={i.id}>
                <div className="pl"><span>{i.quantita} × {i.product.nome}</span></div>
                {i.note && <div>   ↳ {i.note}</div>}
              </div>
            ))}
          </div>
        ))}
        {!Object.keys(byRep).length && <p>Tutti i piatti sono già stati serviti.</p>}
        <hr />
        <button className="btn soft noprint" onClick={() => window.print()}>Stampa di nuovo</button>
      </div>
    );
  }
  if (tipo === 'cortesia') {
    const txt = templateText(s.settings, tpl.key);
    const dedica = (params.get('d') || '').slice(0, 60);
    const quando = new Date(o.chiusoIl || Date.now()).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
    return (
      <>
        <div className="noprint pp-ready">
          <Render id={EVENTI.scontrino.id} size={96} alt="" className="pp-print" />
          <div>
            <b>Scontrino di cortesia pronto</b>
            <span className="sm muted">Template “{tpl.nome}”. Se la stampa non parte, usa il pulsante qui sotto.</span>
          </div>
        </div>
        <div className={`print pp-receipt ${tpl.key}`}>
          {withImg && (
            <img className="pp-mono" src={`/img/personality/print/receipt-${tpl.key}-mono.png`} alt="" width={160} height={160} onLoad={() => setImgReady(true)} onError={() => setImgReady(true)} />
          )}
          <h1>{s.settings.nomeLocale}</h1>
          <p className="pp-rt">{txt.titolo}</p>
          <p style={{ textAlign: 'center' }}>{txt.messaggio}</p>
          {dedica && <p className="pp-ded">“{dedica}”</p>}
          <hr />
          {live.map((i) => (
            <div className="pl" key={i.id}><span>{i.quantita} × {i.product.nome}</span><span>{money(i.quantita * i.prezzoUnitario)}</span></div>
          ))}
          {o.conto.coperto > 0 && <div className="pl"><span>{o.coperti} × Coperto</span><span>{money(o.conto.coperto)}</span></div>}
          <hr />
          <div className="pl" style={{ fontWeight: 700, fontSize: 18 }}><span>TOTALE</span><span>{money(o.totale ?? o.conto.totale)}</span></div>
          {o.pagamento && <div className="pl"><span>Pagato</span><span>{o.pagamento === 'CARTA' ? 'Carta' : 'Contanti'}</span></div>}
          <p style={{ textAlign: 'center', marginTop: 6 }}>Tavolo {o.table.numero} · {quando}</p>
          <hr />
          <p style={{ textAlign: 'center', fontWeight: 700 }}>DOCUMENTO DI CORTESIA</p>
          <p style={{ textAlign: 'center' }}>Non è un documento fiscale</p>
          <button className="btn soft noprint" onClick={() => window.print()}>Stampa di nuovo</button>
        </div>
      </>
    );
  }

  return (
    <div className="print">
      <h1>{s.settings.nomeLocale}</h1>
      <p style={{ textAlign: 'center' }}>PRECONTO · Tavolo {o.table.numero}<br />{now}</p>
      <hr />
      {live.map((i) => (
        <div className="pl" key={i.id}><span>{i.quantita} × {i.product.nome}</span><span>{money(i.quantita * i.prezzoUnitario)}</span></div>
      ))}
      {o.conto.coperto > 0 && <div className="pl"><span>{o.coperti} × Coperto</span><span>{money(o.conto.coperto)}</span></div>}
      <hr />
      <div className="pl" style={{ fontWeight: 700, fontSize: 18 }}><span>TOTALE</span><span>{money(o.conto.totale)}</span></div>
      <hr />
      <p style={{ textAlign: 'center' }}>Non è un documento fiscale</p>
      <button className="btn soft noprint" onClick={() => window.print()}>Stampa di nuovo</button>
    </div>
  );
}

export default function StampaPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Stampa />
    </Suspense>
  );
}
