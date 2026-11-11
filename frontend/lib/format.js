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

export const REPARTI = { FORNO: 'Forno', CUCINA: 'Cucina', BAR: 'Bar', SALA: 'Sala' };
export const REPARTO_TO = { FORNO: 'al forno', CUCINA: 'in cucina', BAR: 'al bar', SALA: 'in sala' };
export const MANSIONI = { Pizzaiolo: 'FORNO', 'Aiuto cuoco': 'CUCINA', Cuoco: 'CUCINA', 'Servizio sala': 'SALA', Barista: 'BAR' };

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

/** Pagina iniziale in base a ruolo e reparto. */
export function homeFor(user) {
  if (!user) return '/login';
  if (user.ruolo === 'STAFF' && ['FORNO', 'CUCINA', 'BAR'].includes(user.reparto)) return '/cucina';
  return '/dashboard';
}
