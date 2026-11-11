'use client';
import { Suspense, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Loading } from '@/components/ui';
import { useApi } from '@/lib/api';
import { REPARTI, money } from '@/lib/format';

// Stampa della comanda (per la cucina) o del preconto (per il cliente)
function Stampa() {
  const { id } = useParams();
  const tipo = useSearchParams().get('tipo') === 'conto' ? 'conto' : 'comanda';
  const { data, error } = useApi(`/orders/${id}`);
  const { data: s } = useApi('/settings');
  const o = data?.order;

  useEffect(() => {
    if (o && s) setTimeout(() => window.print(), 300);
  }, [o, s]);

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
