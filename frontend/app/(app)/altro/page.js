/* eslint-disable @next/next/no-img-element */
'use client';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { useAuth } from '@/components/providers';
import { PageTitle } from '@/components/ui';
import { useApi } from '@/lib/api';
import { SALA_IMG } from '@/lib/images';

const OWNER = [
  ['/clienti', 'people', 'Clienti', 'Abitudini e traguardi'],
  ['/scontrini', 'receipt', 'Studio Scontrini', 'Scontrino di cortesia'],
  ['/menu', 'book', 'Menù', 'Piatti, prezzi, foto'],
  ['/magazzino', 'box', 'Magazzino', 'Scorte e riordini'],
  ['/conto', 'receipt', 'Conto', 'Chiudi e stampa'],
  ['/report', 'report', 'Report', 'Incassi ed export'],
  ['/dipendenti', 'users', 'Personale', 'Account del team'],
  ['/turni', 'cal', 'Turni', 'Settimana di lavoro'],
  ['/impostazioni', 'gear', 'Impostazioni', 'Locale e tavoli'],
  ['/profilo', 'user', 'Profilo', 'Password ed esci'],
];
const STAFF = [
  ['/clienti', 'people', 'Clienti', 'Abitudini e il solito'],
  ['/scontrini', 'receipt', 'Studio Scontrini', 'Template di cortesia'],
  ['/menu', 'book', 'Menù', 'Piatti e disponibilità'],
  ['/magazzino', 'box', 'Magazzino', 'Scorte'],
  ['/conto', 'receipt', 'Preconto', 'Stampa per il tavolo'],
  ['/turni', 'cal', 'Turni', 'I miei turni'],
  ['/profilo', 'user', 'Profilo', 'Password ed esci'],
];
const CASSA = [
  ['/cucina', 'chef', 'Cucina', 'Coda di pizzeria, cucina e bar'],
  ['/turni', 'cal', 'Turni', 'I miei turni'],
  ['/profilo', 'user', 'Profilo', 'Password ed esci'],
];

export default function AltroPage() {
  const { user } = useAuth();
  const list = user.ruolo === 'OWNER' ? OWNER : user.ruolo === 'CASSA' ? CASSA : STAFF;
  const { data: s } = useApi('/settings');
  return (
    <>
      <PageTitle icon="dots">Altro</PageTitle>
      <div className="hero-img">
        <img src={SALA_IMG} alt="La sala della pizzeria" />
        <div>
          <b>{s?.settings.nomeLocale || 'La pizzeria'}</b>
          <span className="sm">{s ? `Aperto ${s.settings.orarioApertura}–${s.settings.orarioChiusura}` : ''}</span>
        </div>
      </div>
      <div className="altro">
        {list.map(([href, icon, label, desc]) => (
          <Link key={href} href={href} className="hubc">
            <Icon name={icon} size={28} />
            <b>{label}</b>
            <span className="sm muted">{desc}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
