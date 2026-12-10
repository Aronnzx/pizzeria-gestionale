/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { useAuth } from '@/components/providers';
import { CartBar, CartSheet, MenuBrowser, PublicHeader, useCart } from '@/components/Shop';
import { ErrorBox } from '@/components/ui';
import { useApi } from '@/lib/api';
import { DAYS_FULL, money } from '@/lib/format';
import { SALA_IMG } from '@/lib/images';

const STEPS = [
  ['qr', 'Inquadra il QR', 'Sul tavolo trovi il codice: si apre il menù del tuo tavolo.'],
  ['cart', 'Scegli e invia', 'Aggiungi i piatti al carrello, scrivi una nota e invia in cucina.'],
  ['receipt', 'Segui e chiedi il conto', 'Vedi quando i piatti sono pronti e chiedi il conto dal telefono.'],
];

/** Landing pubblica: menù completo senza login, carrello e accesso all'area cliente. */
export default function Landing() {
  const { user } = useAuth();
  const cart = useCart();
  const router = useRouter();
  const { data, error, loading, reload } = useApi('/public/menu');
  const [sheet, setSheet] = useState(false);
  const [slow, setSlow] = useState(false);

  // il server gratuito si addormenta: se tarda, lo diciamo invece di lasciare la pagina vuota
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, []);

  const locale = data?.locale;
  const categories = data?.categories || [];
  const nome = locale?.nomeLocale || 'Pizzeria';
  const cliente = user?.ruolo === 'CLIENTE';
  const piatti = categories.reduce((s, c) => s + c.products.length, 0);

  return (
    <div className="pub">
      <PublicHeader nome={nome} transparent />

      <section className="pub-hero">
        <img src={SALA_IMG} alt="" className="pub-hero-bg" />
        <div className="pub-hero-in">
          <span className="pub-kicker"><Icon name="sparkle" size={16} /> Menù e ordini al tavolo</span>
          <h1>{nome}</h1>
          <p>Sfoglia il menù, ordina dal tuo tavolo con il telefono e chiedi il conto quando vuoi. Il personale riceve tutto in tempo reale.</p>
          <div className="pub-hero-cta">
            <a className="pub-btn gold" href="#menu"><Icon name="book" size={19} /> Guarda il menù</a>
            <Link className="pub-btn glass" href={cliente ? '/ordina' : '/accedi?next=/ordina'}>
              <Icon name="qr" size={19} /> Ordina dal tavolo
            </Link>
          </div>
          {locale && (
            <ul className="pub-facts" aria-label="Informazioni sul locale">
              <li><Icon name="clock" size={17} /> {locale.orarioApertura}–{locale.orarioChiusura}</li>
              <li><Icon name="cal" size={17} /> {locale.giornoChiusura < 0 ? 'Aperto tutti i giorni' : `Chiuso il ${DAYS_FULL[locale.giornoChiusura].toLowerCase()}`}</li>
              {locale.coperto > 0 && <li><Icon name="cutlery" size={17} /> Coperto {money(locale.coperto)}</li>}
              {piatti > 0 && <li><Icon name="pizza" size={17} /> {piatti} piatti</li>}
            </ul>
          )}
        </div>
      </section>

      <section className="pub-steps" aria-label="Come funziona">
        {STEPS.map(([icon, title, text], i) => (
          <div key={title} className="pub-step">
            <span className="pub-step-n">{i + 1}</span>
            <Icon name={icon} size={26} />
            <b>{title}</b>
            <span>{text}</span>
          </div>
        ))}
      </section>

      <main id="menu" className="pub-main">
        <div className="pub-title">
          <h2>Il menù</h2>
          <p>Prezzi aggiornati in tempo reale dal locale. I piatti esauriti stasera sono segnalati.</p>
        </div>
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? (
          <div className="pub-loading">
            <div className="spinner" />
            {slow && <p>Stiamo accendendo il forno… il server si sta svegliando, ci vuole al massimo un minuto.</p>}
          </div>
        ) : (
          <MenuBrowser categories={categories} topOffset={0} />
        )}
      </main>

      <footer className="pub-footer">
        <div>
          <b>{nome}</b>
          {locale && <span>Aperto {locale.orarioApertura}–{locale.orarioChiusura}{locale.giornoChiusura >= 0 ? ` · chiuso il ${DAYS_FULL[locale.giornoChiusura].toLowerCase()}` : ''}</span>}
        </div>
        <div className="pub-footer-links">
          {!user && <Link href="/registrati">Crea un account</Link>}
          <Link href="/login"><Icon name="lock" size={15} /> Area personale</Link>
        </div>
      </footer>

      <CartBar onOpen={() => setSheet(true)} />
      {sheet && (
        <CartSheet onClose={() => setSheet(false)}>
          {cart.count > 0 &&
            (cliente ? (
              <button className="btn primary big" onClick={() => router.push('/ordina?carrello=1')}>
                <Icon name="table" size={20} /> Continua: scegli il tavolo e invia
              </button>
            ) : user ? (
              <p className="hint">Sei collegato come personale: per ordinare come cliente esci e accedi con un account cliente.</p>
            ) : (
              <>
                <Link className="btn primary big" href="/accedi?next=/ordina%3Fcarrello%3D1">
                  <Icon name="user" size={20} /> Accedi per ordinare
                </Link>
                <Link className="btn soft" href="/registrati?next=/ordina%3Fcarrello%3D1">Non hai un account? Registrati in 1 minuto</Link>
                <p className="sm muted" style={{ textAlign: 'center' }}>Il carrello resta salvato su questo telefono.</p>
              </>
            ))}
        </CartSheet>
      )}
    </div>
  );
}
