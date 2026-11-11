'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { useAuth, useToast } from '@/components/providers';
import { PageTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { REPARTI } from '@/lib/format';

export default function ProfiloPage() {
  const { user, logout, isOwner } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ attuale: '', nuova: '', conferma: '' });
  const [err, setErr] = useState('');

  async function change(e) {
    e.preventDefault();
    setErr('');
    if (f.nuova.length < 8) return setErr('La nuova password deve avere almeno 8 caratteri.');
    if (f.nuova !== f.conferma) return setErr('Le due password nuove non coincidono.');
    try {
      await api('/me/password', { method: 'PUT', body: { attuale: f.attuale, nuova: f.nuova } });
      setF({ attuale: '', nuova: '', conferma: '' });
      toast('Password cambiata');
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <>
      <PageTitle icon="user">Profilo</PageTitle>
      <div className="split">
        <section className="card person">
          <span className="avatar"><Icon name={isOwner ? 'crown' : 'user'} size={24} /></span>
          <div>
            <b>{user.nome}</b>
            <span className="muted">{user.mansione || (isOwner ? 'Titolare' : REPARTI[user.reparto])}</span>
            <div className="sm muted">{user.email}</div>
          </div>
          <span className={`pill ${isOwner ? 'bad' : 'ok'}`}>{isOwner ? 'Titolare' : 'Dipendente'}</span>
          <div className="person-acts">
            <button className="btn ghost" onClick={logout}><Icon name="logout" size={18} /> Esci</button>
          </div>
        </section>
        <form className="card stack" onSubmit={change}>
          <h2 className="h2"><Icon name="lock" size={18} /> Cambia password</h2>
          <div className="field"><label htmlFor="pw-a">Password attuale</label><input id="pw-a" type="password" autoComplete="current-password" value={f.attuale} onChange={(e) => setF({ ...f, attuale: e.target.value })} /></div>
          <div className="field"><label htmlFor="pw-n">Nuova password</label><input id="pw-n" type="password" autoComplete="new-password" value={f.nuova} onChange={(e) => setF({ ...f, nuova: e.target.value })} /></div>
          <div className="field"><label htmlFor="pw-c">Ripeti la nuova password</label><input id="pw-c" type="password" autoComplete="new-password" value={f.conferma} onChange={(e) => setF({ ...f, conferma: e.target.value })} /></div>
          {err && <div className="err" role="alert">{err}</div>}
          <button className="btn primary" type="submit">Salva nuova password</button>
        </form>
      </div>
      <p className="sm muted">La sessione dura 8 ore (un turno), poi serve un nuovo accesso.</p>
    </>
  );
}
