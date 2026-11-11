import { redirect } from 'next/navigation';

// l'elenco delle comande aperte è in /comande
export default function Page() {
  redirect('/comande');
}
