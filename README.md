# Gestionale Pizzeria

Web app per una pizzeria con servizio al tavolo. Due accessi separati:

- **Titolare**: dashboard con incassi e confronto con ieri, report ed export CSV, menu con foto e prezzi, magazzino, personale e turni, impostazioni del locale, più tutto quello che fa il personale.
- **Dipendente**: dashboard operativa (tavoli, comande attive, coda cucina), tavoli di sala e dehor con prenotazioni, comande, cucina/forno/bar, chiusura conto, menu (segna esaurito), magazzino (carico e scarico), i propri turni.

Su computer il menu è a sinistra, su telefono in basso (Dashboard, Tavoli, Comande, Cucina, Altro).

Flusso completo: il cameriere apre il tavolo → prende la comanda (con note) → la cucina la vede in coda per reparto → segna "pronto" e la sala riceve l'avviso → si serve → si chiude il conto e il tavolo torna libero.

**Pizza Personality** (vedi sezione 4b): clienti abituali con avatar 3D, abitudini osservate, "il solito" in un tocco, traguardi a 5 e 10 visite e lo **Studio Scontrini** per stampare uno scontrino di cortesia simpatico (non fiscale).

| Parte | Tecnologia |
|---|---|
| Frontend | Next.js 15 (React 19), cartella `frontend/` |
| Backend | Node.js + Express 5, API REST, cartella `backend/` |
| Database | PostgreSQL + Prisma ORM (12 tabelle) |
| Accesso | JWT in cookie httpOnly (8 ore), password con bcrypt |
| Sicurezza | Zod su ogni input, Helmet, CORS, limite tentativi di login, controllo ruolo nel backend |
| Test | Jest + Supertest (65 test su permessi, flusso completo, magazzino, prenotazioni e Pizza Personality) |

---

## 1. Avvio in locale

Servono **Node.js 20 o più recente** e **PostgreSQL** (il modo più semplice è Docker).

```bash
# 1. database (Docker)
npm run db:up

# 2. prima installazione: crea i file .env, installa tutto, crea le tabelle e carica i dati demo
npm run setup

# 3. avvio di backend (porta 4000) e frontend (porta 3000)
npm run dev
```

Apri **http://localhost:3000**.

**Senza Docker e senza permessi di amministratore** (es. PC della scuola): PostgreSQL si scarica con npm e i dati restano nella cartella `.pgdata` del progetto.

```bash
npm install          # una volta sola, nella cartella del progetto
npm run setup        # una volta sola (la parte del database darà errore: è normale)
npm run dev:local    # avvia database + backend + frontend; al primo avvio crea tabelle e dati demo
```

### Provare l'app dal telefono (link provvisorio)

```bash
npm install          # la prima volta, scarica anche lo strumento per il link
npm run mobile
```

Il comando prepara l'app, avvia database, backend e frontend e stampa nel terminale:

- un **link https provvisorio** (tipo `https://parole-a-caso.trycloudflare.com`) con il suo **QR code**: inquadralo con la fotocamera del telefono, funziona anche in 4G;
- l'indirizzo per i telefoni collegati allo **stesso Wi-Fi** del PC (tipo `http://192.168.1.20:3000`).

Il link resta valido finché il terminale è aperto; ogni avvio ne crea uno nuovo. Chiunque abbia il link vede la pagina di accesso: non condividerlo pubblicamente. Se la rete blocca Cloudflare, usa l'indirizzo dello stesso Wi-Fi.

Con PostgreSQL già installato sul PC: crea un database `pizzeria` (e `pizzeria_test` per i test), poi correggi `DATABASE_URL` e `DATABASE_URL_TEST` in `backend/.env` prima di `npm run setup`.

### Account demo (password `pizzeria2026`)

| Email | Ruolo | Pagina iniziale |
|---|---|---|
| titolare@pizzeria.it | Titolare | Dashboard |
| marco@pizzeria.it | Dipendente · sala | Tavoli |
| luca@pizzeria.it | Dipendente · forno | Cucina (filtro Forno) |
| giulia@pizzeria.it | Dipendente · cucina | Cucina (filtro Cucina) |

I dati demo contengono 41 piatti con foto in 8 categorie, 20 tavoli (15 in sala, 5 nel dehor, alcuni aperti o prenotati), il magazzino, i turni della settimana e una settimana di incassi.
Se il database contiene già dei dati, all'avvio non viene toccato niente. Per aggiungere i piatti demo mancanti senza cancellare nulla: `npm run seed:sync`.
Per ripartire da zero: `npm run seed:reset`.

### Comandi utili

| Comando | Cosa fa |
|---|---|
| `npm run dev` | backend e frontend in sviluppo, con ricarica automatica |
| `npm run dev:local` | come sopra, ma avvia anche il PostgreSQL portatile (niente Docker né sudo) |
| `npm run mobile` | versione ottimizzata + link https provvisorio e QR code per il telefono |
| `npm test` | test automatici del backend (usa il database `pizzeria_test`, che viene azzerato) |
| `npm run build` | build di produzione del frontend |
| `npm run seed:reset` | cancella tutti i dati e ricarica quelli demo |
| `npm run seed:sync` | aggiunge i piatti, le foto, i tavoli e il magazzino demo che mancano |
| `cd backend && npx prisma studio` | guarda e modifica il database da browser |
| `cd backend && npx prisma migrate dev --name nome` | crea una nuova migrazione dopo aver cambiato `schema.prisma` |

---

## 2. Pubblicazione online (gratis)

Il frontend va su **Vercel**, backend e database su **Render**. Il frontend inoltra le chiamate `/api/*` al backend, quindi per il browser è tutto un unico sito e il cookie di login funziona senza problemi di cookie di terze parti.

1. **GitHub**: crea un repository e carica questa cartella (senza `node_modules`, già escluse da `.gitignore`).
   ```bash
   git init && git add . && git commit -m "Gestionale pizzeria"
   git branch -M main
   git remote add origin https://github.com/TUO-UTENTE/pizzeria-gestionale.git
   git push -u origin main
   ```
2. **Render** (render.com): *New → Blueprint*, scegli il repository. Il file `render.yaml` crea da solo il database `pizzeria-db` e il servizio `pizzeria-api`. Quando chiede `FRONTEND_URL`, per ora scrivi `https://localhost` (lo correggi al punto 4). Al primo avvio vengono create le tabelle e caricati i dati demo. Copia l'indirizzo del servizio, tipo `https://pizzeria-api.onrender.com`, e controlla che `https://pizzeria-api.onrender.com/health` risponda `{"ok":true}`.
3. **Vercel** (vercel.com): *Add New → Project*, scegli il repository, imposta **Root Directory = `frontend`** e aggiungi le variabili:
   - `BACKEND_URL` = l'indirizzo di Render del punto 2
   - `NEXT_PUBLIC_DEMO_HINT` = `1` per mostrare gli account demo nel login (metti `0` per un uso reale)

   Poi *Deploy*. Otterrai un indirizzo tipo `https://pizzeria-gestionale.vercel.app`.
4. Torna su Render → `pizzeria-api` → *Environment*: metti in `FRONTEND_URL` l'indirizzo di Vercel e salva (riparte da solo).
5. Prova il flusso completo sull'indirizzo pubblico con i due ruoli.

Cose da sapere sui piani gratuiti:

- Il servizio gratuito di Render si spegne dopo 15 minuti senza richieste: la prima apertura può richiedere circa un minuto. Prima della presentazione apri l'app qualche minuto prima.
- Il database gratuito di Render ha una scadenza (controlla la data nel pannello). In alternativa usa un database gratuito di **Neon** (neon.tech): crea il progetto, copia la *connection string* e mettila in `DATABASE_URL` su Render al posto di quella collegata.
- Per un uso reale: cambia subito le password demo (o imposta `SEED_DEMO=0` prima del primo avvio e crea gli account a mano) e attiva i backup giornalieri del provider.

---

## 3. Backup dei dati

```bash
npm run backup:db                                          # salva tutto in backup/dati-AAAA-MM-GG_HH-MM.json
npm run restore:db -- backup/dati-2026-11-11_12-30.json --conferma   # sostituisce i dati con quelli del file
```

Per il database online: su Render → **pizzeria-db** → **Connect** → copia l'**External Database URL** e lancia
`DATABASE_URL="incolla-qui-l-indirizzo" npm run backup:db`. Il file contiene anche gli hash delle password: tienilo privato (la cartella `backup/` è esclusa da Git).

## 4. Struttura

```
backend/
  prisma/schema.prisma      10 tabelle: User, Category, Product, Table, Order, OrderItem, Shift, Notification, Settings, StockItem
  prisma/migrations/        migrazioni SQL
  prisma/seed.js            dati demo
  src/app.js                Express: sicurezza, rotte, gestione errori
  src/middleware/auth.js    verifica JWT (401) e requireRole (403)
  src/routes/               auth, me, users, categories, products, tables, orders, order-items, kitchen, stats, shifts, settings, notifications
  src/services/orders.js    logica di comande, stati dei piatti e chiusura conto
  tests/api.test.js         test di permessi e flusso completo
frontend/
  app/login                 accesso
  app/(app)/dashboard       riepilogo del servizio (come nel mockup)
  app/(app)/tavoli          tavoli di sala e dehor, prenotazioni
  app/(app)/comande         comande attive
  app/(app)/comanda/[id]    comanda del tavolo
  app/(app)/cucina          coda per reparto
  app/(app)/conto           chiusura conto
  app/(app)/report          titolare: incassi, piatti più venduti, export CSV
  app/(app)/menu            menu con foto (modifica: titolare; esaurito: tutti)
  app/(app)/magazzino       scorte, carico e scarico
  app/(app)/dipendenti      titolare: personale
  app/(app)/turni           titolare modifica, dipendente legge i propri
  app/(app)/impostazioni    titolare: locale, coperto, tavoli
  app/stampa/[id]           stampa comanda o preconto
  public/img                foto dei piatti e della sala
docs/                       manuali per titolare e dipendenti
```

## 4b. Pizza Personality e Studio Scontrini

Solo per il personale (titolare e dipendenti); i dati restano nel database del locale.

- **Clienti** (menu laterale o *Altro*): profili dei clienti che hanno **accettato** di essere ricordati (senza la spunta del consenso il profilo non si crea). Nome, telefono e nota facoltativi; niente dati sensibili.
- **Nella comanda**: "Cliente abituale?" → cerca per nome o telefono (o crea il profilo) → appare **Bentornato!** con le abitudini e il pulsante **Aggiungi il solito**, che mette i piatti nella bozza (si possono togliere prima di inviare).
- **Regole** (nel file `backend/src/services/personality.js`):
  - visita = un conto chiuso collegato al cliente;
  - abitudine = un piatto in almeno 3 visite e in almeno metà delle visite;
  - traguardi a 5 e 10 visite; ogni traguardo o abitudine nuova si festeggia **una volta sola** (alla chiusura del conto);
  - avatar automatico: Leggenda della pizzeria (10 visite) → abitudine più forte (Capitano Diavola, Re della Margherita, Maestro delle olive) → Esploratore del menu (8 piatti diversi) → Amico del forno (5 visite) → Nuovo esploratore. Dalla scheda si può scegliere a mano un titolo già guadagnato.
- **Studio Scontrini**: 7 template (Il solito ma speciale, Missione pizza, Pizza Royal, Duello col forno, Pizzeria Cinema, Minimal, Personalizzato). Il titolare sceglie il predefinito e cambia titolo e messaggio. Dopo "Chiudi conto" si stampa lo **scontrino di cortesia** con prezzi veri, una dedica facoltativa e l'illustrazione in bianco e nero. Non è un documento fiscale e non stampa avatar o soprannomi.
- **Animazioni** brevi (entrata, saluto, festa del traguardo): si spengono da Studio Scontrini o con "riduci movimento" del sistema.
- **Render 3D**: `frontend/public/img/personality/` (WebP 128/256/512 px e versioni da stampa in `print/`). I render di Pizzeria Cinema e Minimal non ci sono ancora: quei template usano un disegno semplice.
- **Tocco personale**: ogni cliente può avere un *titolo personale* (es. "Ambasciatrice della Pizza-Sushi"), il *piatto preferito* detto da lui (anche se non è nel menù: l'app lo fa notare con garbo) e un *ritratto* 3D al posto della mascotte. I ritratti sono in `frontend/public/img/personality/ritratti/` e si registrano in `RITRATTI` (backend `services/personality.js` e frontend `lib/personality.js`). Il titolo personale non viene mai stampato.
- **Clienti demo**: 9 profili con visite passate (tra cui Sara, al tavolo 12, che ordina la Margherita sperando nel sushi), caricati una volta sola anche su un database già in uso (se li cancelli non tornano).

## 5. API

Tutte le rotte (tranne login e `/health`) richiedono il cookie di accesso: senza rispondono **401**. Le rotte del titolare rispondono **403** a un dipendente.

| Metodo e rotta | Ruolo | Scopo |
|---|---|---|
| `POST /auth/login`, `POST /auth/logout` | tutti | accesso e uscita |
| `GET /me`, `PUT /me/password` | tutti | utente collegato, cambio password |
| `GET /products`, `GET /categories` | tutti | menu |
| `POST`, `PUT`, `DELETE /products/:id`, `POST /categories` | titolare | gestione menu e prezzi |
| `PATCH /products/:id/availability` | tutti | segna esaurito |
| `GET /tables`, `GET /tables/:id/order` | tutti | mappa tavoli, comanda aperta |
| `POST /tables/:id/orders` | tutti | apre il tavolo |
| `POST`, `PUT`, `DELETE /tables` | titolare | configurazione tavoli |
| `POST /orders/:id/items` | tutti | aggiunge piatti e li invia in cucina |
| `PATCH /orders/:id`, `DELETE /orders/:id` | tutti | coperti, libera tavolo aperto per errore |
| `PATCH /order-items/:id/status`, `PATCH /order-items/status` | tutti (annullare: solo titolare) | stato di preparazione |
| `GET /kitchen/queue?reparto=FORNO&vista=coda` | tutti | coda cucina, forno o bar |
| `POST /orders/:id/request-bill`, `POST /orders/:id/close` | tutti | conto richiesto, chiusura conto |
| `GET /orders/export.csv?from=&to=` | titolare | export ordini per Excel |
| `GET /stats/live` | tutti | dashboard operativa: coperti, comande attive, coda cucina, top del menù |
| `GET /stats/today` | titolare | incassi, confronto con ieri, report |
| `PATCH /tables/:id/reservation` | tutti | prenota un tavolo libero per stasera (o annulla) |
| `GET /stock`, `PATCH /stock/:id/adjust` | tutti | magazzino: elenco, carico e scarico |
| `POST`, `PUT`, `DELETE /stock` | titolare | articoli di magazzino |
| `GET`, `POST`, `PUT /users` | titolare | gestione dipendenti |
| `GET /shifts/me` / `GET`, `POST`, `PUT`, `DELETE /shifts` | tutti / titolare | turni |
| `GET /settings` / `PUT /settings` | tutti / titolare | orari, coperto, nome locale |
| `GET /notifications`, `POST /notifications/read` | tutti | avvisi "pronto" alla sala |
| `GET /customers?q=`, `POST /customers`, `GET`, `PATCH /customers/:id` | tutti | Pizza Personality: clienti, scheda con abitudini e titoli (creazione solo con `consenso: true`) |
| `POST /customers/:id/events/seen` | tutti | traguardi e abitudini già festeggiati |
| `DELETE /customers/:id` | titolare | cancella il profilo (gli ordini restano, senza nome) |
| `PATCH /orders/:id/customer` | tutti | collega o scollega il cliente al tavolo |

Stati di un piatto: `INVIATO → IN_PREPARAZIONE → PRONTO → SERVITO`, oppure `ANNULLATO` (solo titolare). Il prezzo viene salvato nella riga d'ordine al momento dell'invio: un cambio di listino non altera i conti già aperti.

## 6. Checklist sicurezza

- [x] Password salvate solo come hash bcrypt
- [x] JWT in cookie `httpOnly`, `sameSite=lax`, `secure` in produzione, scadenza 8 ore
- [x] Limite di 10 tentativi di login ogni 15 minuti (per IP ed email)
- [x] Validazione di ogni input con Zod; query solo tramite Prisma
- [x] Header di sicurezza con Helmet, CORS limitato a `FRONTEND_URL`
- [x] Controllo del ruolo sempre nel backend (testato: 403 sulle rotte del titolare)
- [x] Dipendente disattivato = non accede più, anche con un token ancora valido (testato)
- [x] Backup e ripristino dei dati con `npm run backup:db` / `npm run restore:db`
