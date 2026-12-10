'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { Avatar, NewCustomerForm, Render } from '@/components/Personality';
import { Empty, ErrorBox, Loading, Modal, PageTitle } from '@/components/ui';
import { useApi } from '@/lib/api';
import { EVENTI } from '@/lib/personality';

const dateShort = (d) => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });

export default function ClientiPage() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const { data, error, loading, reload } = useApi(`/customers${debounced ? `?q=${encodeURIComponent(debounced)}` : ''}`, { interval: 20000 });
  const list = data?.customers || [];
  const seduti = list.filter((c) => c.tavolo !== null).length;

  return (
    <>
      <PageTitle
        icon="people"
        right={
          <button className="btn primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={18} /> Nuovo cliente
          </button>
        }
      >
        Clienti
      </PageTitle>

      <section className="pp-intro">
        <Render id={EVENTI.bentornato.id} size={88} alt="" className="pp-in" />
        <div>
          <b>Pizza Personality</b>
          <span className="sm">
            I clienti abituali che hanno accettato di essere ricordati: abitudini, traguardi e “il solito”. Visibile solo al personale.
            {seduti > 0 && <> Stasera in sala: <b>{seduti}</b>.</>}
          </span>
        </div>
      </section>

      <div className="inp">
        <Icon name="search" size={20} />
        <input placeholder="Cerca per nome o telefono" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca cliente" />
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? (
        <Loading />
      ) : !list.length ? (
        <Empty icon="people" title={debounced ? 'Nessun cliente trovato' : 'Ancora nessun cliente abituale'}>
          Crea un profilo quando un cliente è d&apos;accordo, oppure collegalo dalla comanda con “Cliente abituale?”.
        </Empty>
      ) : (
        <div className="pp-grid">
          {list.map((c) => (
            <Link key={c.id} href={`/clienti/${c.id}`} className="pp-card">
              <Avatar k={c.avatar} size={64} className="pp-in" />
              <div className="pp-cb">
                <b>{c.nome}</b>
                <span className="pp-title">{c.titolo}</span>
                <span className="sm muted">
                  {c.visite === 1 ? '1 visita' : `${c.visite} visite`}
                  {c.ultimaVisita ? ` · ultima ${dateShort(c.ultimaVisita)}` : ''}
                </span>
                {c.preferito && <span className="sm pp-pref1">Preferito: {c.preferito}</span>}
                {c.account && <span className="tag qr-tag" style={{ marginLeft: 0 }}><Icon name="phone" size={12} /> Ordina dal telefono</span>}
                {c.abitudini.length > 0 && (
                  <span className="pp-tags">
                    {c.abitudini.map((a) => (
                      <span key={a} className="pill off xs">{a}</span>
                    ))}
                  </span>
                )}
              </div>
              {c.tavolo !== null && <span className="pill ok xs pp-seat">Tavolo {c.tavolo}</span>}
            </Link>
          ))}
        </div>
      )}

      {creating && (
        <Modal title="Nuovo cliente abituale" onClose={() => setCreating(false)}>
          <NewCustomerForm onCreated={(c) => router.push(`/clienti/${c.id}`)} onCancel={() => setCreating(false)} />
        </Modal>
      )}
    </>
  );
}
