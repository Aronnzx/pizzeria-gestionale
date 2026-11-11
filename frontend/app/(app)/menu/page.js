/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { useToast } from '@/components/providers';
import { ErrorBox, Loading, Modal, PageTitle } from '@/components/ui';
import { useAuth } from '@/components/providers';
import { api, useApi } from '@/lib/api';
import { REPARTI, categoryIcon, money } from '@/lib/format';
import { GALLERY } from '@/lib/images';

function ProductForm({ product, categories, defaultCat, onClose, onSaved }) {
  const toast = useToast();
  const first = categories.find((c) => c.id === defaultCat) || categories[0];
  const [f, setF] = useState(
    product
      ? { ...product, prezzo: String(product.prezzo).replace('.', ',') }
      : { nome: '', descrizione: '', prezzo: '', categoryId: first?.id, reparto: first && categoryIcon(first.nome) === 'pizza' ? 'FORNO' : first && categoryIcon(first.nome) === 'cup' ? 'BAR' : 'CUCINA', disponibile: true, immagine: '' },
  );
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function save(e) {
    e.preventDefault();
    const prezzo = Number(String(f.prezzo).replace(',', '.'));
    if (f.nome.trim().length < 2) return setErr('Scrivi il nome del prodotto.');
    if (!(prezzo > 0)) return setErr('Il prezzo deve essere maggiore di zero.');
    setBusy(true);
    const body = {
      nome: f.nome.trim(),
      descrizione: f.descrizione.trim(),
      prezzo,
      categoryId: Number(f.categoryId),
      reparto: f.reparto,
      disponibile: f.disponibile,
      immagine: f.immagine || '',
    };
    try {
      if (product) await api(`/products/${product.id}`, { method: 'PUT', body });
      else await api('/products', { method: 'POST', body });
      toast(product ? `${body.nome} aggiornato` : `${body.nome} aggiunto al menu`);
      onSaved(body.categoryId);
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  }

  async function remove() {
    try {
      await api(`/products/${product.id}`, { method: 'DELETE' });
      toast(`${product.nome} eliminato`);
      onSaved(product.categoryId);
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <Modal title={product ? 'Modifica prodotto' : 'Nuovo prodotto'} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <div className="field"><label htmlFor="p-nome">Nome</label><input id="p-nome" value={f.nome} onChange={set('nome')} maxLength={60} /></div>
        <div className="field"><label htmlFor="p-desc">Ingredienti o descrizione</label><input id="p-desc" value={f.descrizione} onChange={set('descrizione')} maxLength={200} /></div>
        <div className="frow">
          <div className="field"><label htmlFor="p-prezzo">Prezzo (€)</label><input id="p-prezzo" inputMode="decimal" value={f.prezzo} onChange={set('prezzo')} placeholder="7,50" /></div>
          <div className="field">
            <label htmlFor="p-cat">Categoria</label>
            <select id="p-cat" value={f.categoryId} onChange={set('categoryId')}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="p-rep">Preparato da</label>
          <select id="p-rep" value={f.reparto} onChange={set('reparto')}>
            {['FORNO', 'CUCINA', 'BAR'].map((r) => <option key={r} value={r}>{REPARTI[r]}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Foto</label>
          <div className="gallery">
            <button type="button" className={!f.immagine ? 'on' : ''} onClick={() => setF({ ...f, immagine: '' })}>Nessuna</button>
            {GALLERY.map(([src, label]) => (
              <button type="button" key={src} className={f.immagine === src ? 'on' : ''} onClick={() => setF({ ...f, immagine: src })} aria-label={`Foto ${label}`} title={label}>
                <img src={src} alt="" />
              </button>
            ))}
          </div>
        </div>
        <label className="check"><input type="checkbox" checked={f.disponibile} onChange={set('disponibile')} /> Disponibile</label>
        {err && <div className="err" role="alert">{err}</div>}
        {product && <p className="sm muted">Il nuovo prezzo vale per le prossime comande. I piatti già ordinati restano al prezzo di quel momento.</p>}
        <button className="btn primary big" type="submit" disabled={busy}>Salva</button>
        {product && <button type="button" className="btn danger" onClick={remove}><Icon name="trash" size={18} /> Elimina dal menu</button>}
      </form>
    </Modal>
  );
}

function Menu() {
  const toast = useToast();
  const { isOwner } = useAuth();
  const { data, error, loading, reload } = useApi('/products');
  const { data: cd, reload: reloadCats } = useApi('/categories');
  const [cat, setCat] = useState(null);
  const [edit, setEdit] = useState(null); // {product} oppure {new:true}
  const [newCat, setNewCat] = useState(null);
  const categories = cd?.categories || [];

  useEffect(() => {
    if (!cat && categories.length) setCat(categories[0].id);
  }, [categories, cat]);

  if (loading && !data) return <Loading />;
  const list = (data?.products || []).filter((p) => p.categoryId === cat);

  async function toggle(p) {
    try {
      await api(`/products/${p.id}/availability`, { method: 'PATCH', body: { disponibile: !p.disponibile } });
      toast(`${p.nome}: ${p.disponibile ? 'segnato esaurito' : 'di nuovo disponibile'}`);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function addCategory(e) {
    e.preventDefault();
    try {
      const { category } = await api('/categories', { method: 'POST', body: { nome: newCat.trim(), ordine: categories.length + 1 } });
      setNewCat(null);
      await reloadCats();
      setCat(category.id);
    } catch (e2) {
      toast(e2.message, 'error');
    }
  }

  return (
    <>
      <PageTitle icon="book" right={isOwner && <button className="btn soft sm" onClick={() => setNewCat('')}><Icon name="plus" size={16} /> Categoria</button>}>
        Menù
      </PageTitle>
      {!isOwner && <p className="hint">Puoi segnare un piatto esaurito o di nuovo disponibile. Prezzi e piatti li modifica il titolare.</p>}
      <ErrorBox error={error} onRetry={reload} />
      <div className="tabs" role="tablist">
        {categories.map((c) => (
          <button key={c.id} role="tab" aria-selected={cat === c.id} className={`tab ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>
            <Icon name={categoryIcon(c.nome)} size={18} /> {c.nome}
          </button>
        ))}
      </div>
      <div className="plist">
        {list.map((p) => (
          <div key={p.id} className={`card pcard ${p.disponibile ? '' : 'na'}`}>
            <div className="cover">
              {p.immagine ? <img src={p.immagine} alt={p.nome} loading="lazy" /> : <Icon name={categoryIcon(p.category?.nome)} size={48} stroke={1.4} />}
              <button className={`pill ${p.disponibile ? 'ok' : 'off'}`} onClick={() => toggle(p)} aria-label={p.disponibile ? `Segna ${p.nome} esaurito` : `Segna ${p.nome} disponibile`}>
                {p.disponibile ? <><Icon name="check" size={15} stroke={2.6} /> Disponibile</> : 'Esaurito'}
              </button>
            </div>
            <div className="pc-h">
              <div>
                <b>{p.nome}</b>
                <div className="price">{money(p.prezzo)}</div>
              </div>
            </div>
            <p className="sm">{p.descrizione}</p>
            <div className="pc-f">
              <span className="tag">Reparto {REPARTI[p.reparto]}</span>
              {isOwner && <button className="btn ghost sm" onClick={() => setEdit({ product: p })}><Icon name="edit" size={16} /> Modifica</button>}
            </div>
          </div>
        ))}
        {!list.length && <p className="muted">Nessun prodotto in questa categoria.</p>}
      </div>
      {isOwner && (
        <div className="foot">
          <button className="btn primary big" onClick={() => setEdit({ new: true })} disabled={!categories.length}>
            <Icon name="plus" size={22} /> Aggiungi prodotto
          </button>
        </div>
      )}

      {edit && (
        <ProductForm
          product={edit.product}
          categories={categories}
          defaultCat={cat}
          onClose={() => setEdit(null)}
          onSaved={(c) => {
            setEdit(null);
            setCat(c);
            reload();
          }}
        />
      )}
      {newCat !== null && (
        <Modal title="Nuova categoria" onClose={() => setNewCat(null)}>
          <form className="stack" onSubmit={addCategory}>
            <div className="field"><label htmlFor="c-nome">Nome</label><input id="c-nome" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Es. Calzoni" maxLength={40} /></div>
            <button className="btn primary" type="submit" disabled={newCat.trim().length < 2}>Crea categoria</button>
          </form>
        </Modal>
      )}
    </>
  );
}

export default function MenuPage() {
  return <Menu />;
}
