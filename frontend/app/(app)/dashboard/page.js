/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { Thumb } from '@/components/Photo';
import { useAuth, useToast } from '@/components/providers';
import { TableCell, TableLegend, useTableActions, zoneOf } from '@/components/Tables';
import { Empty, ErrorBox, Loading, Modal } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { minutesSince, money, canComandare, REPARTI } from '@/lib/format';

const FASE = {
  INVIATO: ['In cucina', 'warn'],
  IN_PREPARAZIONE: ['In preparazione', 'bad'],
  PRONTO: ['Pronto da servire', 'ok'],
  SERVITO: ['Servito', 'off'],
  VUOTA: ['Da ordinare', 'off'],
};

function Delta({ value }) {
  if (value === null || value === undefined) return null;
  const neg = value < 0;
  return (
    <span className={`delta ${neg ? 'neg' : ''}`}>
      <Icon name={neg ? 'down' : 'up'} size={12} stroke={3} /> {neg ? '' : '+'}{value}%
    </span>
  );
}

function Clock() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  const d = now.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <div className="datechip">
      <span><Icon name="cal" size={18} /> Oggi, {d.charAt(0).toUpperCase() + d.slice(1)}</span>
      <span><Icon name="clock" size={18} /> {now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</span>
    </div>
  );
}

const NEXT = { INVIATO: ['IN_PREPARAZIONE', 'Inizia'], IN_PREPARAZIONE: ['PRONTO', 'Segna pronto'] };

export default function DashboardPage() {
  const { user, isOwner } = useAuth();
  const agisce = canComandare(user); // la cassa vede la coda ma non cambia lo stato dei piatti
  const router = useRouter();
  const toast = useToast();
  const { data: live, error, reload: reloadLive } = useApi('/stats/live', { interval: 10000 });
  const { data: money_ } = useApi(isOwner ? '/stats/today' : null, { interval: 30000 });
  const { data: td, reload: reloadTables } = useApi('/tables', { interval: 5000 });
  const { data: kq, reload: reloadQueue } = useApi('/kitchen/queue?reparto=TUTTI&vista=coda', { interval: 5000 });
  const { data: s } = useApi('/settings');
  const [zona, setZona] = useState(null);
  const [picker, setPicker] = useState(null); // 'nuova' | 'apri'
  const { onTable, modal } = useTableActions(reloadTables);

  if (!live && !error) return <Loading />;
  const tables = td?.tables || [];
  const zones = zoneOf(tables);
  const z = zona && zones.includes(zona) ? zona : zones[0];
  const inZone = tables.filter((t) => (t.zona || 'Sala principale') === z);
  const active = tables.filter((t) => t.ordine).sort((a, b) => new Date(a.ordine.apertoIl) - new Date(b.ordine.apertoIl));
  const queue = (kq?.batches || []).flatMap((b) => b.items.map((i) => ({ ...i, tavolo: b.tavolo })));
  const nome = s?.settings.nomeLocale || 'Pizzeria';

  async function advance(i) {
    const [next, label] = NEXT[i.stato];
    try {
      await api(`/order-items/${i.id}/status`, { method: 'PATCH', body: { stato: next } });
      toast(next === 'PRONTO' ? `${i.quantita} × ${i.product.nome} pronto per il Tavolo ${i.tavolo}` : `${label}: ${i.product.nome}`);
      reloadQueue();
      reloadLive();
      reloadTables();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <div className="hrow welcome">
        <div>
          <h1>Buon servizio, {user.nome.split(' ')[0]}</h1>
          <p className="muted">{nome} · servizio in tempo reale</p>
        </div>
        <Clock />
      </div>
      <ErrorBox error={error} onRetry={reloadLive} />

      {live && (
        <div className="kpis">
          {isOwner ? (
            <div className="kpi">
              <Icon name="coins" size={30} stroke={1.7} />
              <span className="l">Incasso oggi</span>
              <span className="v">
                {money_ ? money(money_.oggi.incasso) : '…'}
                {money_ && <Delta value={money_.oggi.variazione} />}
              </span>
            </div>
          ) : (
            <div className="kpi">
              <Icon name="table" size={30} stroke={1.7} />
              <span className="l">Tavoli liberi</span>
              <span className="v">{live.tavoli.liberi}<small className="muted sm">/ {tables.length || '…'}</small></span>
            </div>
          )}
          <div className="kpi">
            <Icon name="cutlery" size={30} stroke={1.7} />
            <span className="l">Coperti serviti</span>
            <span className="v">{live.coperti.oggi} <Delta value={live.coperti.variazione} /></span>
          </div>
          <div className="kpi">
            <Icon name="clipboard" size={30} stroke={1.7} />
            <span className="l">Comande attive</span>
            <span className="v">{live.comandeAttive}</span>
          </div>
          <div className="kpi">
            <Icon name="chef" size={30} stroke={1.7} />
            <span className="l">In cucina</span>
            <span className="v">{live.inCucina} {live.inPreparazione > 0 && <span className="pill warn xs">In preparazione</span>}</span>
          </div>
        </div>
      )}

      <div className="panels">
        <section className="panel wide">
          <div className="panel-h">
            <h2><Icon name="table" size={24} /> Tavoli</h2>
            <div className="seg" role="group" aria-label="Zona">
              {zones.map((name) => (
                <button key={name} className={name === z ? 'on' : ''} onClick={() => setZona(name)} aria-pressed={name === z}>{name}</button>
              ))}
            </div>
          </div>
          {td ? (
            <>
              <div className="tgrid">{inZone.map((t) => <TableCell key={t.id} t={t} onClick={onTable} />)}</div>
              <TableLegend tables={inZone} all={tables} zona={z} />
            </>
          ) : <Loading />}
        </section>

        <section className="panel">
          <div className="panel-h">
            <h2><Icon name="clipboard" size={24} /> Comande attive</h2>
            <Link className="link" href="/comande">Vedi tutte <Icon name="next" size={16} /></Link>
          </div>
          {active.length ? (
            <div className="olist">
              {active.slice(0, 5).map((t) => {
                const [label, cls] = FASE[t.ordine.fase] || FASE.SERVITO;
                return (
                  <Link key={t.id} href={`/comanda/${t.id}`} className="orow">
                    <span className="t">Tavolo {t.numero} <span><Icon name="person" size={14} /> {t.ordine.coperti}</span></span>
                    <span className="tot">{money(t.ordine.totale)}</span>
                    <span className="chev"><Icon name="next" size={18} /></span>
                    <span className={`pill ${cls} xs`}>{t.stato === 'CONTO' ? 'Conto richiesto' : label}</span>
                  </Link>
                );
              })}
            </div>
          ) : <Empty icon="clipboard" title="Nessuna comanda aperta" />}
        </section>

        <section className="panel">
          <div className="panel-h">
            <h2><Icon name="chef" size={24} /> Cucina – Coda</h2>
            <span className="cnt">{queue.length}</span>
          </div>
          {queue.length ? (
            <div className="olist">
              {queue.slice(0, 5).map((i) => (
                <div key={i.id} className="qrow">
                  <Thumb product={i.product} size={48} />
                  <div style={{ minWidth: 0 }}>
                    <div className="nm">{i.quantita} × {i.product.nome} <span className="ttag">T{i.tavolo}</span></div>
                    <span className="m"><Icon name="clock" size={13} /> {minutesSince(i.inviatoIl)} min · {i.stato === 'INVIATO' ? 'in coda' : 'in preparazione'}</span>
                  </div>
                  {agisce ? (
                    <button className="qbtn" onClick={() => advance(i)} title={NEXT[i.stato][1]} aria-label={`${NEXT[i.stato][1]}: ${i.product.nome}, tavolo ${i.tavolo}`}>
                      <Icon name={i.stato === 'INVIATO' ? 'chef' : 'check'} size={18} />
                    </button>
                  ) : <span className="tag">{REPARTI[i.reparto]}</span>}
                </div>
              ))}
              {queue.length > 5 && <Link className="link" href="/cucina">Altri {queue.length - 5} piatti in cucina <Icon name="next" size={16} /></Link>}
            </div>
          ) : <Empty icon="chef" title="Coda vuota" />}
        </section>
      </div>

      <div className="panels2">
        <section className="panel">
          <div className="panel-h">
            <h2><Icon name="pizza" size={24} /> Top del menù</h2>
            {agisce && <Link className="link" href="/menu">Menù completo <Icon name="next" size={16} /></Link>}
          </div>
          <div className="topmenu">
            {(live?.topMenu || []).map((p) => (
              <div key={p.productId} className="dish">
                {p.immagine ? <img src={p.immagine} alt={p.nome} loading="lazy" /> : <div style={{ aspectRatio: '4/3', background: 'var(--sand)' }} />}
                <div><b>{p.nome}</b><span>{money(p.prezzo)}</span></div>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-h"><h2><Icon name="bolt" size={24} /> Azioni rapide</h2></div>
          <div className="quick">
            {agisce ? (
              <>
                <button className="btn primary" onClick={() => setPicker('nuova')}><Icon name="plus" size={20} /> Nuova comanda</button>
                <button className="btn soft" onClick={() => setPicker('apri')}><Icon name="table" size={20} /> Apri tavolo</button>
                <Link className="btn soft" href="/comande"><Icon name="chef" size={20} /> Invia in cucina</Link>
                <Link className="btn soft" href="/conto"><Icon name="printer" size={20} /> Stampa conto</Link>
              </>
            ) : (
              <>
                <Link className="btn primary" href="/conto"><Icon name="coins" size={20} /> Incassa un conto</Link>
                <button className="btn soft" onClick={() => setPicker('apri')}><Icon name="table" size={20} /> Apri tavolo</button>
                <Link className="btn soft" href="/tavoli"><Icon name="clock" size={20} /> Prenotazioni</Link>
                <Link className="btn soft" href="/conto"><Icon name="printer" size={20} /> Stampa preconto</Link>
              </>
            )}
          </div>
        </section>
      </div>

      {picker && (
        <Modal title={picker === 'apri' ? 'Quale tavolo apri?' : 'Comanda per quale tavolo?'} onClose={() => setPicker(null)}>
          <p className="sm muted">{picker === 'apri' ? 'Tavoli liberi o riservati.' : 'Un tavolo occupato apre la sua comanda, uno libero va prima aperto.'}</p>
          <div className="tgrid">
            {tables
              .filter((t) => (picker === 'apri' ? !t.ordine : true))
              .map((t) => (
                <TableCell key={t.id} t={t} onClick={(x) => { setPicker(null); if (x.ordine) router.push(`/comanda/${x.id}`); else onTable(x); }} />
              ))}
          </div>
        </Modal>
      )}
      {modal}
    </>
  );
}
