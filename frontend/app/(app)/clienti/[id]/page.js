'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { Thumb } from '@/components/Photo';
import { Avatar, AvatarFigure, Celebrations, Preferito } from '@/components/Personality';
import { useAuth, useToast } from '@/components/providers';
import { ErrorBox, Loading, Modal, PageTitle } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { AVATARS, AVATAR_KEYS, RITRATTI, avatarAlt } from '@/lib/personality';

const dateLong = (d) => new Date(d).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'long' });

export default function ClientePage() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const { isOwner } = useAuth();
  const { data, error, loading, reload, setData } = useApi(`/customers/${id}`);
  const { data: menu } = useApi('/products');
  const [form, setForm] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [party, setParty] = useState(null);
  const shown = useRef(false);
  const c = data?.customer;

  // traguardi e abitudini non ancora festeggiati: si mostrano una volta all'apertura
  useEffect(() => {
    const fresh = c?.eventi?.filter((e) => !e.vistoIl) || [];
    if (fresh.length && !shown.current) {
      shown.current = true;
      setParty(fresh);
    }
  }, [c]);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;

  async function save(body, msg) {
    try {
      const r = await api(`/customers/${id}`, { method: 'PATCH', body });
      setData(r);
      toast(msg);
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  }

  async function remove() {
    try {
      await api(`/customers/${id}`, { method: 'DELETE' });
      toast(`Profilo di ${c.nome} cancellato`);
      router.push('/clienti');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  const earned = new Map(c.titoli.map((t) => [t.key, t]));

  return (
    <>
      <PageTitle icon="people" back="/clienti">{c.nome}</PageTitle>

      <section className="pp-profile">
        <AvatarFigure k={c.avatar} size={168} alt={avatarAlt(c.avatar)} className="pp-in" />
        <div className="stack" style={{ gap: 8 }}>
          <span className="pp-title big">{c.titolo}</span>
          <div className="pp-stats">
            <span><b className="num">{c.visite}</b> {c.visite === 1 ? 'visita' : 'visite'}</span>
            <span><b className="num">{c.piattiProvati}</b> piatti provati</span>
            {c.ultimaVisita && <span>ultima: <b>{dateLong(c.ultimaVisita)}</b></span>}
          </div>
          <Preferito c={c} products={menu?.products} />
          {c.note && <span className="sm"><b>Nota:</b> {c.note}</span>}
          {c.telefono && <span className="sm muted">Tel. {c.telefono}</span>}
          {c.aperto && (
            <Link className="btn green sm" href={`/comanda/${c.aperto.tableId}`} style={{ alignSelf: 'flex-start' }}>
              <Icon name="cloche" size={17} /> Al tavolo {c.aperto.tavolo}: apri la comanda
            </Link>
          )}
        </div>
      </section>

      <div className="panels2">
        <div className="stack">
          <section className="panel">
            <div className="panel-h"><h2><Icon name="star" size={20} /> Abitudini osservate</h2></div>
            {c.abitudini.length || c.olive ? (
              <ul className="clean pp-hlist">
                {c.abitudini.map((a) => (
                  <li key={a.productId}>
                    <Thumb product={a} size={42} />
                    <div><b>{a.nome}</b><span className="sm muted">{a.evidenza}{a.quantitaTipica > 1 ? ` · di solito ${a.quantitaTipica}` : ''}</span></div>
                  </li>
                ))}
                {c.olive && (
                  <li>
                    <span className="thumb" style={{ width: 42, height: 42 }} aria-hidden="true"><Icon name="pizza" size={20} /></span>
                    <div><b>Olive</b><span className="sm muted">{c.olive.evidenza}</span></div>
                  </li>
                )}
              </ul>
            ) : (
              <p className="sm muted">Ancora nessuna: un piatto diventa abitudine quando torna in almeno 3 visite e in metà delle visite.</p>
            )}
            {c.ultimaVolta.length > 0 && <p className="sm"><b>L&apos;ultima volta:</b> {c.ultimaVolta.map((i) => `${i.quantita} × ${i.nome}`).join(', ')}</p>}
          </section>

          <section className="panel">
            <div className="panel-h">
              <h2><Icon name="trophy" size={20} /> Titoli</h2>
              {c.avatar !== c.avatarAuto && !(c.ritratto && c.avatar === `ritratto-${c.ritratto}`) && (
                <button className="btn soft sm" onClick={() => save({ avatar: null }, c.ritratto ? 'Di nuovo il ritratto' : 'Avatar di nuovo automatico')}>
                  {c.ritratto ? 'Torna al ritratto' : <>Torna all&apos;automatico</>}
                </button>
              )}
            </div>
            <p className="sm muted">
              {c.titoloPersonale ? `Titolo personale: “${c.titoloPersonale}”. Quello guadagnato con le visite è “${c.titoloAuto}”. ` : ''}
              L&apos;avatar si sceglie da solo in base alle visite. Tocca un titolo guadagnato per usarlo come avatar.
            </p>
            <div className="pp-titles">
              {c.ritratto && RITRATTI[c.ritratto] && (
                <button className={c.avatar === `ritratto-${c.ritratto}` ? 'on' : ''} aria-pressed={c.avatar === `ritratto-${c.ritratto}`} onClick={() => save({ avatar: 'ritratto' }, 'Avatar: ritratto')}>
                  <Avatar k={`ritratto-${c.ritratto}`} size={52} />
                  <b>Ritratto</b>
                  <span className="sm muted">{c.titoloPersonale || 'Personale'}</span>
                </button>
              )}
              {AVATAR_KEYS.map((k) => {
                const t = earned.get(k);
                return (
                  <button
                    key={k}
                    className={`${t ? '' : 'locked'} ${c.avatar === k ? 'on' : ''}`}
                    disabled={!t}
                    aria-pressed={c.avatar === k}
                    onClick={() => save({ avatar: k }, `Avatar: ${AVATARS[k].titolo}`)}
                  >
                    <Avatar k={k} size={52} />
                    <b>{AVATARS[k].titolo}</b>
                    <span className="sm muted">{t ? t.motivo : AVATARS[k].come}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <div className="panel-h"><h2><Icon name="cal" size={20} /> Ultime visite</h2></div>
            {c.storico.length ? (
              <ul className="clean pp-visits">
                {c.storico.map((v) => (
                  <li key={v.id}>
                    <span className="sm"><b>{dateLong(v.chiusoIl)}</b> · tavolo {v.tavolo}</span>
                    <span className="sm muted">{v.piatti.join(', ')}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="sm muted">Nessuna visita ancora: collega il cliente alla comanda dal tavolo.</p>
            )}
          </section>

          {c.eventi.length > 0 && (
            <section className="panel">
              <div className="panel-h"><h2><Icon name="bell" size={20} /> Traguardi e scoperte</h2></div>
              <ul className="clean pp-visits">
                {c.eventi.map((e) => (
                  <li key={e.id}>
                    <span className="sm"><b>{e.tipo === 'TRAGUARDO' ? `Traguardo: ${e.titolo}` : `Abitudine: ${e.titolo}`}</b></span>
                    <span className="sm muted">{dateLong(e.creatoIl)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel">
            <div className="panel-h">
              <h2><Icon name="edit" size={20} /> Dati del profilo</h2>
              {!form && (
                <button className="btn soft sm" onClick={() => setForm({ nome: c.nome, telefono: c.telefono, note: c.note, preferito: c.preferito, titoloPersonale: c.titoloPersonale, ritratto: c.ritratto })}>
                  Modifica
                </button>
              )}
            </div>
            {form ? (
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await save(form, 'Profilo aggiornato')) setForm(null);
                }}
              >
                <div className="field">
                  <label htmlFor="c-nome">Nome</label>
                  <input id="c-nome" required minLength={2} maxLength={40} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                </div>
                <div className="frow">
                  <div className="field">
                    <label htmlFor="c-tel">Telefono</label>
                    <input id="c-tel" inputMode="tel" maxLength={20} pattern="[+0-9 ]*" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="c-note">Nota</label>
                    <input id="c-note" maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                  </div>
                </div>
                <div className="frow">
                  <div className="field">
                    <label htmlFor="c-pref">Piatto preferito (detto dal cliente)</label>
                    <input id="c-pref" maxLength={60} value={form.preferito} onChange={(e) => setForm({ ...form, preferito: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="c-tit">Titolo personale (vuoto = automatico)</label>
                    <input id="c-tit" maxLength={40} placeholder={c.titoloAuto} value={form.titoloPersonale} onChange={(e) => setForm({ ...form, titoloPersonale: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="c-rit">Ritratto personale</label>
                  <select id="c-rit" value={form.ritratto} onChange={(e) => setForm({ ...form, ritratto: e.target.value })}>
                    <option value="">Nessuno (mascotte)</option>
                    {Object.entries(RITRATTI).map(([k, n]) => (
                      <option key={k} value={k}>{n}</option>
                    ))}
                  </select>
                </div>
                <p className="sm muted">Il titolo personale è solo per il personale: non viene mai stampato sullo scontrino.</p>
                <div className="row">
                  <button type="button" className="btn soft" onClick={() => setForm(null)}>Annulla</button>
                  <button className="btn primary" style={{ flex: 1 }}>Salva</button>
                </div>
              </form>
            ) : (
              <p className="sm muted">Profilo creato il {dateLong(c.creatoIl)} con il consenso del cliente.</p>
            )}
            {isOwner && !form && (
              <button className="btn danger sm" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirm(true)}>
                <Icon name="trash" size={16} /> Cancella profilo
              </button>
            )}
          </section>
        </div>
      </div>

      {party && (
        <Modal title="Da festeggiare" onClose={() => { setParty(null); reload(); }}>
          <Celebrations customer={c} events={party} />
          <button className="btn primary" onClick={() => { setParty(null); reload(); }}>Fatto</button>
        </Modal>
      )}

      {confirm && (
        <Modal title={`Cancellare ${c.nome}?`} onClose={() => setConfirm(false)}>
          <p>Il profilo, le abitudini e i traguardi vengono cancellati e non si possono recuperare. Le visite restano nei report, senza nome.</p>
          <div className="row">
            <button className="btn soft" style={{ flex: 1 }} onClick={() => setConfirm(false)}>Annulla</button>
            <button className="btn primary" style={{ flex: 1 }} onClick={remove}>Cancella</button>
          </div>
        </Modal>
      )}
    </>
  );
}
