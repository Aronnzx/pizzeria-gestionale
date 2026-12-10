'use client';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { Empty, ErrorBox, Loading, PageTitle } from '@/components/ui';
import { useAuth } from '@/components/providers';
import { useApi } from '@/lib/api';
import { canComandare, minutesSince, money } from '@/lib/format';

const FASE = {
  INVIATO: ['In cucina', 'warn'],
  IN_PREPARAZIONE: ['In preparazione', 'bad'],
  PRONTO: ['Pronto da servire', 'ok'],
  SERVITO: ['Tutto servito', 'off'],
  VUOTA: ['Da ordinare', 'off'],
};

export default function ComandePage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi('/tables', { interval: 5000 });
  if (loading && !data) return <Loading />;
  const open = (data?.tables || []).filter((t) => t.ordine).sort((a, b) => new Date(a.ordine.apertoIl) - new Date(b.ordine.apertoIl));
  const totale = open.reduce((s, t) => s + t.ordine.totale, 0);

  return (
    <>
      <PageTitle icon="clipboard" right={canComandare(user) && <Link className="btn primary sm" href="/tavoli"><Icon name="plus" size={16} /> Nuova comanda</Link>}>
        Comande attive
      </PageTitle>
      <ErrorBox error={error} onRetry={reload} />
      <div className="chips">
        <span className="pill bad">{open.length} comande aperte</span>
        <span className="pill warn">{open.reduce((s, t) => s + t.ordine.inCucina, 0)} piatti in cucina</span>
        <span className="pill off">{money(totale)} in corso</span>
      </div>
      {open.length ? (
        <div className="plist">
          {open.map((t) => {
            const [label, cls] = FASE[t.ordine.fase] || FASE.SERVITO;
            return (
              <article key={t.id} className="card stack" style={{ gap: 10 }}>
                <div className="row between">
                  <div>
                    <b style={{ fontSize: 19 }}>Tavolo {t.numero}</b>
                    <div className="sm muted">
                      {t.zona} · <Icon name="person" size={13} /> {t.ordine.coperti} · aperto da {minutesSince(t.ordine.apertoIl)} min
                    </div>
                  </div>
                  <b className="num" style={{ fontSize: 19 }}>{money(t.ordine.totale)}</b>
                </div>
                <div className="chips">
                  <span className={`pill ${cls}`}>{t.stato === 'CONTO' ? 'Conto richiesto' : label}</span>
                  <span className="pill off">{t.ordine.piatti} piatti</span>
                  {t.ordine.inCucina > 0 && <span className="pill warn">{t.ordine.inCucina} in cucina</span>}
                  {t.ordine.pronti.length > 0 && <span className="pill ok">{t.ordine.pronti.length} pronti</span>}
                  {t.ordine.cliente && <span className="pill warn"><Icon name="people" size={13} /> {t.ordine.cliente.nome}</span>}
                </div>
                <div className="frow">
                  <Link className="btn ghost" href={`/comanda/${t.id}`}><Icon name="cloche" size={18} /> Comanda</Link>
                  <Link className="btn soft" href={`/conto?tavolo=${t.id}`}><Icon name="receipt" size={18} /> Conto</Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty icon="clipboard" title="Nessuna comanda aperta">Apri un tavolo dalla pagina Tavoli per iniziare.</Empty>
      )}
    </>
  );
}
