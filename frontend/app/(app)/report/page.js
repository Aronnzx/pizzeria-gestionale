'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { Thumb } from '@/components/Photo';
import { ErrorBox, Loading, OwnerOnly, PageTitle } from '@/components/ui';
import { useApi } from '@/lib/api';
import { DAYS, isoDate, money } from '@/lib/format';

function WeekChart({ settimana }) {
  const W = 340, H = 180, top = 24, bot = 26;
  const max = Math.max(100, ...settimana.map((d) => d.incasso)) * 1.12;
  const bw = 30, gap = (W - bw * 7) / 8;
  const y = (v) => top + (H - top - bot) * (1 - v / max);
  const step = max > 4000 ? 2000 : max > 1500 ? 1000 : 500;
  const ticks = [];
  for (let t = step; t < max; t += step) ticks.push(t);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Incasso degli ultimi 7 giorni">
      {ticks.map((t) => (
        <g key={t}>
          <line x1="0" x2={W} y1={y(t)} y2={y(t)} stroke="#eadccb" strokeDasharray="3 3" />
          <text x={W} y={y(t) - 3} textAnchor="end">{t >= 1000 ? `${t / 1000}k` : t}</text>
        </g>
      ))}
      <line x1="0" x2={W} y1={H - bot} y2={H - bot} stroke="#d8c6b0" />
      {settimana.map((d, i) => {
        const x = gap + i * (bw + gap);
        const today = i === settimana.length - 1;
        const label = today ? 'Oggi' : DAYS[d.giorno];
        return (
          <g key={d.data}>
            {d.incasso > 0 ? (
              <rect x={x} y={y(d.incasso)} width={bw} height={H - bot - y(d.incasso)} rx="5" fill={today ? '#b3261e' : '#7ea85c'}>
                <title>{`${label}: ${money(d.incasso)}`}</title>
              </rect>
            ) : (
              <rect x={x} y={H - bot - 3} width={bw} height="3" rx="1.5" fill="#d8c6b0" />
            )}
            {today && d.incasso > 0 && (
              <text className="val" x={x + bw / 2} y={y(d.incasso) - 6} textAnchor="middle">
                {money(d.incasso).replace(/,\d\d$/, '').replace('€ ', '')}
              </text>
            )}
            <text x={x + bw / 2} y={H - 8} textAnchor="middle" className={today ? 'val' : ''}>{label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Report() {
  const { data, error, loading, reload } = useApi('/stats/today', { interval: 30000 });
  const today = isoDate(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);

  if (loading && !data) return <Loading />;
  if (!data) return <ErrorBox error={error} onRetry={reload} />;
  const { oggi, piattiTop, settimana, adesso } = data;

  return (
    <>
      <PageTitle icon="report">Report</PageTitle>
      <ErrorBox error={error} onRetry={reload} />
      <div className="tiles">
        <div className="tile g"><span className="l"><Icon name="coins" size={18} /> Incasso oggi</span><span className="v">{money(oggi.incasso)}</span></div>
        <div className="tile r"><span className="l"><Icon name="receipt" size={18} /> Conti chiusi</span><span className="v">{oggi.conti}</span></div>
        <div className="tile n"><span className="l"><Icon name="people" size={18} /> Coperti</span><span className="v">{oggi.coperti}</span></div>
        <div className="tile n"><span className="l"><Icon name="bag" size={18} /> Scontrino medio</span><span className="v">{money(oggi.scontrinoMedio)}</span></div>
      </div>
      <div className="chips">
        <span className="pill bad">{adesso.tavoliOccupati}/{adesso.tavoliTotali} tavoli occupati</span>
        <span className="pill warn">{adesso.piattiInCoda} piatti in coda</span>
        <span className="pill off">{money(adesso.daIncassare)} ancora da incassare</span>
        <span className="pill off">Carta {money(oggi.carta)} · Contanti {money(oggi.contanti)}</span>
      </div>
      <div className="split">
        <div>
          <section className="card">
            <h2 className="h2" style={{ marginBottom: 6 }}><Icon name="trophy" size={20} /> Piatti più venduti oggi</h2>
            {piattiTop.length ? (
              <ol className="clean rank">
                {piattiTop.map((p, i) => (
                  <li key={p.productId} className="wimg">
                    <span className="muted">{i + 1}.</span>
                    <Thumb product={p} size={38} />
                    <div>
                      {p.nome}
                      <div className="bar" style={{ width: `${Math.round((p.quantita / piattiTop[0].quantita) * 100)}%` }} />
                    </div>
                    <span>{p.quantita}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted sm">Nessun piatto ordinato oggi.</p>
            )}
          </section>
        </div>
        <div>
          <section className="card">
            <h2 className="h2" style={{ marginBottom: 6 }}><Icon name="chart" size={20} /> Incasso ultimi 7 giorni</h2>
            <WeekChart settimana={settimana} />
          </section>
          <section className="card stack">
            <h2 className="h2"><Icon name="download" size={20} /> Esporta ordini (CSV)</h2>
            <div className="frow">
              <div className="field"><label htmlFor="exp-from">Dal</label><input id="exp-from" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></div>
              <div className="field"><label htmlFor="exp-to">Al</label><input id="exp-to" type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} /></div>
            </div>
            <a className="btn soft" href={`/api/orders/export.csv?from=${from}&to=${to}`} download>
              <Icon name="download" size={18} /> Scarica per Excel
            </a>
          </section>
        </div>
      </div>
    </>
  );
}

export default function ReportPage() {
  return (
    <OwnerOnly>
      <Report />
    </OwnerOnly>
  );
}
