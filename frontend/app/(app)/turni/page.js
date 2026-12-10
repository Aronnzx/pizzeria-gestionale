'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { useAuth, useToast } from '@/components/providers';
import { ErrorBox, Loading, Modal, PageTitle, PersonaleTabs } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { DAYS, DAYS_FULL, REPARTI, addDays, hhmm, isoDate, mondayOf, weekday } from '@/lib/format';

function WeekNav({ monday, setMonday }) {
  const sunday = addDays(monday, 6);
  const fmt = (d) => d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const current = isoDate(monday) === isoDate(mondayOf());
  return (
    <div className="row between">
      <button className="back" onClick={() => setMonday(addDays(monday, -7))} aria-label="Settimana precedente"><Icon name="back" size={20} /></button>
      <div style={{ textAlign: 'center' }}>
        <b>{fmt(monday)} – {fmt(sunday)}</b>
        <div className="sm muted">{current ? 'Settimana in corso' : <button className="btn soft sm" onClick={() => setMonday(mondayOf())}>Torna a oggi</button>}</div>
      </div>
      <button className="back" onClick={() => setMonday(addDays(monday, 7))} aria-label="Settimana successiva"><Icon name="next" size={20} /></button>
    </div>
  );
}

function MyShifts() {
  const [monday, setMonday] = useState(mondayOf());
  const range = `from=${isoDate(monday)}&to=${isoDate(addDays(monday, 6))}`;
  const { data, error, loading, reload } = useApi(`/shifts/me?${range}`);
  const { data: s } = useApi('/settings');
  const closedDay = s?.settings.giornoChiusura;
  const todayIso = isoDate(new Date());
  const shifts = data?.shifts || [];
  return (
    <>
      <PageTitle icon="cal">Turni</PageTitle>
      <div className="hint" style={{ background: 'var(--green-soft)', color: 'var(--green-d)', fontWeight: 600 }}>I miei turni</div>
      <WeekNav monday={monday} setMonday={setMonday} />
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : (
        <div className="stack" style={{ gap: 8 }}>
          {DAYS.map((d, i) => {
            const day = addDays(monday, i);
            const mine = shifts.filter((x) => isoDate(x.inizio) === isoDate(day));
            const today = isoDate(day) === todayIso;
            if (!mine.length) {
              return (
                <div key={d} className={`shift rest ${today ? 'today' : ''}`}>
                  <span className="d">{d}<small>{day.getDate()}</small></span>
                  <span className="t muted"><i>{i === closedDay ? 'Locale chiuso' : 'Riposo'}</i></span>
                  <span className="muted">–</span>
                </div>
              );
            }
            return mine.map((x) => (
              <div key={x.id} className={`shift ${today ? 'today' : ''}`}>
                <span className="d">{d}<small>{day.getDate()}</small></span>
                <span className="t">{hhmm(x.inizio)} – {hhmm(x.fine)}</span>
                <span className="row" style={{ gap: 6, fontWeight: 500 }}><Icon name={x.ruolo === 'SALA' || x.ruolo === 'BAR' ? 'cloche' : 'chef'} size={18} /> {REPARTI[x.ruolo]}</span>
              </div>
            ));
          })}
        </div>
      )}
      <p className="sm muted">Solo lettura: per un cambio turno chiedi al titolare.</p>
    </>
  );
}

function ShiftForm({ day, users, onClose, onSaved }) {
  const active = users.filter((u) => u.attivo && u.ruolo !== 'OWNER' && u.ruolo !== 'CLIENTE');
  const [f, setF] = useState({ userId: active[0]?.id || '', inizio: '18:00', fine: '23:30', ruolo: active[0]?.reparto || 'SALA' });
  const [err, setErr] = useState('');
  const toast = useToast();
  async function save(e) {
    e.preventDefault();
    const start = new Date(`${isoDate(day)}T${f.inizio}:00`);
    let end = new Date(`${isoDate(day)}T${f.fine}:00`);
    if (end <= start) end = addDays(end, 1); // turno che finisce dopo mezzanotte
    try {
      await api('/shifts', { method: 'POST', body: { userId: Number(f.userId), inizio: start.toISOString(), fine: end.toISOString(), ruolo: f.ruolo } });
      toast('Turno aggiunto');
      onSaved();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  return (
    <Modal title={`Nuovo turno · ${DAYS_FULL[weekday(day)]} ${day.getDate()}`} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <div className="field">
          <label htmlFor="s-user">Dipendente</label>
          <select id="s-user" value={f.userId} onChange={(e) => {
            const u = active.find((x) => x.id === Number(e.target.value));
            setF({ ...f, userId: e.target.value, ruolo: u?.reparto || f.ruolo });
          }}>
            {active.map((u) => <option key={u.id} value={u.id}>{u.nome} · {u.mansione}</option>)}
          </select>
        </div>
        <div className="frow">
          <div className="field"><label htmlFor="s-a">Inizio</label><input id="s-a" type="time" value={f.inizio} onChange={(e) => setF({ ...f, inizio: e.target.value })} /></div>
          <div className="field"><label htmlFor="s-b">Fine</label><input id="s-b" type="time" value={f.fine} onChange={(e) => setF({ ...f, fine: e.target.value })} /></div>
        </div>
        <div className="field">
          <label htmlFor="s-r">Ruolo nel turno</label>
          <select id="s-r" value={f.ruolo} onChange={(e) => setF({ ...f, ruolo: e.target.value })}>
            {Object.entries(REPARTI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn primary big" type="submit" disabled={!active.length}>Aggiungi turno</button>
      </form>
    </Modal>
  );
}

function AllShifts() {
  const toast = useToast();
  const [monday, setMonday] = useState(mondayOf());
  const [dayIdx, setDayIdx] = useState(weekday(new Date()));
  const [adding, setAdding] = useState(false);
  const range = `from=${isoDate(monday)}&to=${isoDate(addDays(monday, 6))}`;
  const { data, error, loading, reload } = useApi(`/shifts?${range}`);
  const { data: ud } = useApi('/users');
  const { data: s } = useApi('/settings');
  const day = addDays(monday, dayIdx);
  const list = (data?.shifts || []).filter((x) => isoDate(x.inizio) === isoDate(day));
  const closed = s?.settings.giornoChiusura === dayIdx;

  async function remove(x) {
    try {
      await api(`/shifts/${x.id}`, { method: 'DELETE' });
      toast('Turno eliminato');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <PageTitle icon="cal" right={<PersonaleTabs active="turni" />}>Turni</PageTitle>
      <WeekNav monday={monday} setMonday={setMonday} />
      <div className="daypick">
        {DAYS.map((d, i) => (
          <button key={d} className={i === dayIdx ? 'on' : ''} onClick={() => setDayIdx(i)} aria-pressed={i === dayIdx}>
            {d}<small>{addDays(monday, i).getDate()}</small>
          </button>
        ))}
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {closed ? (
        <div className="hint">{DAYS_FULL[dayIdx]} è il giorno di chiusura del locale.</div>
      ) : (
        <div className="chips">
          {['FORNO', 'CUCINA', 'BAR', 'SALA'].map((r) => {
            const ok = list.some((x) => x.ruolo === r);
            return <span key={r} className={`pill ${ok ? 'ok' : 'bad'}`}><Icon name={ok ? 'check' : 'alert'} size={14} /> {REPARTI[r]}{ok ? '' : ' scoperto'}</span>;
          })}
        </div>
      )}
      {loading && !data ? <Loading /> : (
        <div className="stack" style={{ gap: 8 }}>
          {list.map((x) => (
            <div key={x.id} className="card person" style={{ padding: '10px 12px' }}>
              <span className="avatar" style={{ width: 40, height: 40 }}><Icon name="user" size={20} /></span>
              <div>
                <b style={{ fontSize: 16 }}>{x.user.nome}</b>
                <span className="muted num">{hhmm(x.inizio)} – {hhmm(x.fine)} · {REPARTI[x.ruolo]}</span>
              </div>
              <button className="xbtn" onClick={() => remove(x)} aria-label={`Elimina turno di ${x.user.nome}`}><Icon name="trash" size={18} /></button>
            </div>
          ))}
          {!list.length && <p className="muted" style={{ textAlign: 'center', padding: 12 }}>Nessun turno per {DAYS_FULL[dayIdx].toLowerCase()}.</p>}
        </div>
      )}
      <div className="foot">
        <button className="btn primary big" onClick={() => setAdding(true)}><Icon name="plus" size={22} /> Aggiungi turno</button>
      </div>
      {adding && <ShiftForm day={day} users={ud?.users || []} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </>
  );
}

export default function TurniPage() {
  const { isOwner } = useAuth();
  return isOwner ? <AllShifts /> : <MyShifts />;
}
