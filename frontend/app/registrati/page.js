'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AuthCard from '@/components/AuthCard';
import Icon from '@/components/Icon';
import { useAuth } from '@/components/providers';
import { Loading } from '@/components/ui';
import { homeFor, safeNext } from '@/lib/format';

function Registrati() {
  const { user, loading, register } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [f, setF] = useState({ nome: '', email: '', password: '', telefono: '', ricordami: true, privacy: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  useEffect(() => {
    if (!loading && user) router.replace(user.ruolo === 'CLIENTE' ? next : homeFor(user));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (f.nome.trim().length < 2) return setError('Scrivi il tuo nome.');
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setError('Controlla l’email.');
    if (f.password.length < 8) return setError('La password deve avere almeno 8 caratteri.');
    if (!f.privacy) return setError('Per creare l’account serve accettare il trattamento dei dati.');
    setBusy(true);
    try {
      await register({ nome: f.nome.trim(), email: f.email.trim(), password: f.password, telefono: f.telefono.trim(), ricordami: f.ricordami });
      router.replace(next);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Crea il tuo account" subtitle="Serve solo per ordinare dal tavolo: ci vuole un minuto.">
      <form className="stack" onSubmit={submit} noValidate>
        <label className="inp"><Icon name="user" /><input autoComplete="given-name" placeholder="Nome" aria-label="Nome" maxLength={40} value={f.nome} onChange={set('nome')} /></label>
        <label className="inp"><Icon name="mail" /><input type="email" autoComplete="email" placeholder="Email" aria-label="Email" value={f.email} onChange={set('email')} /></label>
        <label className="inp"><Icon name="lock" /><input type="password" autoComplete="new-password" placeholder="Password (almeno 8 caratteri)" aria-label="Password" value={f.password} onChange={set('password')} /></label>
        <label className="inp"><Icon name="phone" /><input type="tel" autoComplete="tel" placeholder="Telefono (facoltativo)" aria-label="Telefono" maxLength={20} value={f.telefono} onChange={set('telefono')} /></label>
        <label className="check pp-consent">
          <input type="checkbox" checked={f.ricordami} onChange={set('ricordami')} />
          <span>
            <b>Ricordami (Pizza Personality)</b>
            <span className="sm muted" style={{ display: 'block', fontWeight: 400 }}>Il locale ricorda i tuoi piatti preferiti e i traguardi delle visite. Puoi toglierlo quando vuoi.</span>
          </span>
        </label>
        <label className="check pp-consent">
          <input type="checkbox" checked={f.privacy} onChange={set('privacy')} />
          <span className="sm" style={{ fontWeight: 500 }}>Accetto che il locale usi nome, email e ordini per gestire il mio account e i miei ordini.</span>
        </label>
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary big" type="submit" disabled={busy}>{busy ? 'Creo l’account…' : 'Crea account e continua'}</button>
      </form>
      <Link className="btn soft" href={`/accedi?next=${encodeURIComponent(next)}`}>Hai già un account? <b>Accedi</b></Link>
    </AuthCard>
  );
}

export default function RegistratiPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Registrati />
    </Suspense>
  );
}
