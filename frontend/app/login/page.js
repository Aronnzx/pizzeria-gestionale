'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Icon, { Logo } from '@/components/Icon';
import { useAuth } from '@/components/providers';
import { homeFor } from '@/lib/format';
import { SALA_IMG } from '@/lib/images';

const DEMO = process.env.NEXT_PUBLIC_DEMO_HINT === '1';
// Account demo: un tocco e si entra, senza mostrare email e password sulla pagina
const DEMO_PASSWORD = 'pizzeria2026';
const DEMO_ACCOUNTS = [
  ['titolare@pizzeria.it', 'Titolare', 'crown'],
  ['cassa@pizzeria.it', 'Cassa', 'coins'],
  ['marco@pizzeria.it', 'Sala', 'table'],
  ['luca@pizzeria.it', 'Pizzeria', 'pizza'],
  ['giulia@pizzeria.it', 'Cucina', 'chef'],
  ['bar@pizzeria.it', 'Bar', 'cup'],
  ['cliente@pizzeria.it', 'Cliente', 'person'],
];

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace(homeFor(user));
  }, [user, loading, router]);

  async function submit(e, demo) {
    e?.preventDefault();
    setError('');
    const [em, pw] = demo ? [demo, DEMO_PASSWORD] : [email.trim(), password];
    if (!em || !pw) return setError('Inserisci email e password.');
    setBusy(true);
    try {
      const u = await login(em, pw);
      router.replace(homeFor(u));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="bgimg" src={SALA_IMG} alt="" />
        <Logo width={110} />
        <b>PIZZERIA</b>
        <small>GESTIONALE</small>
        <div className="flag">
          <i style={{ background: '#3e8e41' }} />
          <i style={{ background: '#fff' }} />
          <i style={{ background: '#e8b4a8' }} />
        </div>
        <svg className="hills" viewBox="0 0 400 70" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 70V38c40-14 80-22 130-12s90 18 140 4 90-20 130-10v50z" fill="#9c2019" />
          <path d="M0 70V54c60-10 120-12 200-4s140 6 200-2v22z" fill="#86190f" />
          <path d="M0 70h400v-6H0z" fill="#fbf4ec" />
        </svg>
      </div>
      <form className="lform" onSubmit={submit} noValidate>
        <h1>Accedi al gestionale</h1>
        <p>Titolare, cassa, sala, pizzeria, cucina e bar</p>
        <label className="inp">
          <Icon name="mail" />
          <input type="email" autoComplete="username" placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="inp">
          <Icon name="lock" />
          <input type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && (
          <div className="err" role="alert">
            {error}
          </div>
        )}
        <button className="btn primary big" type="submit" disabled={busy}>
          {busy ? 'Accesso in corso…' : 'Accedi'}
        </button>
        <p className="sm muted" style={{ textAlign: 'center' }}>
          Sei un cliente? <Link className="link" href="/accedi">Accedi qui</Link> · <Link className="link" href="/">Guarda il menù</Link>
        </p>
        {DEMO && (
          <details className="demo">
            <summary className="sm">Account demo per l&apos;esame</summary>
            <span className="sm muted">Tocca un ruolo per entrare subito con il suo account demo.</span>
            <div className="chips">
              {DEMO_ACCOUNTS.map(([em, label, icon]) => (
                <button key={em} type="button" className="chip" disabled={busy} onClick={() => submit(null, em)} aria-label={`Accedi come ${label}`}>
                  <Icon name={icon} size={15} /> {label}
                </button>
              ))}
            </div>
          </details>
        )}
      </form>
    </div>
  );
}
