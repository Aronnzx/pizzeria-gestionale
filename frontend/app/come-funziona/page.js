'use client';
import Link from 'next/link';
import Icon from '@/components/Icon';
import InfoPage from '@/components/InfoPage';

const PASSI = [
  ['user', 'Crea il tuo account', 'Registrati con nome, email e password (bastano un minuto e un telefono). Se vuoi, scegli “Ricordami”: il locale ricorderà i tuoi piatti preferiti.'],
  ['qr', 'Collega il tavolo', 'Inquadra il QR sul tavolo con la fotocamera, oppure apri “Il mio tavolo” e scrivi il codice stampato sotto il QR.'],
  ['cart', 'Scegli dal menù', 'Aggiungi i piatti al carrello, cambia le quantità e scrivi una nota per la cucina (es. “senza cipolla”). Se il tavolo è libero indichi quante persone siete.'],
  ['chef', 'Invia l’ordine', 'I piatti arrivano subito al reparto giusto: le pizze alla pizzeria, i piatti alla cucina, le bevande al bar.'],
  ['receipt', 'Segui il preconto', 'In “Conto” vedi cosa hai ordinato, se è ricevuto, in preparazione, pronto o servito, e il totale con il coperto.'],
  ['coins', 'Chiedi il conto', 'Tocca “Chiedi il conto”: la cassa riceve l’avviso e ti raggiunge. Paghi con carta o in contanti alla cassa.'],
];

const FAQ = [
  ['Devo pagare dal telefono?', 'No. Dal telefono ordini e vedi il preconto; il pagamento lo registra sempre la cassa del locale.'],
  ['Possiamo ordinare in più persone allo stesso tavolo?', 'Sì: ognuno con il proprio account e lo stesso QR. Tutti i piatti finiscono nello stesso conto del tavolo.'],
  ['Il tavolo è prenotato, perché non posso ordinare?', 'Un tavolo prenotato lo apre il personale quando vi accomoda. Subito dopo potete ordinare dal telefono.'],
  ['Allergie e intolleranze?', 'Scrivile nella nota del piatto e segnalale anche al personale prima di ordinare: può darti tutte le informazioni sugli ingredienti.'],
  ['Il preconto è uno scontrino?', 'No, è solo un riepilogo. Lo scontrino lo ricevi alla cassa quando paghi.'],
];

export default function ComeFunziona() {
  return (
    <InfoPage kicker={<><Icon name="sparkle" size={15} /> Ordini dal tavolo</>} title="Come funziona" intro="Ordinare dal tuo tavolo con il telefono, in sei passi.">
      <ol className="pub-howto">
        {PASSI.map(([icon, t, d], i) => (
          <li key={t}>
            <span className="pub-howto-n">{i + 1}</span>
            <Icon name={icon} size={26} />
            <div>
              <b>{t}</b>
              <p>{d}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="row wrap">
        <Link className="btn primary" href="/registrati">Crea un account</Link>
        <Link className="btn soft" href="/ordina"><Icon name="qr" size={18} /> Ho già un account: collega il tavolo</Link>
        <Link className="btn soft" href="/#menu"><Icon name="book" size={18} /> Guarda il menù</Link>
      </div>
      <h2>Domande frequenti</h2>
      <div className="pub-faq">
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </InfoPage>
  );
}
