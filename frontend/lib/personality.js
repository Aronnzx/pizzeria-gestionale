// Pizza Personality: render 3D (cartella public/img/personality) e template dello Studio Scontrini.
const DIR = '/img/personality';

/** Percorso del render alla dimensione giusta (WebP 128, 256 o 512 px). */
export function renderSrc(id, px = 256) {
  const sizes = id.startsWith('avatar-') ? [128, 256, 512] : [256, 512];
  const size = sizes.find((s) => s >= px) || 512;
  return `${DIR}/${id}-${size}.webp`;
}

// chiave avatar -> titolo e descrizione per chi usa lo screen reader
export const AVATARS = {
  'nuovo-esploratore': { titolo: 'Nuovo esploratore', alt: 'Mascotte a forma di fetta di pizza che saluta', come: 'Profilo appena creato' },
  'capitano-diavola': { titolo: 'Capitano Diavola', alt: 'Fetta di pizza con cappello da capitano e peperoncino', come: 'Diavola in almeno 3 visite e metà delle visite' },
  're-margherita': { titolo: 'Re della Margherita', alt: 'Fetta di pizza con corona e scettro di basilico', come: 'Margherita in almeno 3 visite e metà delle visite' },
  'maestro-olive': { titolo: 'Maestro delle olive', alt: 'Fetta di pizza chef con due olive', come: 'Olive in almeno 3 visite e metà delle visite' },
  'esploratore-menu': { titolo: 'Esploratore del menu', alt: 'Fetta di pizza esploratrice con mappa e bussola', come: 'Almeno 8 piatti diversi in 3 visite' },
  'amico-forno': { titolo: 'Amico del forno', alt: 'Forno sorridente che applaude con una fetta di pizza', come: 'Traguardo delle 5 visite' },
  'leggenda-pizzeria': { titolo: 'Leggenda della pizzeria', alt: 'Fetta di pizza con mantello che stringe una stella dorata', come: 'Traguardo delle 10 visite' },
};
export const AVATAR_KEYS = Object.keys(AVATARS);

// ritratti personali inclusi nell'app (public/img/personality/ritratti/<chiave>-128|256|512.webp)
export const RITRATTI = { sara: 'Sara' };
export const isRitratto = (key = '') => key.startsWith('ritratto-') && Boolean(RITRATTI[key.slice(9)]);

export function avatarSrc(key, px) {
  if (isRitratto(key)) {
    const size = [128, 256, 512].find((s) => s >= px) || 512;
    return `${DIR}/ritratti/${key.slice(9)}-${size}.webp`;
  }
  return renderSrc(`avatar-${AVATARS[key] ? key : 'nuovo-esploratore'}`, px);
}

export const avatarAlt = (key) => (isRitratto(key) ? `Ritratto di ${RITRATTI[key.slice(9)]}` : AVATARS[key]?.alt || '');

/** Il piatto preferito detto dal cliente è nel menù? Restituisce il prodotto o null. */
export function findPreferito(preferito, products = []) {
  const q = (preferito || '').trim().toLowerCase();
  if (!q) return null;
  return products.find((p) => p.nome.toLowerCase() === q) || products.find((p) => q.includes(p.nome.toLowerCase()) && p.nome.length > 4 && q.length - p.nome.length < 4) || null;
}

export const EVENTI = {
  bentornato: { id: 'event-bentornato', alt: 'Fetta di pizza che saluta con le braccia alzate' },
  abitudine: { id: 'event-abitudine-scoperta', alt: 'Lente su una pizza con una stella' },
  traguardo: { id: 'event-traguardo', alt: 'Trofeo a forma di fetta di pizza' },
  scontrino: { id: 'event-scontrino-pronto', alt: 'Stampante sorridente con un foglietto' },
};

/**
 * Template dello Studio Scontrini (documento di cortesia, non fiscale).
 * img: anteprima a colori per il personale; mono: versione in bianco e nero per la stampa.
 * Pizzeria Cinema e Minimal non hanno ancora il loro render: usano un'anteprima disegnata.
 */
export const TEMPLATES = [
  { key: 'il-solito', nome: 'Il solito, ma speciale', titolo: 'Il solito, ma speciale', messaggio: 'Grazie per essere tornato a trovarci: il tuo solito ti aspetta sempre qui.', img: 'receipt-il-solito', mono: true },
  { key: 'missione-pizza', nome: 'Missione pizza completata', titolo: 'Missione pizza completata!', messaggio: 'Obiettivo raggiunto: pancia felice. Alla prossima missione!', img: 'receipt-missione-pizza', mono: true },
  { key: 'pizza-royal', nome: 'Pizza Royal', titolo: 'Servito come un re', messaggio: 'Grazie per averci scelto. Alla prossima, la corona ti aspetta.', img: 'receipt-pizza-royal', mono: true },
  { key: 'duello-forno', nome: 'Duello col forno', titolo: 'Il forno si arrende', messaggio: 'Stasera ha vinto la fame. Torna presto per la rivincita!', img: 'receipt-duello-forno', mono: true },
  { key: 'pizzeria-cinema', nome: 'Pizzeria Cinema', titolo: 'Fine primo tempo', messaggio: 'Grazie per la visione. Il sequel è già in forno: torna presto!', img: null, icon: 'film' },
  { key: 'minimal', nome: 'Minimal elegante', titolo: 'Grazie', messaggio: 'È stato un piacere averti nostro ospite.', img: null, icon: 'pizza' },
  { key: 'custom', nome: 'Personalizzato', titolo: 'Grazie della visita', messaggio: 'Scrivi qui il tuo messaggio.', img: null, icon: 'edit', custom: true },
];
export const templateOf = (key) => TEMPLATES.find((t) => t.key === key) || TEMPLATES[0];

/** Titolo e messaggio di un template, con le modifiche salvate dal titolare. */
export function templateText(settings, key) {
  const t = templateOf(key);
  const saved = settings?.scontrinoTesti?.[t.key] || {};
  return { titolo: saved.titolo || t.titolo, messaggio: saved.messaggio || t.messaggio };
}

/** Testo di un evento di Pizza Personality. */
export function eventText(e) {
  if (e.tipo === 'TRAGUARDO') return { titolo: 'Traguardo raggiunto', testo: `${e.titolo}: grazie per la fedeltà!`, img: EVENTI.traguardo };
  return { titolo: 'Nuova abitudine osservata', testo: e.chiave === 'olive' ? 'Le olive tornano spesso nei suoi ordini.' : `${e.titolo} torna spesso nei suoi ordini.`, img: EVENTI.abitudine };
}
