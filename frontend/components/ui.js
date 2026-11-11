'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import Icon from './Icon';
import { useAuth } from './providers';
import { STATI } from '@/lib/format';

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <h3>
          {title}
          <button className="xbtn" onClick={onClose} aria-label="Chiudi">
            <Icon name="x" size={18} />
          </button>
        </h3>
        {children}
      </div>
    </div>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99, label = '' }) {
  return (
    <div className="step">
      <button type="button" className="m" onClick={() => onChange(Math.max(min, value - 1))} aria-label={`Meno ${label}`} disabled={value <= min}>
        <Icon name="minus" size={18} />
      </button>
      <output>{value}</output>
      <button type="button" className="p" onClick={() => onChange(Math.min(max, value + 1))} aria-label={`Più ${label}`} disabled={value >= max}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

export function Loading() {
  return (
    <div className="loading" aria-label="Caricamento">
      <div className="spinner" />
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="errbox row between wrap">
      <span>{error.message}</span>
      {onRetry && (
        <button className="btn soft sm" onClick={onRetry}>
          Riprova
        </button>
      )}
    </div>
  );
}

export function Empty({ icon = 'chef', title, children }) {
  return (
    <div className="empty">
      <Icon name={icon} size={44} stroke={1.5} />
      <b>{title}</b>
      {children && <span className="sm">{children}</span>}
    </div>
  );
}

export function StatePill({ stato, small }) {
  const [label, cls] = STATI[stato] || [stato, 'off'];
  return <span className={`pill ${cls} ${small ? 'xs' : ''}`}>{label}</span>;
}

export function PageTitle({ icon, children, back, right }) {
  return (
    <div className="hrow">
      <div className="row">
        {back && (
          <Link className="back" href={back} aria-label="Indietro">
            <Icon name="back" size={20} />
          </Link>
        )}
        <h1 className="h1">
          {icon && <Icon name={icon} size={26} />} {children}
        </h1>
      </div>
      {right}
    </div>
  );
}

/** Schede Dipendenti | Turni della sezione Personale (titolare). */
export function PersonaleTabs({ active }) {
  return (
    <div className="seg" role="tablist">
      <Link href="/dipendenti" role="tab" aria-selected={active === 'dipendenti'} className={`btn sm ${active === 'dipendenti' ? 'primary' : 'soft'}`}>Dipendenti</Link>
      <Link href="/turni" role="tab" aria-selected={active === 'turni'} className={`btn sm ${active === 'turni' ? 'primary' : 'soft'}`}>Turni</Link>
    </div>
  );
}

/** Mostra il contenuto solo al titolare. Il backend blocca comunque con 403. */
export function OwnerOnly({ children }) {
  const { isOwner } = useAuth();
  if (isOwner) return children;
  return (
    <div className="forbid">
      <span className="big403">403</span>
      <h2 className="h2">Sezione riservata al titolare</h2>
      <p>Il tuo account non ha i permessi per questa pagina. Anche chiamando l&apos;API a mano, il server risponde 403.</p>
      <Link className="btn primary" href="/tavoli">
        Torna ai tavoli
      </Link>
    </div>
  );
}
