'use client';
import { PublicFooter, PublicHeader } from './Shop';
import { useApi } from '@/lib/api';

/** Pagina informativa pubblica (come funziona, privacy, termini) con intestazione e piè di pagina del sito. */
export default function InfoPage({ kicker, title, intro, children }) {
  const { data } = useApi('/public/info');
  const nome = data?.locale.nomeLocale || 'Pizzeria Il Forno';
  return (
    <div className="pub">
      <PublicHeader nome={nome} />
      <main className="pub-main pub-doc">
        {kicker && <span className="pub-kicker dark">{kicker}</span>}
        <h1>{title}</h1>
        {intro && <p className="pub-lead">{intro}</p>}
        {children}
      </main>
      <PublicFooter nome={nome} locale={data?.locale} />
    </div>
  );
}
