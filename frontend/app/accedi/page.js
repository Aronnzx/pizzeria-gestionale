'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AuthCard from '@/components/AuthCard';
import Icon from '@/components/Icon';
import { useAuth } from '@/components/providers';
import { Loading } from '@/components/ui';
import { homeFor, safeNext } from '@/lib/format';

const DEMO = process.env.NEXT_PUBLIC_DEMO_HINT === '1';

function Accedi() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const dest = (u) => (u.ruolo === 'CLIENTE' ? next : homeFor(u));
  useEffect(() => {
    if (!loading && user) router.replace(dest(user));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) return setError('Inserisci email e password.');
    setBusy(true);
    try {
      const u = await login(email.trim(), password);
      router.replace(dest(u));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Bentornato!" subtitle="Accedi per ordinare dal tuo tavolo e vedere il conto.">
      <form className="stack" onSubmit={submit} noValidate>
        <label className="inp">
          <Icon name="mail" />
          <input type="email" autoComplete="email" placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="inp">
          <Icon name="lock" />
          <input type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary big" type="submit" disabled={busy}>{busy ? 'Accesso in corso…' : 'Accedi'}</button>
      </form>
      <Link className="btn soft" href={`/registrati?next=${encodeURIComponent(next)}`}>Non hai un account? <b>Registrati</b></Link>
      {DEMO && (
        <button
          type="button"
          className="chip"
          style={{ alignSelf: 'center' }}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              router.replace(dest(await login('cliente@pizzeria.it', 'pizzeria2026')));
            } catch (err) {
              setError(err.message);
              setBusy(false);
            }
          }}
        >
          <Icon name="sparkle" size={15} /> Entra con il cliente demo
        </button>
      )}
      <p className="sm muted" style={{ textAlign: 'center' }}>
        Lavori nel locale? <Link className="link" href="/login">Accesso del personale</Link>
      </p>
    </AuthCard>
  );
}

export default function AccediPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Accedi />
    </Suspense>
  );
}
