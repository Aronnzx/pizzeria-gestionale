'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { useAuth, useToast } from '@/components/providers';
import { Empty, ErrorBox, Loading, Modal, PageTitle } from '@/components/ui';
import { api, useApi } from '@/lib/api';

const qty = (n) => Number(n).toLocaleString('it-IT', { maximumFractionDigits: 2 });
function statusOf(i) {
  if (Number(i.quantita) <= 0) return ['Esaurito', 'bad', 'var(--red)'];
  if (Number(i.quantita) < Number(i.sogliaMinima)) return ['Da riordinare', 'warn', 'var(--amber)'];
  return ['Disponibile', 'ok', 'var(--green)'];
}

function AdjustModal({ item, onClose, onDone }) {
  const toast = useToast();
  const [mode, setMode] = useState('carico');
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  async function save(e) {
    e.preventDefault();
    const n = Number(String(val).replace(',', '.'));
    if (!(n > 0)) return setErr('Scrivi una quantità maggiore di zero.');
    try {
      await api(`/stock/${item.id}/adjust`, { method: 'PATCH', body: { delta: mode === 'carico' ? n : -n } });
      toast(`${item.nome}: ${mode === 'carico' ? '+' : '−'}${qty(n)} ${item.unita}`);
      onDone();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  return (
    <Modal title={item.nome} onClose={onClose}>
      <p className="muted">In magazzino: <b>{qty(item.quantita)} {item.unita}</b> · soglia minima {qty(item.sogliaMinima)} {item.unita}</p>
      <form className="stack" onSubmit={save}>
        <div className="pay">
          <button type="button" className={mode === 'carico' ? 'on' : ''} onClick={() => setMode('carico')}>+ Carico (arrivata merce)</button>
          <button type="button" className={mode === 'scarico' ? 'on' : ''} onClick={() => setMode('scarico')}>− Scarico (usata o buttata)</button>
        </div>
        <div className="field">
          <label htmlFor="adj">Quantità in {item.unita}</label>
          <input id="adj" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} autoFocus placeholder="Es. 5" />
        </div>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn primary big" type="submit">Registra {mode}</button>
      </form>
    </Modal>
  );
}

function ItemForm({ item, categories, onClose, onDone }) {
  const toast = useToast();
  const plain = (n) => String(Number(n)).replace('.', ',');
  const [f, setF] = useState(item ? { ...item, quantita: plain(item.quantita), sogliaMinima: plain(item.sogliaMinima) } : { nome: '', categoria: categories[0] || 'Dispensa', unita: 'kg', quantita: '0', sogliaMinima: '0' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const num = (v) => Number(String(v).trim().replace(',', '.'));
  async function save(e) {
    e.preventDefault();
    const body = { nome: f.nome.trim(), categoria: f.categoria.trim() || 'Altro', unita: f.unita.trim() || 'pz', quantita: num(f.quantita), sogliaMinima: num(f.sogliaMinima) };
    if (body.nome.length < 2) return setErr('Scrivi il nome dell\'articolo.');
    if (Number.isNaN(body.quantita) || Number.isNaN(body.sogliaMinima)) return setErr('Quantità e soglia devono essere numeri.');
    try {
      if (item) await api(`/stock/${item.id}`, { method: 'PUT', body });
      else await api('/stock', { method: 'POST', body });
      toast(item ? `${body.nome} aggiornato` : `${body.nome} aggiunto al magazzino`);
      onDone();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  async function remove() {
    try {
      await api(`/stock/${item.id}`, { method: 'DELETE' });
      toast(`${item.nome} eliminato`);
      onDone();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  return (
    <Modal title={item ? 'Modifica articolo' : 'Nuovo articolo'} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <div className="field"><label htmlFor="s-nome">Nome</label><input id="s-nome" value={f.nome} onChange={set('nome')} maxLength={60} /></div>
        <div className="frow">
          <div className="field">
            <label htmlFor="s-cat">Categoria</label>
            <input id="s-cat" list="s-cats" value={f.categoria} onChange={set('categoria')} maxLength={40} />
            <datalist id="s-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="field"><label htmlFor="s-un">Unità</label><input id="s-un" value={f.unita} onChange={set('unita')} placeholder="kg, l, pz" maxLength={15} /></div>
        </div>
        <div className="frow">
          <div className="field"><label htmlFor="s-q">Quantità</label><input id="s-q" inputMode="decimal" value={f.quantita} onChange={set('quantita')} /></div>
          <div className="field"><label htmlFor="s-min">Soglia minima</label><input id="s-min" inputMode="decimal" value={f.sogliaMinima} onChange={set('sogliaMinima')} /></div>
        </div>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn primary big" type="submit">Salva</button>
        {item && <button type="button" className="btn danger" onClick={remove}><Icon name="trash" size={18} /> Elimina articolo</button>}
      </form>
    </Modal>
  );
}

export default function MagazzinoPage() {
  const { isOwner } = useAuth();
  const { data, error, loading, reload } = useApi('/stock');
  const [filter, setFilter] = useState('Tutti');
  const [adjust, setAdjust] = useState(null);
  const [form, setForm] = useState(null);
  if (loading && !data) return <Loading />;
  const items = data?.items || [];
  const categories = [...new Set(items.map((i) => i.categoria))];
  const low = items.filter((i) => Number(i.quantita) < Number(i.sogliaMinima));
  const visible = items.filter((i) => (filter === 'Tutti' ? true : filter === 'Da riordinare' ? Number(i.quantita) < Number(i.sogliaMinima) : i.categoria === filter));
  const groups = [...new Set(visible.map((i) => i.categoria))];

  return (
    <>
      <PageTitle icon="box" right={isOwner && <button className="btn primary sm" onClick={() => setForm({})}><Icon name="plus" size={16} /> Articolo</button>}>
        Magazzino
      </PageTitle>
      <ErrorBox error={error} onRetry={reload} />
      <div className="kpis">
        <div className="kpi"><Icon name="box" size={28} stroke={1.7} /><span className="l">Articoli</span><span className="v">{items.length}</span></div>
        <div className="kpi"><Icon name="alert" size={28} stroke={1.7} /><span className="l">Da riordinare</span><span className="v">{low.length}</span></div>
        <div className="kpi"><Icon name="x" size={28} stroke={1.7} /><span className="l">Esauriti</span><span className="v">{items.filter((i) => Number(i.quantita) <= 0).length}</span></div>
        <div className="kpi"><Icon name="check" size={28} stroke={1.7} /><span className="l">Disponibili</span><span className="v">{items.length - low.length}</span></div>
      </div>
      <div className="chips">
        {['Tutti', 'Da riordinare', ...categories].map((c) => (
          <button key={c} className={`chip ${filter === c ? 'on' : ''}`} onClick={() => setFilter(c)} aria-pressed={filter === c}>{c}</button>
        ))}
      </div>
      {visible.length ? (
        <div className="plist">
          {groups.map((g) => (
            <section key={g} className="panel" style={{ gap: 4 }}>
              <h2 className="h2">{g}</h2>
              <div>
                {visible.filter((i) => i.categoria === g).map((i) => {
                  const [label, cls, color] = statusOf(i);
                  const ratio = Number(i.sogliaMinima) > 0 ? Math.min(1, Number(i.quantita) / (Number(i.sogliaMinima) * 2)) : 1;
                  return (
                    <div key={i.id} className="srow">
                      <div style={{ minWidth: 0 }}>
                        <b>{i.nome}</b>
                        <div className="sm muted">min. {qty(i.sogliaMinima)} {i.unita} · <span className={`pill ${cls} xs`}>{label}</span></div>
                      </div>
                      <span className="q">{qty(i.quantita)} <small>{i.unita}</small></span>
                      <div className="row" style={{ gap: 6 }}>
                        <button className="qbtn" onClick={() => setAdjust(i)} aria-label={`Carico o scarico di ${i.nome}`} title="Carico / scarico"><Icon name="plus" size={18} /></button>
                        {isOwner && <button className="qbtn" onClick={() => setForm({ item: i })} aria-label={`Modifica ${i.nome}`} title="Modifica"><Icon name="edit" size={17} /></button>}
                      </div>
                      <div className="bar2"><i style={{ width: `${Math.round(ratio * 100)}%`, background: color }} /></div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <Empty icon="box" title={filter === 'Da riordinare' ? 'Niente da riordinare' : 'Magazzino vuoto'} />
      )}
      {adjust && <AdjustModal item={adjust} onClose={() => setAdjust(null)} onDone={() => { setAdjust(null); reload(); }} />}
      {form && <ItemForm item={form.item} categories={categories} onClose={() => setForm(null)} onDone={() => { setForm(null); reload(); }} />}
    </>
  );
}
