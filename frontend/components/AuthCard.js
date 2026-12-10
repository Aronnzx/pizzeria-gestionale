/* eslint-disable @next/next/no-img-element */
'use client';
import Link from 'next/link';
import { Logo } from './Icon';
import { SALA_IMG } from '@/lib/images';

/** Cornice delle pagine Accedi e Registrati dei clienti. */
export default function AuthCard({ title, subtitle, children, nome = 'Pizzeria Il Forno' }) {
  return (
    <div className="pub pub-auth">
      <div className="pub-auth-side">
        <img src={SALA_IMG} alt="" />
        <Link href="/" className="pub-brand" aria-label="Torna al menù">
          <Logo width={46} />
          <span><b>{nome}</b></span>
        </Link>
        <p>Ordina dal tavolo, segui i tuoi piatti e chiedi il conto dal telefono.</p>
      </div>
      <div className="pub-auth-main">
        <div className="pub-auth-card">
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
