# Manuale del personale

**Accesso**: dalla pagina **Accesso del personale** (`/login`) con email e password ricevute dal titolare. Ogni account ha un **ruolo** che decide cosa vedi; il controllo è fatto anche dal server, quindi una pagina non permessa risponde "403" anche chiamando l'API a mano. La sessione dura 8 ore (un turno).

| Ruolo | Arriva su | Può fare |
|---|---|---|
| **Cassa** | Dashboard | tavoli, prenotazioni, apertura tavoli, **chiude i conti e registra i pagamenti**, stampa il preconto; vede comande e code senza modificarle |
| **Sala** | Dashboard | tavoli, prenotazioni, comande, **stato dei piatti** (Inizia, Pronto, Servito), menù, magazzino, clienti, preconto (non incassa) |
| **Pizzeria** | Coda pizzeria | **solo visualizzazione** della coda delle pizze, più Turni e Profilo |
| **Cucina** | Coda cucina | **solo visualizzazione** della coda della cucina, più Turni e Profilo |
| **Bar** | Coda bar | **solo visualizzazione** della coda delle bevande, più Turni e Profilo |

Lo stato dei piatti (in coda → in preparazione → pronto → servito) lo aggiorna **la sala** (o il titolare) dalla pagina **Cucina**: pizzeria, cucina e bar vedono la propria coda aggiornarsi da sola.

## Sala e cassa
1. **Tavoli**: scegli **Sala principale** o **Dehor**. Verde = libero, rosso = occupato (persone e minuti), giallo = ha chiesto il conto, grigio = riservato con l'orario. Il bollino verde ✓ indica piatti pronti da portare.
2. Tocca un tavolo **libero** → scegli quante persone → **Apri tavolo**. Con **Prenota per stasera** lo riservi a un orario e un nome (la prenotazione vale solo per quella sera); quando il cliente arriva, tocca il tavolo e aprilo.
3. **Comanda**: scegli la categoria, tocca **+** sui piatti, aggiungi una nota se serve (es. "senza basilico"), poi **Invia in cucina**. Ogni piatto va da solo al reparto giusto (forno, cucina o bar).
4. **Ordini dei clienti**: i clienti con un account possono ordinare dal telefono inquadrando il QR del tavolo. I loro piatti arrivano in cucina come gli altri, con la scritta **dal tavolo**, e la campanella avvisa "nuovo ordine dal cliente". Un cliente non può aprire da solo un tavolo **prenotato**: fallo accomodare tu aprendo il tavolo, poi potrà ordinare.
5. I piatti esauriti sono grigi e non si possono ordinare.
6. Quando un piatto è pronto arriva un avviso (campanella) e il tavolo compare in **Da servire**: portalo e tocca **Servito**.
7. Se il cliente chiede il conto (a voce o dal telefono): **Il tavolo chiede il conto**; il tavolo diventa giallo.
8. **Cassa** (solo ruolo Cassa e titolare): la cassa vede le comande in sola lettura (i piatti li inserisce la sala o il cliente dal QR). Scegli il tavolo, controlla il totale (con il coperto), **Chiudi conto**, scegli Carta o Contanti e conferma. Il tavolo torna libero. La **sala** vede la stessa pagina come **Preconto**: può stamparlo ma non incassare.

Tavolo aperto per sbaglio e ancora senza piatti? Nella comanda c'è **Libera il tavolo**.

## Pizzeria, cucina e bar
1. Si apre direttamente **la tua coda**: vedi solo i piatti del tuo reparto (pizze, piatti di cucina o bevande), in ordine di arrivo, la comanda più vecchia in alto. In rosso quelle che aspettano da più di 15 minuti. La scritta **dal tavolo** indica un ordine fatto dal cliente con il telefono.
2. È una schermata di **sola visualizzazione**: ogni piatto mostra il suo stato (In coda, In preparazione, Pronto). Lo stato lo aggiorna la sala.
3. **Pronti** mostra i piatti che la sala deve ancora portare.

La schermata si aggiorna da sola ogni 5 secondi. Nel menu trovi anche **Turni** e **Profilo**.

## Menù e magazzino (sala)
- **Menù**: vedi piatti e prezzi e puoi segnare un piatto **Esaurito** o di nuovo **Disponibile** (anche da **Cucina → Segna esaurito**).
- **Magazzino**: tocca **+** su un articolo per registrare la merce arrivata (carico) o usata (scarico).

## Turni
**Turni** mostra i tuoi turni della settimana; con le frecce vedi le settimane successive. Per un cambio chiedi al titolare.

## Profilo
Tocca il tuo ruolo in alto a destra (es. **CASSA**) → **Profilo e password** oppure **Esci**. Sul telefono, le pagine che non sono nella barra in basso sono nella voce **Altro**.
