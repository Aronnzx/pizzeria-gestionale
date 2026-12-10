'use client';
import Link from 'next/link';
import InfoPage from '@/components/InfoPage';

export default function Privacy() {
  return (
    <InfoPage title="Privacy" intro="Quali dati usa il sito, perché e per quanto tempo.">
      <p className="hint">Questo sito è un progetto dimostrativo di gestionale per pizzeria. I dati inseriti servono solo a far funzionare l’app e possono essere cancellati quando i dati demo vengono ripristinati.</p>

      <h2>Chi tratta i dati</h2>
      <p>Il titolare del trattamento è il locale che usa il gestionale. Per qualsiasi richiesta sui tuoi dati puoi rivolgerti al personale del locale.</p>

      <h2>Quali dati</h2>
      <ul>
        <li><b>Account cliente</b>: nome, email, password (salvata solo in forma cifrata, mai leggibile) e, se lo indichi, il telefono.</li>
        <li><b>Ordini</b>: il tavolo, i piatti, le note per la cucina, gli orari e il totale.</li>
        <li><b>Pizza Personality</b> (solo se scegli “Ricordami”): le tue visite, i piatti preferiti e i traguardi raggiunti.</li>
        <li><b>Sul tuo telefono</b>: un cookie tecnico di accesso (dura 8 ore) e il carrello con il codice del tavolo, salvati nel browser. Non ci sono cookie pubblicitari né di profilazione.</li>
      </ul>

      <h2>Perché</h2>
      <ul>
        <li>Gestire il tuo account e i tuoi ordini, mandarli in cucina e preparare il conto (servizio richiesto da te).</li>
        <li>Ricordare abitudini e traguardi, solo con il tuo consenso “Ricordami”.</li>
      </ul>

      <h2>Per quanto tempo</h2>
      <p>I dati dell’account restano finché l’account esiste. Gli ordini restano nello storico del locale per la contabilità; se togli il consenso a Pizza Personality il tuo profilo viene cancellato e gli ordini restano senza nome.</p>

      <h2>I tuoi diritti</h2>
      <p>Puoi chiedere di vedere, correggere o cancellare i tuoi dati. Il consenso a Pizza Personality lo togli quando vuoi da <Link className="link" href="/ordina">Il mio tavolo</Link> → “Non ricordarmi più”.</p>

      <h2>Sicurezza</h2>
      <p>Le password sono cifrate, l’accesso avviene con un cookie protetto e ogni operazione è controllata dal server in base al ruolo: il personale vede solo quello che serve al suo lavoro.</p>
    </InfoPage>
  );
}
