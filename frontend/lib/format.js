export function money(n) {
  const v = Number(n) || 0;
  const [i, d] = Math.abs(v).toFixed(2).split('.');
  return `${v < 0 ? '− ' : ''}€ ${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${d}`;
}

export const hhmm = (d) => new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

export const minutesSince = (d) => Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));

export const DAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
export const DAYS_FULL = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
export const weekday = (d) => (new Date(d).getDay() + 6) % 7; // 0 = lunedì

// FORNO è il nome interno del reparto delle pizze: nell'interfaccia si chiama Pizzeria
export const REPARTI = { FORNO: 'Pizzeria', CUCINA: 'Cucina', BAR: 'Bar', SALA: 'Sala' };
export const REPARTO_TO = { FORNO: 'in pizzeria', CUCINA: 'in cucina', BAR: 'al bar', SALA: 'in sala' };
// mansione proposta per ogni ruolo quando il titolare crea un account
export const MANSIONI = { Cassa: 'CASSA', 'Servizio sala': 'SALA', Barista: 'BAR', Pizzaiolo: 'PIZZERIA', Cuoco: 'CUCINA', 'Aiuto cuoco': 'CUCINA' };

export const STATI = {
  INVIATO: ['In coda', 'warn'],
  IN_PREPARAZIONE: ['In preparazione', 'warn'],
  PRONTO: ['Pronto', 'ok'],
  SERVITO: ['Servito', 'off'],
  ANNULLATO: ['Annullato', 'bad'],
};

export function categoryIcon(nome = '') {
  const n = nome.toLowerCase();
  if (n.includes('pizz')) return 'pizza';
  if (n.includes('bev') || n.includes('bibit') || n.includes('vin') || n.includes('birr')) return 'cup';
  if (n.includes('dolc') || n.includes('dessert')) return 'cake';
  if (n.includes('antipast') || n.includes('prim') || n.includes('past') || n.includes('second')) return 'cloche';
  return 'fries';
}

/** Data locale YYYY-MM-DD (senza conversione in UTC). */
export function isoDate(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

export function mondayOf(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - weekday(x));
  return x;
}

export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/* ---------- ruoli ---------- */
// [etichetta, icona, descrizione] di ogni ruolo
export const RUOLI = {
  OWNER: ['Titolare', 'crown', 'Tutto, compresi incassi, personale e impostazioni'],
  CASSA: ['Cassa', 'coins', 'Tavoli, prenotazioni, conti e pagamenti; vede comande e coda'],
  SALA: ['Sala', 'table', 'Tavoli, comande, stato dei piatti, menù, magazzino e clienti'],
  PIZZERIA: ['Pizzeria', 'pizza', 'Vede solo la coda della pizzeria (sola visualizzazione)'],
  CUCINA: ['Cucina', 'chef', 'Vede solo la coda della cucina (sola visualizzazione)'],
  BAR: ['Bar', 'cup', 'Vede solo la coda del bar (sola visualizzazione)'],
  CLIENTE: ['Cliente', 'person', 'Ordina dal tavolo con il QR'],
};
export const RUOLI_PERSONALE = ['CASSA', 'SALA', 'PIZZERIA', 'CUCINA', 'BAR'];
// gruppi uguali a quelli del backend (middleware/auth.js)
export const isServizio = (u) => ['OWNER', 'CASSA', 'SALA'].includes(u?.ruolo);
// prende le comande, cambia lo stato dei piatti, gestisce menù, magazzino e clienti
export const canComandare = (u) => ['OWNER', 'SALA'].includes(u?.ruolo);
export const canIncassare = (u) => ['OWNER', 'CASSA'].includes(u?.ruolo);
export const isCoda = (u) => ['PIZZERIA', 'CUCINA', 'BAR'].includes(u?.ruolo);
export const repartoDi = (u) => ({ PIZZERIA: 'FORNO', CUCINA: 'CUCINA', BAR: 'BAR' })[u?.ruolo] || null;

/** Pagina iniziale in base al ruolo. */
export function homeFor(user) {
  if (!user) return '/';
  if (user.ruolo === 'CLIENTE') return '/ordina';
  if (isCoda(user)) return '/cucina';
  return '/dashboard';
}

/** Indirizzo di ritorno dopo l'accesso: solo pagine di questo sito (niente redirect verso altri domini). */
export function safeNext(next, fallback = '/ordina') {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
