'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Logo } from '@/components/Icon';
import { useAuth } from '@/components/providers';
import { Qr, tableUrl } from '@/components/Qr';
import { Loading } from '@/components/ui';
import { useApi } from '@/lib/api';

/** Foglio da stampare con il QR di ogni tavolo (da ritagliare e mettere sul tavolo). */
export default function StampaQr() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const owner = user?.ruolo === 'OWNER';
  const { data } = useApi(owner ? '/tables' : null);
  const { data: s } = useApi(owner ? '/settings' : null);

  useEffect(() => {
    if (!loading && !owner) router.replace('/login');
  }, [loading, owner, router]);

  if (!data || !s) return <Loading />;
  return (
    <div className="qr-print">
      <div className="noprint row between" style={{ padding: 12 }}>
        <span>{data.tables.length} QR pronti. Stampa su A4 e ritaglia lungo i bordi.</span>
        <button className="btn primary" onClick={() => window.print()}>Stampa</button>
      </div>
      <div className="qr-sheet">
        {data.tables.filter((t) => t.codice).map((t) => (
          <div key={t.id} className="qr-ticket">
            <div className="qr-ticket-h"><Logo width={34} /> <b>{s.settings.nomeLocale}</b></div>
            <span className="qr-ticket-n">Tavolo {t.numero}</span>
            <Qr text={tableUrl(t.codice)} size={150} label={`QR del tavolo ${t.numero}`} />
            <span>Inquadra per ordinare dal telefono</span>
            <small>oppure vai su <b>{typeof window !== 'undefined' ? window.location.host : ''}/ordina</b> e scrivi il codice <b>{t.codice}</b></small>
          </div>
        ))}
      </div>
    </div>
  );
}
