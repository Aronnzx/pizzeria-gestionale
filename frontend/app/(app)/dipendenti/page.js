'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { useToast } from '@/components/providers';
import { ErrorBox, Loading, Modal, OwnerOnly, PageTitle, PersonaleTabs } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { MANSIONI, RUOLI, RUOLI_PERSONALE } from '@/lib/format';

function UserForm({ user, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(user ? { ...user, password: '' } : { nome: '', email: '', mansione: 'Servizio sala', ruolo: 'SALA', password: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => {
    const v = e.target.value;
    setF((x) => ({ ...x, [k]: v, ...(k === 'mansione' && MANSIONI[v] && !user ? { ruolo: MANSIONI[v] } : {}) }));
  };
  async function save(e) {
    e.preventDefault();
    setErr('');
    if (!user && f.password.length < 8) return setErr('La password iniziale deve avere almeno 8 caratteri.');
    const body = { nome: f.nome.trim(), email: f.email.trim(), mansione: f.mansione };
    if (f.ruolo !== 'OWNER') body.ruolo = f.ruolo;
    if (!user) body.password = f.password;
    try {
      if (user) await api(`/users/${user.id}`, { method: 'PUT', body });
      else await api('/users', { method: 'POST', body });
      toast(user ? `${body.nome} aggiornato` : `Account creato per ${body.nome}`);
      onSaved();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  return (
    <Modal title={user ? 'Modifica dipendente' : 'Nuovo dipendente'} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <div className="field"><label htmlFor="u-nome">Nome e cognome</label><input id="u-nome" value={f.nome} onChange={set('nome')} /></div>
        <div className="field"><label htmlFor="u-email">Email per l&apos;accesso</label><input id="u-email" type="email" value={f.email} onChange={set('email')} /></div>
        <div className="frow">
          <div className="field">
            <label htmlFor="u-mans">Mansione</label>
            <select id="u-mans" value={f.mansione} onChange={set('mansione')}>
              {[...new Set([...Object.keys(MANSIONI), f.mansione])].filter(Boolean).map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="u-ruolo">Ruolo (cosa può fare)</label>
            <select id="u-ruolo" value={f.ruolo} onChange={set('ruolo')} disabled={f.ruolo === 'OWNER'}>
              {(f.ruolo === 'OWNER' ? ['OWNER'] : RUOLI_PERSONALE).map((r) => <option key={r} value={r}>{RUOLI[r][0]}</option>)}
            </select>
          </div>
        </div>
        <p className="sm muted"><Icon name={RUOLI[f.ruolo]?.[1] || 'user'} size={15} /> {RUOLI[f.ruolo]?.[2]}</p>
        {!user && (
          <div className="field"><label htmlFor="u-pw">Password iniziale (almeno 8 caratteri)</label><input id="u-pw" type="text" value={f.password} onChange={set('password')} autoComplete="new-password" /></div>
        )}
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn primary big" type="submit">{user ? 'Salva' : 'Crea account'}</button>
      </form>
    </Modal>
  );
}

function ResetPassword({ user, onClose }) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  async function save(e) {
    e.preventDefault();
    if (pw.length < 8) return setErr('Almeno 8 caratteri.');
    try {
      await api(`/users/${user.id}`, { method: 'PUT', body: { password: pw } });
      toast(`Password di ${user.nome} reimpostata`);
      onClose();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  return (
    <Modal title={`Nuova password per ${user.nome}`} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <div className="field"><label htmlFor="r-pw">Nuova password</label><input id="r-pw" type="text" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
        <p className="sm muted">Comunicala al dipendente: potrà cambiarla dal suo profilo.</p>
        {err && <div className="err">{err}</div>}
        <button className="btn primary" type="submit">Reimposta password</button>
      </form>
    </Modal>
  );
}

function Dipendenti() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi('/users');
  const [form, setForm] = useState(null);
  const [reset, setReset] = useState(null);
  if (loading && !data) return <Loading />;
  const staff = (data?.users || []).filter((u) => u.ruolo !== 'OWNER');

  async function toggle(u) {
    try {
      await api(`/users/${u.id}`, { method: 'PUT', body: { attivo: !u.attivo } });
      toast(u.attivo ? `${u.nome} disattivato: non può più accedere` : `${u.nome} riattivato`);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <PageTitle icon="users" right={<PersonaleTabs active="dipendenti" />}>Personale</PageTitle>
      <ErrorBox error={error} onRetry={reload} />
      <div className="plist">
        {staff.map((u) => (
          <div key={u.id} className={`card person ${u.attivo ? '' : 'off'}`}>
            <span className="avatar"><Icon name="user" size={24} /></span>
            <div style={{ minWidth: 0 }}>
              <b>{u.nome}</b>
              <span className="muted">{u.mansione || RUOLI[u.ruolo]?.[0]}</span>
              <div><span className="tag"><Icon name={RUOLI[u.ruolo]?.[1] || 'user'} size={13} /> {RUOLI[u.ruolo]?.[0]}</span></div>
              <div className="sm muted" style={{ overflowWrap: 'anywhere' }}>{u.email}</div>
            </div>
            <span className={`pill ${u.attivo ? 'ok' : 'off'}`}>{u.attivo ? <><Icon name="check" size={15} stroke={2.6} /> Attivo</> : 'Disattivato'}</span>
            <div className="person-acts">
              <button className="btn soft sm" onClick={() => setForm({ user: u })}><Icon name="edit" size={16} /> Modifica</button>
              <button className="btn soft sm" onClick={() => toggle(u)}>{u.attivo ? 'Disattiva' : 'Riattiva'}</button>
              <button className="btn soft sm" onClick={() => setReset(u)}><Icon name="key" size={16} /> Password</button>
            </div>
          </div>
        ))}
      </div>
      {!staff.length && <p className="muted">Nessun dipendente: aggiungi il primo.</p>}
      <div className="foot">
        <button className="btn primary big" onClick={() => setForm({})}><Icon name="plus" size={22} /> Aggiungi dipendente</button>
      </div>
      {form && <UserForm user={form.user} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
      {reset && <ResetPassword user={reset} onClose={() => setReset(null)} />}
    </>
  );
}

export default function DipendentiPage() {
  return (
    <OwnerOnly>
      <Dipendenti />
    </OwnerOnly>
  );
}
