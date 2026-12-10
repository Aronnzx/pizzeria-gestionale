'use client';
import Link from 'next/link';
import InfoPage from '@/components/InfoPage';

export default function Termini() {
  return (
    <InfoPage title="Termini e condizioni" intro="Le regole per usare il sito e ordinare dal tavolo.">
      <p className="hint">Questo sito è un progetto dimostrativo di gestionale per pizzeria: menù, prezzi e account demo servono a provare l’app.</p>

      <h2>Il servizio</h2>
      <p>Il sito mostra il menù del locale e permette ai clienti registrati di ordinare dal proprio tavolo. L’ordine dal telefono vale come una richiesta fatta al personale di sala.</p>

      <h2>Account</h2>
      <ul>
        <li>Per ordinare serve un account personale; tieni riservata la tua password.</li>
        <li>Si ordina solo dal tavolo a cui si è seduti, con il codice del suo QR. Un tavolo prenotato lo apre il personale.</li>
      </ul>

      <h2>Prezzi e disponibilità</h2>
      <ul>
        <li>I prezzi del menù sono quelli in vigore al momento dell’invio dell’ordine e comprendono l’IVA. Al conto si aggiunge il coperto indicato nel menù.</li>
        <li>Un piatto segnato “Esaurito stasera” non si può ordinare. Se un piatto finisce dopo l’invio, il personale te lo comunica al tavolo.</li>
      </ul>

      <h2>Conto e pagamento</h2>
      <ul>
        <li>Il <b>preconto</b> sul telefono è un riepilogo e non è un documento fiscale.</li>
        <li>Il pagamento si fa alla cassa, con carta o in contanti; lo scontrino lo rilascia la cassa.</li>
      </ul>

      <h2>Allergeni</h2>
      <p>Prima di ordinare segnala allergie e intolleranze al personale: può darti tutte le informazioni sugli ingredienti dei piatti.</p>

      <h2>Dati personali</h2>
      <p>Come usiamo i tuoi dati è spiegato nella pagina <Link className="link" href="/privacy">Privacy</Link>.</p>
    </InfoPage>
  );
}
